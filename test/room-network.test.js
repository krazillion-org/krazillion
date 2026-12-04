import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import WebSocket from 'ws'
import { createAppServer } from '../server/index.js'
import { creatures } from '../src/creatures.js'
import { packs } from '../src/packs.js'

// Short preview so tests do not wait 3 s. Answer windows are long enough that
// rounds here close by lock-in unless a test is specifically about the buzzer.
// Rooms play the pack in order and wait for the host unless a test changes that.
async function startServer({ settings, ...options } = {}) {
  const app = createAppServer({
    previewMs: 50, answerMs: 5_000, ...options, settings: { order: 'pack', autoAdvance: false, ...settings },
  })
  const port = await app.listen(0, '127.0.0.1')
  return { app, port }
}

// A WebSocket client that records every message it receives, in order.
async function connect(port) {
  const socket = new WebSocket(`ws://127.0.0.1:${port}/room`)
  const client = {
    socket,
    log: [],
    cursor: 0,
    waiters: [],
    send: (message) => socket.send(JSON.stringify(message)),
    // Resolve with the next message after the cursor that matches.
    next(match, label = 'message', timeout = 2_000) {
      return new Promise((resolve, reject) => {
        const waiter = { match, resolve }
        waiter.timer = setTimeout(() => {
          client.waiters = client.waiters.filter((other) => other !== waiter)
          reject(new Error(`Timed out waiting for ${label}. Received: ${JSON.stringify(client.log.slice(client.cursor))}`))
        }, timeout)
        client.waiters.push(waiter)
        client.drain()
      })
    },
    drain() {
      for (const waiter of [...client.waiters]) {
        const index = client.log.findIndex((message, i) => i >= client.cursor && waiter.match(message))
        if (index === -1) continue
        client.cursor = index + 1
        clearTimeout(waiter.timer)
        client.waiters = client.waiters.filter((other) => other !== waiter)
        waiter.resolve(client.log[index])
      }
    },
  }
  socket.on('message', (data) => {
    client.log.push(JSON.parse(data))
    client.drain()
  })
  await once(socket, 'open')
  return client
}

const snapshot = (match = () => true) => (message) => message.type === 'snapshot' && match(message)
const ofType = (type) => (message) => message.type === type
const byName = (view, name) => view.players.find((player) => player.name === name)

async function createRoom(port) {
  const host = await connect(port)
  host.send({ type: 'create' })
  const { code, token } = await host.next(ofType('welcome'), 'host welcome')
  return { host, code, token }
}

async function join(port, code, name, icon) {
  const player = await connect(port)
  player.send({ type: 'join', code, name, icon })
  const welcome = await player.next(ofType('welcome'), `${name} welcome`)
  return Object.assign(player, { token: welcome.token })
}

