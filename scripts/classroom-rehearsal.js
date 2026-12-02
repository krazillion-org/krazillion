// Classroom rehearsal: one host and 30 scripted players play the seven-prompt
// classroom pack against the real server process over the real protocol, at
// normal durations. Every seat follows a predetermined script with
// hand-written expected points. Round 6 is closed by the buzzer, one seat
// disconnects across that deadline, and the host reloads during a reveal.
// The host plays the pack in order. By default the host advances every reveal;
// with --auto-advance, 5-second reveals move on by themselves instead.
//
// Run with `npm run test:classroom` (add `-- --auto-advance`). Exits non-zero on any mismatch.

import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import WebSocket from 'ws'
import { creatures } from '../src/creatures.js'
import { packs } from '../src/packs.js'

const SEATS = 30
const ROUNDS = packs.classroom.length
const BUZZER_ROUND = 5 // 0-based: the noble gas prompt
const HOST_RELOAD_ROUND = 2 // the host reloads during this round's reveal
const DROPPED_SEAT = 6 // disconnects across the buzzer round's deadline
const METRES_PER_POINT = 10
const WAIT = 40_000 // above a 3 s preview plus a 25 s answer window
const AUTO = process.argv.includes('--auto-advance')
if (SEATS > creatures.length) throw new Error(`Only ${creatures.length} creatures for ${SEATS} seats; each seat needs its own.`)

// For each round: what a seat does and the points it should earn, written by
// hand from the curated tiers rather than computed by the game code.
// submit: tried in order until one is accepted. draft: left in the box.
const plays = [
  [ // planets
    [{ submit: ['Mars'] }, 10], [{ submit: ['Neptune'] }, 85], [{ submit: ['Pluto', 'Venus'] }, 30],
    [{ submit: ['  uranus '] }, 60], [{ submit: ['Earth'] }, 10], [{ submit: ['Saturn'] }, 30],
    [{ submit: ['Jupiter'] }, 10], [{ submit: ['Mercury'] }, 30],
  ],
  [ // oceans
    [{ submit: ['Antarctic Ocean'] }, 60], [{ submit: ['Pacific'] }, 10], [{ submit: ['Atlantis', 'Atlantic Ocean'] }, 10],
    [{ submit: ['Indian Ocean'] }, 30], [{ submit: ['arctic'] }, 30], [{ submit: ['Southern'] }, 60],
  ],
  [ // Great Lakes
    [{ submit: ['Lake Huron'] }, 60], [{ submit: ['Superior'] }, 10], [{ submit: ['Erie'] }, 30],
    [{ submit: ['Lake Ontario'] }, 30], [{ submit: ['Michigan'] }, 10], [{ submit: ['Tahoe', 'Huron'] }, 60],
  ],
  [ // continents
    [{ submit: ['Asia'] }, 10], [{ submit: ['Oceania'] }, 30], [{ submit: ['Antarctica'] }, 60],
    [{ submit: ['North America'] }, 30], [{ submit: ['Africa'] }, 10], [{ submit: ['Europe'] }, 10],
    [{ submit: ['Pangaea', 'South America'] }, 30],
  ],
  [ // chess
    [{ submit: ['Castle'] }, 60], [{ submit: ['Queen'] }, 10], [{ submit: ['Horse'] }, 30],
    [{ submit: ['Bishop'] }, 30], [{ submit: ['Pawn'] }, 10], [{ submit: ['King'] }, 10],
    [{ submit: ['Jester', 'Rook'] }, 60],
  ],
  [ // noble gases: closed by the buzzer
    [{ draft: 'Argon' }, 30], [{ draft: 'Oxygen' }, 0], [{ draft: '' }, 0], [{ submit: ['Xenon'] }, 60],
    [{ draft: 'oganesson' }, 85], [{ draft: 'Helium' }, 10], [{ submit: ['Hydrogen', 'Neon'] }, 10],
    [{ draft: 'Radon' }, 60], [{ draft: 'Krypton ' }, 60], [{ submit: ['  argon'] }, 30],
  ],
  [ // states bordering Canada
    [{ submit: ['Ohio'] }, 85], [{ submit: ['Maine'] }, 30], [{ submit: ['Washington'] }, 10],
    [{ submit: ['Idaho'] }, 60], [{ submit: ['Texas', 'Alaska'] }, 10], [{ submit: ['New York'] }, 10],
    [{ submit: ['Minnesota'] }, 30], [{ submit: ['Pennsylvania'] }, 85], [{ submit: ['Vermont'] }, 30],
  ],
]