test('the server keeps answers private until the reveal and lets seats resume', async (t) => {
  const { app, port } = await startServer()
  t.after(() => app.close())

  const { host, code, token: hostToken } = await createRoom(port)
  assert.match(code, /^[A-Z]{6}$/)
  const ada = await join(port, code.toLowerCase(), 'Ada', '🐐') // codes are case-insensitive
  const bo = await join(port, code, 'Bo', '🦙')
  const lobby = await host.next(snapshot((view) => view.players.length === 2), 'two-player lobby')
  assert.deepEqual(lobby.players.map(({ name, icon }) => [name, icon]), [['Ada', '🐐'], ['Bo', '🦙']])

  // Only the host can run the game.
  ada.send({ type: 'start' })
  assert.deepEqual(await ada.next(ofType('error')), { type: 'error', error: 'forbidden', command: 'start' })
  host.send({ type: 'start' })
  await Promise.all([host, ada, bo].map((client) =>
    client.next(snapshot((view) => view.phase === 'answer' && view.round === 0), 'answer entry')))

  // Round 1: Ada retries privately, then locks Mars while Bo is still typing.
  bo.send({ type: 'draft', round: 0, text: 'Ven' })
  ada.send({ type: 'submit', round: 0, text: 'Pluto' })
  assert.deepEqual(await ada.next(ofType('feedback')), { type: 'feedback', round: 0, accepted: false, reason: 'unknown' })
  ada.send({ type: 'submit', round: 0, text: 'Mars' })
  assert.equal((await ada.next(ofType('feedback'))).accepted, true)
  const live = await host.next(snapshot((view) => byName(view, 'Ada').depth === 100), 'Ada at 100 m')
  assert.equal(live.phase, 'answer')
  assert.deepEqual([byName(live, 'Ada').locked, byName(live, 'Bo').locked], [true, false])
  assert.ok(live.players.every((player) => !('answer' in player)))
  assert.doesNotMatch(JSON.stringify(host.log), /Mars|Pluto|Ven/, 'host sees no answer text while answers are open')
  const adaView = await ada.next(snapshot((view) => view.you.locked), 'Ada locked')
  assert.equal(adaView.you.depth, 100)
  await sleep(50)
  assert.doesNotMatch(JSON.stringify(bo.log), /Mars|Pluto|Ada|"players"/, 'Bo sees neither Ada’s answer nor her totals')
  assert.ok(bo.log.filter(ofType('snapshot')).every((view) => view.you.depth === 0))

  // Admissions are closed and players cannot advance.
  const late = await connect(port)
  late.send({ type: 'join', code, name: 'Cy', icon: '🦊' })
  assert.deepEqual(await late.next(ofType('error')), { type: 'error', error: 'closed', command: 'join' })
  late.socket.close()

  bo.send({ type: 'submit', round: 0, text: 'Venus' })
  const reveal = await host.next(snapshot((view) => view.phase === 'reveal'), 'round 1 reveal')
  assert.deepEqual(reveal.players.map(({ name, depth, answer }) => [name, depth, answer.name]),
    [['Ada', 100, 'Mars'], ['Bo', 300, 'Venus']])
  ada.send({ type: 'advance', round: 0 })
  assert.equal((await ada.next(ofType('error'))).error, 'forbidden')

  // Round 2: Bo's phone reloads mid-answer and reclaims the same seat.
  host.send({ type: 'advance', round: 0 })
  const entry = await bo.next(snapshot((view) => view.phase === 'answer' && view.round === 1), 'round 2 entry')
  bo.send({ type: 'submit', round: 1, text: 'Atl' }) // a rejected submit still saves the draft
  assert.equal((await bo.next(ofType('feedback'))).accepted, false)
  const reloaded = await connect(port)
  reloaded.send({ type: 'resume', code, token: bo.token })
  const [closed] = await once(bo.socket, 'close')
  assert.equal(closed, 4000, 'the old connection is replaced')
  const resumed = await reloaded.next(snapshot(), 'Bo resumed')
  assert.deepEqual([resumed.you.name, resumed.you.draft, resumed.you.depth, resumed.answerDeadline],
    ['Bo', 'Atl', 300, entry.answerDeadline])

  // The host reloads too, then the round closes and the new host tab advances it.
  host.socket.close()
  const host2 = await connect(port)
  host2.send({ type: 'resume', code, token: hostToken })
  await host2.next(snapshot((view) => view.role === 'host'), 'host resumed')
  ada.send({ type: 'submit', round: 1, text: 'Antarctic Ocean' })
  reloaded.send({ type: 'submit', round: 1, text: 'Pacific' })
  const reveal2 = await host2.next(snapshot((view) => view.phase === 'reveal'), 'round 2 reveal')
  assert.deepEqual(reveal2.players.map(({ depth, answer }) => [depth, answer.name]), [[700, 'Southern'], [400, 'Pacific']])

  host2.send({ type: 'advance', round: 1 })
  await reloaded.next(snapshot((view) => view.phase === 'answer' && view.round === 2), 'round 3 entry')
  ada.send({ type: 'submit', round: 2, text: 'Huron' })
  reloaded.send({ type: 'submit', round: 2, text: 'Lake Huron' })
  await host2.next(snapshot((view) => view.phase === 'reveal'), 'round 3 reveal')
  host2.send({ type: 'advance', round: 2 })
  const results = await host2.next(snapshot((view) => view.phase === 'results'), 'results')
  assert.deepEqual(results.standings.map(({ name, depth, rank, podium }) => [name, depth, rank, podium]),
    [['Ada', 1_300, 1, true], ['Bo', 1_000, 2, true]])
  const [adaFinal, boFinal] = await Promise.all([ada, reloaded].map((client) =>
    client.next(snapshot((view) => view.phase === 'results'), 'player results')))
  assert.deepEqual([adaFinal.you.rank, adaFinal.you.depth, boFinal.you.rank, boFinal.you.depth], [1, 1_300, 2, 1_000])

  for (const client of [ada, reloaded, host2]) client.socket.close()
})

test('the buzzer closes a round on its own and reveals drafts to the host only', async (t) => {
  const { app, port } = await startServer({ answerMs: 300 })
  t.after(() => app.close())
  const { host, code } = await createRoom(port)
  const ada = await join(port, code, 'Ada', '🐐')
  const bo = await join(port, code, 'Bo', '🦙')
  const cy = await join(port, code, 'Cy', '🦊')
  host.send({ type: 'start' })
  await Promise.all([ada, bo, cy].map((client) => client.next(snapshot((view) => view.phase === 'answer'))))
  ada.send({ type: 'draft', round: 0, text: 'Saturn' })
  bo.send({ type: 'draft', round: 0, text: 'Atlantis' })
  cy.socket.close() // a disconnected seat stays in the round with an empty draft

  const reveal = await host.next(snapshot((view) => view.phase === 'reveal'), 'buzzer reveal')
  assert.deepEqual(reveal.players.map(({ name, depth, answer, connected }) => [name, depth, answer, connected]), [
    ['Ada', 300, { outcome: 'accepted', name: 'Saturn', tier: 'schooler', points: 30 }, true],
    ['Bo', 0, { outcome: 'invalid', text: 'Atlantis', points: 0 }, true],
    ['Cy', 0, { outcome: 'blank', points: 0 }, false],
  ])
  const boView = await bo.next(snapshot((view) => view.phase === 'reveal'))
  assert.deepEqual(boView.you.result, { outcome: 'invalid', via: 'buzzer', input: 'Atlantis', points: 0 })
  assert.doesNotMatch(JSON.stringify(bo.log), /Saturn|Ada/)
  for (const client of [host, ada, bo]) client.socket.close()
})

test('an early close cancels the pending buzzer', async (t) => {
  const { app, port } = await startServer({ answerMs: 300 })
  t.after(() => app.close())
  const { host, code } = await createRoom(port)
  const ada = await join(port, code, 'Ada', '🐐')
  const bo = await join(port, code, 'Bo', '🦙')
  host.send({ type: 'start' })
  await Promise.all([ada, bo].map((client) => client.next(snapshot((view) => view.phase === 'answer'))))
  ada.send({ type: 'submit', round: 0, text: 'Mars' })
  bo.send({ type: 'submit', round: 0, text: 'Earth' })
  await host.next(snapshot((view) => view.phase === 'reveal'))
  assert.equal(app.rooms.get(code).timer, null)
  const seen = host.log.length
  await sleep(400) // past the original deadline
  assert.equal(host.log.length, seen, 'no further broadcast after the original deadline')
  for (const client of [host, ada, bo]) client.socket.close()
})

test('bad requests get errors and do not bind a seat', async (t) => {
  const { app, port } = await startServer()
  t.after(() => app.close())
  const client = await connect(port)
  const expectError = async (message, error) => {
    client.send(message)
    assert.equal((await client.next(ofType('error'), error)).error, error)
  }
  client.socket.send('not json')
  assert.equal((await client.next(ofType('error'))).error, 'bad-message')
  await expectError({ type: 'draft', round: 0, text: 'Mars' }, 'not-joined')
  await expectError({ type: 'join', code: 'ZZZZZZ', name: 'Ada', icon: '🐐' }, 'no-such-room')
  const { host, code } = await createRoom(port)
  await expectError({ type: 'join', code, name: 'Ada', icon: '🍕' }, 'icon-required')
  await expectError({ type: 'join', code, name: 'A'.repeat(25), icon: '🐐' }, 'name-too-long')
  await expectError({ type: 'resume', code, token: 'guess' }, 'bad-token')
  host.send({ type: 'start' })
  assert.equal((await host.next(ofType('error'))).error, 'not-enough-players')
  host.send({ type: 'join', code, name: 'Host', icon: '🐐' })
  assert.equal((await host.next(ofType('error'))).error, 'already-joined')
  for (const other of [client, host]) other.socket.close()
})

test('the join screen can see taken creatures, and a second player cannot take one', async (t) => {
  const { app, port } = await startServer()
  t.after(() => app.close())
  const { host, code } = await createRoom(port)
  const ada = await join(port, code, 'Ada', '🐐')

  const visitor = await connect(port)
  visitor.send({ type: 'peek', code: code.toLowerCase() })
  assert.deepEqual(await visitor.next(ofType('room')), { type: 'room', code, open: true, full: false, taken: ['🐐'] })
  visitor.send({ type: 'join', code, name: 'Bo', icon: '🐐' })
  assert.deepEqual(await visitor.next(ofType('error')), { type: 'error', error: 'icon-taken', command: 'join' })
  visitor.send({ type: 'join', code, name: 'Bo', icon: '🦙' })
  await visitor.next(ofType('welcome'))
  const lobby = await host.next(snapshot((view) => view.players.length === 2))
  assert.deepEqual(lobby.players.map(({ icon }) => icon), ['🐐', '🦙'])
  for (const client of [host, ada, visitor]) client.socket.close()
})

test('a player can leave the lobby and free their creature', async (t) => {
  const { app, port } = await startServer()
  t.after(() => app.close())
  const { host, code } = await createRoom(port)
  const ada = await join(port, code, 'Ada', '🐐')
  const bo = await join(port, code, 'Bo', '🦙')
  await host.next(snapshot((view) => view.players.length === 2))

  const boClosed = once(bo.socket, 'close') // listen before the server can close it
  bo.send({ type: 'leave' })
  assert.equal((await bo.next(ofType('left'))).type, 'left')
  const [closeCode] = await boClosed
  assert.equal(closeCode, 4001)
  const after = await host.next(snapshot((view) => view.players.length === 1))
  assert.deepEqual(after.players.map(({ name }) => name), ['Ada'])

  // Bo's creature is free again, and his old token no longer resumes a seat.
  const cy = await join(port, code, 'Cy', '🦙')
  const stale = await connect(port)
  stale.send({ type: 'resume', code, token: bo.token })
  assert.equal((await stale.next(ofType('error'))).error, 'bad-token')

  // Once the climb starts, nobody can leave.
  host.send({ type: 'start' })
  await ada.next(snapshot((view) => view.phase === 'preview'))
  ada.send({ type: 'leave' })
  assert.equal((await ada.next(ofType('error'))).error, 'already-started')
  for (const client of [host, ada, cy, stale]) client.socket.close()
})

test('the host can close the room from the lobby but not mid-game', async (t) => {
  const { app, port } = await startServer()
  t.after(() => app.close())

  // Mid-game, closing is refused so players are not stranded.
  const busy = await createRoom(port)
  const p1 = await join(port, busy.code, 'Ada', '🐐')
  const p2 = await join(port, busy.code, 'Bo', '🦙')
  busy.host.send({ type: 'start' })
  await p1.next(snapshot((view) => view.phase === 'preview'))
  busy.host.send({ type: 'close' })
  assert.equal((await busy.host.next(ofType('error'))).error, 'already-started')
  p1.send({ type: 'close' })
  assert.equal((await p1.next(ofType('error'))).error, 'forbidden')

  // From the lobby, everyone is told and the room disappears.
  const { host, code } = await createRoom(port)
  const ada = await join(port, code, 'Ada', '🐐')
  const closings = [host, ada].map((client) => once(client.socket, 'close')) // listen before closing
  host.send({ type: 'close' })
  for (const [index, client] of [host, ada].entries()) {
    await client.next(ofType('closed'))
    const [closeCode] = await closings[index]
    assert.equal(closeCode, 4001)
  }
  assert.equal(app.rooms.has(code), false)
  const late = await connect(port)
  late.send({ type: 'peek', code })
  assert.equal((await late.next(ofType('error'))).error, 'no-such-room')
  for (const client of [busy.host, p1, p2, late]) client.socket.close()
})

// Poll the server's room table instead of guessing how long a sweep takes.
async function until(check, label, timeout = 2_000) {
  for (const start = Date.now(); !check(); await sleep(10)) {
    if (Date.now() - start > timeout) throw new Error(`Timed out waiting until ${label}`)
  }
}