function scriptFor(seat) {
  return plays.map((options, round) => {
    if (seat === DROPPED_SEAT && round === BUZZER_ROUND) return [{ draft: 'Krypton', disconnect: true }, 60]
    return options[(seat + round * 3) % options.length]
  })
}

const seats = Array.from({ length: SEATS }, (_, seat) => {
  const script = scriptFor(seat)
  const points = script.reduce((sum, [, earned]) => sum + earned, 0)
  return { seat, name: `Climber ${String(seat + 1).padStart(2, '0')}`, icon: creatures[seat], script, depth: points * METRES_PER_POINT }
})
for (const seat of seats) seat.rank = 1 + seats.filter((other) => other.depth > seat.depth).length

// ---------- protocol client ----------

function connect(port) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}/room`)
    const client = {
      socket, log: [], cursor: 0, waiters: [],
      send: (message) => socket.send(JSON.stringify(message)),
      next(match, label, timeout = 5_000) {
        return new Promise((done, fail) => {
          const waiter = { match, done }
          waiter.timer = setTimeout(() => {
            client.waiters = client.waiters.filter((other) => other !== waiter)
            fail(new Error(`Timed out waiting for ${label}`))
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
          waiter.done(client.log[index])
        }
      },
    }
    socket.on('message', (data) => { client.log.push(JSON.parse(data)); client.drain() })
    socket.once('open', () => resolve(client))
    socket.once('error', reject)
  })
}

const snapshot = (match) => (message) => message.type === 'snapshot' && match(message)

function startServer() {
  return new Promise((resolve, reject) => {
    const serverPath = fileURLToPath(new URL('../server/index.js', import.meta.url))
    const child = spawn(process.execPath, [serverPath, '--pack', 'classroom'], { env: { ...process.env, PORT: '0' } })
    let output = ''
    child.stdout.on('data', (chunk) => {
      output += chunk
      const port = output.match(/running at http:\/\/localhost:(\d+)/)?.[1]
      if (port) resolve({ child, port: Number(port) })
    })
    child.stderr.on('data', (chunk) => process.stderr.write(chunk))
    child.once('exit', (code) => reject(new Error(`Server exited early (${code}): ${output}`)))
  })
}

// ---------- rehearsal ----------

const problems = []
const check = (ok, message) => { if (!ok) problems.push(message) }

async function playRound(client, seat, round) {
  const [play] = seat.script[round]
  await client.next(snapshot((view) => view.phase === 'answer' && view.round === round), `${seat.name} round ${round + 1} entry`, WAIT)
  if (play.submit) {
    for (const text of play.submit) {
      client.send({ type: 'submit', round, text })
      const feedback = await client.next((message) => message.type === 'feedback' && message.round === round, `${seat.name} feedback`)
      if (feedback.accepted) break
    }
  } else if (play.draft) {
    client.send({ type: 'draft', round, text: play.draft })
  }
  if (play.disconnect) client.socket.close()
}

async function main() {
  const started = Date.now()
  const { child, port } = await startServer()
  try {
    let host = await connect(port)
    host.send({ type: 'create' })
    const { code, token: hostToken } = await host.next((message) => message.type === 'welcome', 'host welcome')
    host.send({ type: 'configure', settings: { order: 'pack', autoAdvance: AUTO, ...(AUTO ? { revealMs: 5_000 } : {}) } })
    await host.next(snapshot((view) => view.settings.order === 'pack' && view.settings.autoAdvance === AUTO), 'host settings')

    const clients = await Promise.all(seats.map(async (seat) => {
      const client = await connect(port)
      client.send({ type: 'join', code, name: seat.name, icon: seat.icon })
      const welcome = await client.next((message) => message.type === 'welcome', `${seat.name} welcome`)
      seat.token = welcome.token
      return client
    }))
    const lobby = await host.next(snapshot((view) => view.players.length === SEATS), `${SEATS}-seat lobby`)
    const names = lobby.players.map(({ name }) => name)
    check(new Set(names).size === SEATS && seats.every(({ name }) => names.includes(name)), 'lobby roster does not list each seat once')

    // Seat 0 never disconnects; its snapshots give the phase sequence.
    const observer = clients[0]
    host.send({ type: 'start' })

    for (let round = 0; round < ROUNDS; round += 1) {
      const entry = await observer.next(snapshot((view) => view.phase === 'preview' && view.round === round), `round ${round + 1} preview`, WAIT)
      check(entry.prompt === packs.classroom[round].text, `round ${round + 1} showed “${entry.prompt}”`)
      await Promise.all(seats.map((seat) => playRound(clients[seat.seat], seat, round)))
      const reveal = await host.next(snapshot((view) => view.phase === 'reveal' && view.round === round), `round ${round + 1} reveal`, WAIT)

      if (round === BUZZER_ROUND) {
        const dropped = reveal.players.find(({ name }) => name === seats[DROPPED_SEAT].name)
        check(!dropped.connected && dropped.answer?.name === 'Krypton', 'dropped seat’s draft was not graded at the buzzer while disconnected')
        const returning = await connect(port)
        returning.send({ type: 'resume', code, token: seats[DROPPED_SEAT].token })
        const resumed = await returning.next(snapshot(() => true), 'dropped seat resume')
        check(resumed.you.result?.via === 'buzzer' && resumed.you.result?.name === 'Krypton', 'dropped seat did not see its buzzer result after resuming')
        clients[DROPPED_SEAT] = returning
      }

      if (round === HOST_RELOAD_ROUND) {
        host.socket.close()
        host = await connect(port)
        host.send({ type: 'resume', code, token: hostToken })
        const back = await host.next(snapshot((view) => view.role === 'host'), 'host resume')
        check(back.phase === 'reveal' && back.round === round && back.players.every(({ answer }) => answer), 'reloaded host did not return to the same reveal')
      }
      if (!AUTO) host.send({ type: 'advance', round })
    }

    const results = await host.next(snapshot((view) => view.phase === 'results'), 'host results', WAIT)
    const finals = await Promise.all(clients.map((client, seat) =>
      client.next(snapshot((view) => view.phase === 'results'), `${seats[seat].name} results`)))

    // Every round must close exactly once, in order, as seen by one steady seat.
    const sequence = observer.log.filter((message) => message.type === 'snapshot').map(({ phase, round }) => `${phase}:${round}`)
      .filter((key, index, all) => key !== all[index - 1])
    const closes = Array.from({ length: ROUNDS }, (_, round) => sequence.filter((key) => key === `reveal:${round}`).length)
    check(closes.every((count) => count === 1), `reveal count per round was [${closes}]`)

    check(results.standings.length === SEATS && new Set(results.standings.map(({ id }) => id)).size === SEATS,
      'final standings do not list each seat once')

    const rows = seats.map((seat, index) => {
      const hostRow = results.standings.find(({ name }) => name === seat.name)
      const phone = finals[index].you
      const ok = hostRow?.depth === seat.depth && hostRow?.rank === seat.rank && phone.depth === seat.depth && phone.rank === seat.rank
      check(ok, `${seat.name}: expected rank ${seat.rank} at ${seat.depth} m, host shows rank ${hostRow?.rank} at ${hostRow?.depth} m, phone shows rank ${phone.rank} at ${phone.depth} m`)
      return { seat: seat.name, icon: seat.icon, expected: `${seat.rank} · ${seat.depth} m`, host: `${hostRow?.rank} · ${hostRow?.depth} m`, phone: `${phone.rank} · ${phone.depth} m`, ok: ok ? '✓' : '✗' }
    })

    console.log(`\nClassroom rehearsal${AUTO ? ' (auto-advance)' : ''}: ${SEATS} players, ${closes.filter((count) => count === 1).length} of ${ROUNDS} rounds closed once, ${((Date.now() - started) / 1_000).toFixed(1)} s`)
    console.log(`Buzzer round ${BUZZER_ROUND + 1}, ${seats[DROPPED_SEAT].name} disconnected across its deadline, host reloaded during reveal ${HOST_RELOAD_ROUND + 1}.`)
    console.table(rows.sort((a, b) => Number.parseInt(a.expected) - Number.parseInt(b.expected) || a.seat.localeCompare(b.seat)))
    const podium = results.standings.filter(({ podium }) => podium).map(({ rank, name, depth }) => `${rank}. ${name} ${depth} m`)
    console.log(`Podium: ${podium.join(' · ')}`)
  } finally {
    child.kill()
  }

  if (problems.length) {
    console.error(`\n${problems.length} mismatch(es):\n- ${problems.join('\n- ')}`)
    process.exitCode = 1
  } else {
    console.log('\nAll seats, rounds, standings and private ranks match the fixture.')
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