test('a full server refuses new rooms until one closes or is reclaimed', async (t) => {
  const { app, port } = await startServer({ maxRooms: 2 })
  t.after(() => app.close())
  const first = await createRoom(port)
  const second = await createRoom(port)

  const third = await connect(port)
  third.send({ type: 'create' })
  assert.deepEqual(await third.next(ofType('error')), { type: 'error', error: 'server-busy', command: 'create' })
  third.send({ type: 'start' })
  assert.equal((await third.next(ofType('error'))).error, 'not-joined', 'a refused create binds nothing')
  assert.equal(app.rooms.size, 2)

  first.host.send({ type: 'close' })
  await first.host.next(ofType('closed'))
  third.send({ type: 'create' })
  await third.next(ofType('welcome'), 'a freed slot')
  for (const client of [second.host, third]) client.socket.close()

  // A full server first reclaims abandoned rooms instead of waiting for its next sweep.
  const quiet = await startServer({ maxRooms: 1, emptyRoomMs: 50, sweepMs: 60 * 60_000 })
  t.after(() => quiet.app.close())
  const abandoned = await createRoom(quiet.port)
  abandoned.host.socket.close()
  await sleep(100)
  const next = await createRoom(quiet.port)
  assert.deepEqual([...quiet.app.rooms.keys()], [next.code])
  next.host.socket.close()
})

test('a room nobody is connected to closes after the empty limit', async (t) => {
  const { app, port } = await startServer({ emptyRoomMs: 200, sweepMs: 20 })
  t.after(() => app.close())
  const { host, code, token } = await createRoom(port)
  const ada = await join(port, code, 'Ada', '🐐')

  // One connected seat, host or player, keeps the room.
  host.socket.close()
  await sleep(400)
  assert.equal(app.rooms.has(code), true, 'a connected player keeps the room')

  // A reconnect within the limit restarts the clock.
  ada.socket.close()
  await sleep(100)
  const back = await connect(port)
  back.send({ type: 'resume', code, token })
  await back.next(ofType('welcome'), 'host resume')
  back.socket.close()
  await sleep(150)
  assert.equal(app.rooms.has(code), true, 'the clock restarted at the last disconnect')

  await until(() => !app.rooms.has(code), 'the empty room closes')
  const late = await connect(port)
  late.send({ type: 'resume', code, token })
  assert.equal((await late.next(ofType('error'))).error, 'no-such-room')
  late.socket.close()
})

test('a room with no commands for the idle limit closes for everyone still connected', async (t) => {
  const { app, port } = await startServer({ idleRoomMs: 300, sweepMs: 20 })
  t.after(() => app.close())
  const { host, code } = await createRoom(port)
  const ada = await join(port, code, 'Ada', '🐐')
  const closings = [host, ada].map((client) => once(client.socket, 'close'))

  // Any command, even a refused one, counts as activity.
  await sleep(200)
  host.send({ type: 'advance', round: 0 })
  await host.next(ofType('error'))
  await sleep(200)
  assert.equal(app.rooms.has(code), true, 'activity at 200 ms keeps the room past 300 ms')

  for (const [index, client] of [host, ada].entries()) {
    await client.next(ofType('closed'), 'idle close', 2_000)
    const [closeCode] = await closings[index]
    assert.equal(closeCode, 4001)
  }
  assert.equal(app.rooms.has(code), false)
})

test('a ping always gets a pong and never counts as room activity', async (t) => {
  const { app, port } = await startServer({ idleRoomMs: 300, sweepMs: 20 })
  t.after(() => app.close())

  // A socket that hasn't joined anything can ping without being told to join.
  const lurker = await connect(port)
  lurker.send({ type: 'ping' })
  await lurker.next(ofType('pong'), 'unbound pong')
  lurker.send({ type: 'peek', code: 'ZZZZZZ' })
  assert.equal((await lurker.next(ofType('error'))).error, 'no-such-room')
  assert.equal(lurker.log.filter(ofType('error')).length, 1, 'the ping itself caused no error')

  // Seated pages pinging every 50 ms still let the room expire for lack of commands.
  const { host, code } = await createRoom(port)
  const ada = await join(port, code, 'Ada', '🐐')
  const pinging = setInterval(() => [host, ada].forEach((client) => client.send({ type: 'ping' })), 50)
  t.after(() => clearInterval(pinging))
  await host.next(ofType('pong'), 'seated pong')
  await ada.next(ofType('closed'), 'idle close despite pings', 2_000)
  assert.equal(app.rooms.has(code), false)
  clearInterval(pinging)
  lurker.socket.close()
})

test('the server drops a connection that stops answering its pings', async (t) => {
  const { app, port } = await startServer({ heartbeatMs: 50 })
  t.after(() => app.close())
  const { host, code } = await createRoom(port)

  // A client that never answers protocol pings, like a phone that lost signal.
  const silent = new WebSocket(`ws://127.0.0.1:${port}/room`, { autoPong: false })
  await once(silent, 'open')
  const closed = once(silent, 'close')
  silent.send(JSON.stringify({ type: 'join', code, name: 'Ada', icon: '🐐' }))
  await host.next(snapshot((view) => byName(view, 'Ada')?.connected === true), 'Ada joins')

  await closed
  await host.next(snapshot((view) => byName(view, 'Ada')?.connected === false), 'Ada dropped')
  await sleep(200)
  assert.equal(host.socket.readyState, WebSocket.OPEN, 'a client that answers pings stays connected')
  host.socket.close()
})

test('the host chooses packs and settings in the lobby, and players see them', async (t) => {
  const { app, port } = await startServer({ pack: packs.classroom })
  t.after(() => app.close())
  const { host, code } = await createRoom(port)
  const lobby = await host.next(snapshot((view) => view.phase === 'lobby'), 'host lobby')
  assert.deepEqual(lobby.choices.packs, [
    { id: 'fixture', name: 'Starter', size: 3 }, { id: 'classroom', name: 'Classroom', size: 7 },
  ])
  assert.deepEqual(lobby.choices.answerMs, [5_000, 15_000, 25_000, 40_000], 'the test timing is offered too')
  assert.deepEqual(lobby.settings, {
    pack: 'classroom', packName: 'Classroom', rounds: 7, order: 'pack', answerMs: 5_000, autoAdvance: false, revealMs: 10_000,
  })
  assert.equal(lobby.roundCount, 7)

  const ada = await join(port, code, 'Ada', '🐐')
  const seen = await ada.next(snapshot(), 'player lobby')
  assert.equal(seen.settings.packName, 'Classroom')
  assert.equal(seen.choices, undefined, 'only the host gets the choices')
  ada.send({ type: 'configure', settings: { rounds: 2 } })
  assert.equal((await ada.next(ofType('error'))).error, 'forbidden')

  // Switching pack resets rounds to the new pack's size, capped at 10.
  host.send({ type: 'configure', settings: { pack: 'fixture', answerMs: 15_000 } })
  const changed = await ada.next(snapshot((view) => view.settings.pack === 'fixture'), 'player sees the change')
  assert.deepEqual([changed.settings.rounds, changed.settings.answerMs, changed.roundCount], [3, 15_000, 3])

  for (const settings of [{ rounds: 4 }, { rounds: 0 }, { answerMs: 1_234 }, { order: 'random' }, { autoAdvance: 'yes' },
    { pack: 'nope' }, { extra: 1 }, 'fixture', null]) {
    host.send({ type: 'configure', settings })
    assert.equal((await host.next(ofType('error'), JSON.stringify(settings))).error, 'bad-settings', JSON.stringify(settings))
  }

  const bo = await join(port, code, 'Bo', '🦙')
  host.send({ type: 'start' })
  const first = await bo.next(snapshot((view) => view.phase === 'preview'), 'preview')
  assert.equal(first.prompt, packs.fixture[0].text)
  assert.equal(Math.round(first.answerDeadline - first.previewDeadline), 15_000, 'clock times are fractional milliseconds')
  host.send({ type: 'configure', settings: { rounds: 1 } })
  assert.equal((await host.next(ofType('error'))).error, 'already-started')
  for (const client of [host, ada, bo]) client.socket.close()
})

// Two small generated topic packs, two families each.
const topicPack = (id, name) => ({
  id, version: 1, name,
  prompts: ['x', 'y'].flatMap((family) => [1, 2].map((n) => ({
    id: `${id}-${family}-${n}`, text: `Name a ${id} ${family}${n}`, source: 'test', topic: id, family: `${id}-${family}`,
    answers: [{ id: `${id}-${family}-${n}-a`, name: `${id} ${family}${n} answer`, aliases: [], tier: 'plankton' }],
  }))),
})

test('generated topic packs are offered beside the built-in ones, with Random drawing from all of them', async (t) => {
  const { app, port } = await startServer({
    contentPacks: [topicPack('movies', 'Movies & TV'), topicPack('music', 'Music')],
    settings: { pack: 'mixed', order: 'shuffled' },
  })
  t.after(() => app.close())
  const { host, code } = await createRoom(port)
  const lobby = await host.next(snapshot(), 'lobby')
  assert.deepEqual(lobby.choices.packs, [
    { id: 'fixture', name: 'Starter', size: 3 },
    { id: 'classroom', name: 'Classroom', size: 7 },
    { id: 'movies', name: 'Movies & TV', size: 4 },
    { id: 'music', name: 'Music', size: 4 },
    { id: 'mixed', name: 'Random', size: 8 },
  ])
  assert.deepEqual([lobby.settings.pack, lobby.settings.packName, lobby.settings.rounds], ['mixed', 'Random', 8])

  host.send({ type: 'configure', settings: { rounds: 4 } })
  await host.next(snapshot((view) => view.settings.rounds === 4), 'four rounds')
  await join(port, code, 'Ada', creatures[0])
  await join(port, code, 'Bo', creatures[1])
  host.send({ type: 'start' })
  await host.next(snapshot((view) => view.phase === 'preview'), 'preview')
  const drawn = app.rooms.get(code).room.rounds
  assert.equal(new Set(drawn.map(({ family }) => family)).size, 4, 'four rounds, four families')
  assert.deepEqual(drawn.map(({ topic }) => topic).sort(), ['movies', 'movies', 'music', 'music'])

  // A topic draws only from its own pack.
  const second = await createRoom(port)
  await second.host.next(snapshot(), 'second lobby')
  second.host.send({ type: 'configure', settings: { pack: 'music' } })
  await second.host.next(snapshot((view) => view.settings.pack === 'music'), 'music topic')
  await join(port, second.code, 'Cy', creatures[0])
  await join(port, second.code, 'Di', creatures[1])
  second.host.send({ type: 'start' })
  await second.host.next(snapshot((view) => view.phase === 'preview'), 'music preview')
  assert.ok(app.rooms.get(second.code).room.rounds.every(({ topic }) => topic === 'music'))
  assert.throws(() => createAppServer({ contentPacks: [topicPack('music', 'A'), topicPack('music', 'B')] }), /already in use/)
})

test('a shuffled, auto-advancing game reaches results with no host at all', async (t) => {
  const { app, port } = await startServer({ pack: packs.classroom, answerMs: 300, revealMs: 100 })
  t.after(() => app.close())
  const { host, code } = await createRoom(port)
  host.send({ type: 'configure', settings: { order: 'shuffled', rounds: 5, autoAdvance: true } })
  await host.next(snapshot((view) => view.settings.rounds === 5), 'configured')
  const ada = await join(port, code, 'Ada', '🐐')
  await join(port, code, 'Bo', '🦙')
  host.send({ type: 'start' })
  await host.next(snapshot((view) => view.phase === 'preview'), 'started')
  host.socket.close() // the host's tab closes; the game must not stall

  const prompts = []
  for (;;) {
    const view = await ada.next(snapshot((v) => ['preview', 'reveal', 'results'].includes(v.phase)), 'next phase', 3_000)
    if (view.phase === 'results') break
    if (view.phase === 'preview') prompts.push(view.prompt)
    if (view.phase === 'reveal') assert.ok(view.revealDeadline > view.serverNow, 'players see the countdown')
  }
  const texts = packs.classroom.map(({ text }) => text)
  assert.equal(prompts.length, 5)
  assert.equal(new Set(prompts).size, 5, 'no prompt repeats')
  assert.ok(prompts.every((prompt) => texts.includes(prompt)), 'every prompt comes from the chosen pack')
})

test('each shuffled game draws its own order', async (t) => {
  const { app, port } = await startServer({ pack: packs.classroom, settings: { order: 'shuffled' } })
  t.after(() => app.close())
  // Eight games all opening on the same one of seven prompts has odds near one in a million.
  const firsts = new Set()
  for (let game = 0; game < 8; game += 1) {
    const { host, code } = await createRoom(port)
    const ada = await join(port, code, 'Ada', '🐐')
    const bo = await join(port, code, 'Bo', '🦙')
    host.send({ type: 'start' })
    firsts.add((await ada.next(snapshot((view) => view.phase === 'preview'), `game ${game + 1}`)).prompt)
    for (const client of [host, ada, bo]) client.socket.close()
  }
  assert.ok(firsts.size > 1, `every game opened on “${[...firsts][0]}”`)
})

test('Pause holds a reveal for the host, Resume restarts it, and Next skips it', async (t) => {
  const { app, port } = await startServer({ revealMs: 300, settings: { autoAdvance: true } })
  t.after(() => app.close())
  const { host, code } = await createRoom(port)
  const ada = await join(port, code, 'Ada', '🐐')
  const bo = await join(port, code, 'Bo', '🦙')
  host.send({ type: 'start' })
  const lockIn = async (round, [a, b]) => {
    for (const phone of [ada, bo]) await phone.next(snapshot((view) => view.phase === 'answer' && view.round === round))
    ada.send({ type: 'submit', round, text: a })
    bo.send({ type: 'submit', round, text: b })
    return host.next(snapshot((view) => view.phase === 'reveal' && view.round === round), `reveal ${round + 1}`)
  }

  const reveal = await lockIn(0, ['Mars', 'Venus'])
  assert.ok(reveal.revealDeadline !== null && !reveal.paused)
  host.send({ type: 'pause' })
  const held = await bo.next(snapshot((view) => view.paused), 'players see the pause')
  assert.deepEqual([held.phase, held.revealDeadline], ['reveal', null])
  ada.send({ type: 'pause' })
  assert.equal((await ada.next(ofType('error'))).error, 'forbidden')
  await sleep(600)
  assert.equal(app.rooms.get(code).room.phase, 'reveal', 'a paused reveal waits past its length')

  host.send({ type: 'unpause' })
  const resumed = await host.next(snapshot((view) => !view.paused), 'resumed')
  assert.ok(resumed.revealDeadline - resumed.serverNow > 250, 'Resume gives a full countdown')
  await bo.next(snapshot((view) => view.phase === 'preview' && view.round === 1), 'auto-advance after resume')

  await lockIn(1, ['Pacific', 'Arctic'])
  host.send({ type: 'advance', round: 1 })
  const skipped = await bo.next(snapshot((view) => view.phase === 'preview' && view.round === 2), 'Next skips the countdown')
  assert.equal(skipped.revealDeadline, undefined)
  for (const client of [host, ada, bo]) client.socket.close()
})

test('pages are revalidated on every load while hashed assets cache for good', async (t) => {
  const { mkdtemp, mkdir, writeFile, rm } = await import('node:fs/promises')
  const { tmpdir } = await import('node:os')
  const { join: joinPath } = await import('node:path')
  const distDir = await mkdtemp(joinPath(tmpdir(), 'krazillion-dist-'))
  await mkdir(joinPath(distDir, 'assets'))
  await writeFile(joinPath(distDir, 'room.html'), '<!doctype html><title>room</title>')
  await writeFile(joinPath(distDir, 'assets', 'room-abc123.js'), 'export {}')
  const { app, port } = await startServer({ distDir })
  t.after(async () => {
    await app.close()
    await rm(distDir, { recursive: true, force: true })
  })
  const page = await fetch(`http://127.0.0.1:${port}/room.html`)
  assert.equal(page.status, 200)
  assert.equal(page.headers.get('cache-control'), 'no-cache')
  const asset = await fetch(`http://127.0.0.1:${port}/assets/room-abc123.js`)
  assert.equal(asset.headers.get('cache-control'), 'public, max-age=31536000, immutable')
})

test('30 simultaneous players get private spelling replies from a 10,000-answer bank', async (t) => {
  const { largePack } = await import('./fixtures/large-pack.js')
  const { creatures } = await import('../src/creatures.js')
  const demoPack = largePack()
  const { app, port } = await startServer({ demoPack, answerMs: 1_500 })
  t.after(() => app.close())
  const { host, code } = await createRoom(port)
  const players = await Promise.all(creatures.slice(0, 30).map((icon, i) => join(port, code, `Player ${i}`, icon)))
  host.send({ type: 'start' })
  await Promise.all(players.map((player) => player.next(snapshot((view) => view.phase === 'answer'))))
  const latencies = await Promise.all(players.map(async (player, i) => {
    const original = demoPack.prompts[0].answers[i + 100].name
    const started = performance.now()
    player.send({ type: 'submit', round: 0, text: `X${original.slice(1)}` })
    assert.equal((await player.next(ofType('feedback'))).suggestion, original)
    return performance.now() - started
  }))
  assert.equal(host.log.some(ofType('feedback')), false)
  players[0].send({ type: 'submit', round: 0, text: demoPack.prompts[0].answers[100].name })
  assert.equal((await players[0].next(ofType('feedback'))).accepted, true)
  const reveal = await host.next(snapshot((view) => view.phase === 'reveal'))
  assert.equal(reveal.players.filter(({ depth }) => depth === 100).length, 1)
  assert.equal(reveal.players.filter(({ answer }) => answer.outcome === 'invalid').length, 29)
  console.log(`10k bank, 30 WebSocket clients: p95 ${latencies.sort((a, b) => a - b)[28].toFixed(1)} ms`)
})

test('semantic matching bypasses built-in packs even when configured', async (t) => {
  const { packs } = await import('../src/packs.js')
  for (const pack of [packs.fixture, packs.classroom]) {
    let called = false
    const { app, port } = await startServer({ pack, semantic: { retrieve: () => { called = true } } })
    try {
      const { host, code } = await createRoom(port)
      const ada = await join(port, code, 'Ada', '🐐')
      await join(port, code, 'Bo', '🦙')
      host.send({ type: 'start' })
      await ada.next(snapshot((view) => view.phase === 'answer'))
      ada.send({ type: 'submit', round: 0, text: 'far away guess', attempt: 1 })
      assert.equal((await ada.next(ofType('feedback'))).reason, 'unknown')
      assert.equal(called, false)
      assert.equal(app.suggestionStats, undefined)
    } finally {
      await app.close()
    }
  }
})

test('semantic replies are private and discarded on editing, retry, reconnect and the buzzer', async (t) => {
  const { largePack } = await import('./fixtures/large-pack.js')
  const calls = []
  const semantic = {
    retrieve: async () => ['specimen-0'],
    choose: (request) => new Promise((resolve) => calls.push({ request, resolve })),
  }
  const { app, port } = await startServer({ demoPack: largePack(3), semantic, answerMs: 800 })
  t.after(() => app.close())
  const { host, code } = await createRoom(port)
  let ada = await join(port, code, 'Ada', '🐐')
  const bo = await join(port, code, 'Bo', '🦙')
  host.send({ type: 'start' })
  await ada.next(snapshot((view) => view.phase === 'answer'))
  const submit = (client, text, attempt) => {
    client.send({ type: 'submit', round: 0, text, attempt })
    return client.next(ofType('feedback'))
  }
  assert.equal((await submit(ada, 'Mooon', 1)).suggestion, 'Moon Jelly')
  assert.equal(app.suggestionStats.requests, 0)
  assert.equal((await submit(ada, 'round jellyfish', 2)).suggestion, undefined)
  assert.deepEqual(calls[0].request.candidates.map(({ id }) => id), ['specimen-0'])
  const answer = { id: 'specimen-0', probability: 0.95 }
  calls[0].resolve(answer)
  assert.deepEqual(await ada.next(ofType('suggestion')), { type: 'suggestion', round: 0, attempt: 2, name: 'Moon Jelly' })

  await submit(ada, 'another jellyfish clue', 3)
  ada.send({ type: 'draft', round: 0, text: 'edited clue' })
  await submit(ada, 'a third jellyfish clue', 4)
  calls[1].resolve(answer)
  // A fresh rejected submit supersedes the last request even without a draft edit.
  await submit(ada, 'new clue', 5)
  calls[2].resolve(answer)

  const oldAda = ada
  ada = await connect(port)
  ada.send({ type: 'resume', code, token: oldAda.token })
  await ada.next(ofType('welcome'))
  calls[3].resolve(answer)
  await submit(ada, 'buzzer clue', 6)
  await host.next(snapshot((view) => view.phase === 'reveal'))
  calls[4].resolve(answer)
  await sleep(30)
  assert.equal(oldAda.log.filter(ofType('suggestion')).length, 1)
  assert.equal(ada.log.some(ofType('suggestion')), false)
  assert.equal(host.log.some(ofType('suggestion')), false)
  assert.equal(bo.log.some(ofType('suggestion')), false)
  assert.equal(app.rooms.get(code).room.players.values().next().value.points, 0)
})

test('30 demo clients can keep playing through slow, failed and saturated semantic lookups', async (t) => {
  const { largePack } = await import('./fixtures/large-pack.js')
  const { creatures } = await import('../src/creatures.js')
  const semantic = {
    timeoutMs: 100,
    retrieve: async () => ['specimen-0', 'specimen-1'],
    async choose({ guess, candidates, signal }) {
      assert.deepEqual(candidates.map(({ id }) => id), ['specimen-0', 'specimen-1'])
      if (guess.endsWith('0')) return { id: 'specimen-0', probability: 0.95 }
      if (guess.endsWith('1')) throw new Error('Test outage')
      if (guess.endsWith('2')) return { id: 'specimen-2', probability: 1 } // outside shortlist
      if (guess.endsWith('3')) return { id: 'specimen-0', probability: 0.89 }
      if (guess.endsWith('4')) return { id: 'no_match', probability: 1 }
      await sleep(500, null, { signal })
    },
  }
  const choose = semantic.choose
  let unblock
  const gate = new Promise((resolve) => { unblock = resolve })
  semantic.choose = async (request) => {
    await gate
    return choose(request)
  }
  const { app, port } = await startServer({ demoPack: largePack(), semantic, answerMs: 1_000 })
  t.after(() => app.close())
  const { host, code } = await createRoom(port)
  const players = await Promise.all(creatures.slice(0, 30).map((icon, i) => join(port, code, `Player ${i}`, icon)))
  host.send({ type: 'start' })
  await Promise.all(players.map((player) => player.next(snapshot((view) => view.phase === 'answer'))))
  // Release remote calls only after feedback, so saturation is deterministic.
  let latencies
  try {
    // Capture feedback timing on the same clock, including socket delivery.
    latencies = await Promise.all(players.map(async (player, i) => {
      const started = performance.now()
      player.send({ type: 'submit', round: 0, text: `description ${i}`, attempt: 1 })
      await player.next(ofType('feedback'))
      return performance.now() - started
    }))
  } finally {
    unblock()
  }
  const winner = await players[0].next(ofType('suggestion'))
  players[0].send({ type: 'submit', round: 0, text: winner.name, attempt: 2 })
  assert.equal((await players[0].next(ofType('feedback'))).points, 60)
  const revealed = await host.next(snapshot((view) => view.phase === 'reveal'))
  assert.equal(revealed.players.filter(({ depth }) => depth === 600).length, 1)
  assert.equal(revealed.players.filter(({ depth }) => depth === 0).length, 29)
  assert.equal(players.flatMap(({ log }) => log.filter(ofType('suggestion'))).length, 1)
  assert(app.suggestionStats.skipped > 0)
  assert(app.suggestionStats.failed > 0)
  assert(app.suggestionStats.timedOut > 0)
  console.log(`10k semantic rehearsal with fake adapter: p95 retry ${latencies.sort((a, b) => a - b)[28].toFixed(1)} ms ${JSON.stringify(app.suggestionStats)}`)
})

// A small generated-style pack: one prompt with two answers.
const jevPack = (id, promptId, names) => ({
  id, name: id, version: 1,
  prompts: [{
    id: promptId, text: `Name a ${id} answer`, source: 'Test fixture', topic: id, family: `${id}-family`,
    answers: names.map((name, i) => ({ id: `${promptId}-${i}`, name, aliases: [], tier: 'plankton', description: `${name} (${id})` })),
  }],
})

test('Jev covers every pack with vectors: Demo, a topic and Random, never Demo in Random', async (t) => {
  const { largePack } = await import('./fixtures/large-pack.js')
  const books = jevPack('books', 'books-prompt', ['Moby-Dick', 'Dracula'])
  const films = jevPack('films', 'films-prompt', ['The General', 'Metropolis'])
  const asked = []
  const semantic = {
    retrieve: async (promptId) => [`${promptId}-0`, 'specimen-0'],
    choose: async ({ guess, candidates }) => {
      asked.push(guess)
      return { id: candidates[0].id, probability: 0.95 }
    },
    packIds: ['synthetic-benchmark', 'books'], // films has no vectors
  }
  const { app, port } = await startServer({ demoPack: largePack(3), contentPacks: [books, films], semantic })
  t.after(() => app.close())

  // Random draws from the topics only, so it can't spend the curated demo rounds.
  const { host } = await createRoom(port)
  const lobby = await host.next(snapshot((view) => view.phase === 'lobby'))
  assert.deepEqual(lobby.choices.packs.find(({ id }) => id === 'mixed'), { id: 'mixed', name: 'Random', size: 2 })
  assert.equal(lobby.settings.pack, 'synthetic-benchmark', 'the demo pack is the default')
  host.socket.close()

  async function suggestionFor(pack, guess) {
    const { host: h, code } = await createRoom(port)
    h.send({ type: 'configure', settings: { pack, order: 'pack' } })
    await h.next(snapshot((view) => view.settings.pack === pack))
    const ada = await join(port, code, 'Ada', '🐐')
    await join(port, code, 'Bo', '🦙')
    h.send({ type: 'start' })
    const answer = await ada.next(snapshot((view) => view.phase === 'answer'))
    ada.send({ type: 'submit', round: 0, text: guess, attempt: 1 })
    await ada.next(ofType('feedback'))
    const reply = await Promise.race([ada.next(ofType('suggestion')), sleep(300).then(() => null)])
    return { prompt: answer.prompt, name: reply?.name }
  }

  assert.equal((await suggestionFor('synthetic-benchmark', 'jellyfish clue')).name, 'Moon Jelly', 'Demo keeps Jev')
  assert.equal((await suggestionFor('books', 'whale novel')).name, 'Moby-Dick', 'a topic with vectors gets Jev')
  assert.equal((await suggestionFor('films', 'keaton train film')).name, undefined, 'a topic without vectors stays spelling-only')
  const random = await suggestionFor('mixed', 'some clue')
  assert.equal(random.name, random.prompt === books.prompts[0].text ? 'Moby-Dick' : undefined, 'Random follows each prompt’s pack')
  assert.equal((await suggestionFor('fixture', 'red planet')).name, undefined, 'built-in packs never ask Jev')
  assert.ok(!asked.includes('keaton train film') && !asked.includes('red planet'))
})

test('a prompt id used by two packs is refused at start-up', () => {
  const books = jevPack('books', 'shared-prompt', ['Moby-Dick', 'Dracula'])
  const films = jevPack('films', 'shared-prompt', ['The General', 'Metropolis'])
  assert.throws(() => createAppServer({ contentPacks: [books, films] }), /shared-prompt.*already used/)
})
