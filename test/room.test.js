import assert from 'node:assert/strict'
import test from 'node:test'
import { ANSWER_MS, PREVIEW_MS } from '../src/game.js'
import { prompts } from '../src/prompts.js'
import {
  REVEAL_MS, addPlayer, advance, configure, createRoom, depthOf, draft, nextDeadline, pause, rank, reconcile,
  removePlayer, resume, start, standings, submit, takenIcons,
} from '../server/room.js'

const OPEN = PREVIEW_MS // answer entry opens for round 1
const BUZZER = PREVIEW_MS + ANSWER_MS // answer deadline for round 1

// A started room with Ada and Bo, answer entry open on round 1 at OPEN.
function openRoom(pack = prompts) {
  const room = createRoom({ code: 'ABCDEF', pack })
  addPlayer(room, { id: 'ada', name: 'Ada', icon: '🐐' })
  addPlayer(room, { id: 'bo', name: 'Bo', icon: '🦙' })
  assert.deepEqual(start(room, 0), { ok: true })
  reconcile(room, OPEN)
  assert.equal(room.phase, 'answer')
  return room
}

const seat = (room, id) => room.players.get(id)

test('the three-round fixture closes early, at the buzzer, then early again, and ranks Ada over Bo', () => {
  const room = openRoom()

  // Round 1: Pluto is retried privately, Mars locks Ada while Bo still types.
  assert.deepEqual(submit(room, 'ada', 0, 'Pluto', 4_000).grade, { accepted: false, reason: 'unknown' })
  assert.equal(seat(room, 'ada').locked, false)
  submit(room, 'ada', 0, 'Mars', 5_000)
  assert.equal(room.phase, 'answer')
  assert.equal(depthOf(seat(room, 'ada')), 100)
  draft(room, 'bo', 0, 'Ven', 5_500)
  submit(room, 'bo', 0, 'Venus', 6_000)
  assert.equal(room.phase, 'reveal')
  assert.deepEqual([...room.players.values()].map(({ results }) => results[0].name), ['Mars', 'Venus'])
  assert.equal(reconcile(room, 60_000), false, 'a reveal waits for the host')

  // Round 2: both drafts stay in the box and the shared deadline closes it.
  advance(room, 0, 61_000)
  reconcile(room, 61_000 + OPEN)
  draft(room, 'ada', 1, 'Antarctic Ocean', 66_000)
  draft(room, 'bo', 1, 'Atlantis', 66_000)
  assert.equal(reconcile(room, 61_000 + BUZZER), true)
  assert.equal(room.phase, 'reveal')
  assert.deepEqual(seat(room, 'ada').results[1],
    { outcome: 'accepted', via: 'buzzer', input: 'Antarctic Ocean', name: 'Southern', tier: 'rare', points: 60 })
  assert.deepEqual(seat(room, 'bo').results[1],
    { outcome: 'invalid', via: 'buzzer', input: 'Atlantis', points: 0 })
  assert.deepEqual([depthOf(seat(room, 'ada')), depthOf(seat(room, 'bo'))], [700, 300])

  // Round 3: Huron and its alias score the same; then the host shows results.
  advance(room, 1, 90_000)
  reconcile(room, 90_000 + OPEN)
  submit(room, 'ada', 2, 'Huron', 95_000)
  submit(room, 'bo', 2, 'Lake Huron', 96_000)
  assert.equal(room.phase, 'reveal')
  advance(room, 2, 97_000)
  assert.equal(room.phase, 'results')
  assert.deepEqual(standings(room).map(({ name, depth, rank, podium }) => [name, depth, rank, podium]),
    [['Ada', 1_300, 1, true], ['Bo', 900, 2, true]])
})

test('the lobby needs two players and closes admissions at start', () => {
  const room = createRoom({ code: 'ABCDEF', pack: prompts })
  addPlayer(room, { id: 'ada', name: '  Ada  ', icon: '🐐' })
  assert.equal(seat(room, 'ada').name, 'Ada')
  assert.deepEqual(addPlayer(room, { id: 'nameless', name: '  ', icon: '🦙' }), { ok: false, error: 'name-required' })
  assert.deepEqual(addPlayer(room, { id: 'ada', name: 'Ada', icon: '🐐' }), { ok: false, error: 'duplicate-seat' })
  assert.deepEqual(start(room, 0), { ok: false, error: 'not-enough-players' })
  assert.deepEqual(addPlayer(room, { id: 'bo', name: 'Bo', icon: '🐐' }), { ok: false, error: 'icon-taken' })
  addPlayer(room, { id: 'bo', name: 'Ada', icon: '🦙' }) // the same name is allowed; creatures tell them apart
  assert.deepEqual(start(room, 0), { ok: true })
  assert.deepEqual(addPlayer(room, { id: 'cy', name: 'Cy', icon: '🦊' }), { ok: false, error: 'closed' })
  assert.deepEqual(start(room, 1), { ok: false, error: 'already-started' })
  assert.equal(room.players.size, 2)
})

test('unlimited retries keep the deadline, and a locked seat cannot score again', () => {
  const room = openRoom()
  for (const [index, input] of ['Pluto', '', 'Huron', 'Mars Rover'].entries()) {
    assert.equal(submit(room, 'ada', 0, input, 4_000 + index).grade.accepted, false)
  }
  assert.equal(room.answerDeadline, BUZZER)
  submit(room, 'ada', 0, 'Neptune', 5_000)
  assert.deepEqual(submit(room, 'ada', 0, 'Neptune', 5_001), { ok: false, error: 'locked' })
  assert.deepEqual(draft(room, 'ada', 0, 'Mars', 5_002), { ok: false, error: 'locked' })
  assert.equal(seat(room, 'ada').points, 85)
  assert.equal(seat(room, 'ada').draft, 'Neptune')
})

test('identical answers earn identical gains', () => {
  const room = openRoom()
  submit(room, 'ada', 0, 'Uranus', 4_000)
  submit(room, 'bo', 0, '  uRaNuS ', 4_500)
  assert.deepEqual([...room.players.values()].map(depthOf), [600, 600])
})

test('the buzzer grades accepted, cleared and invalid drafts, including idle seats', () => {
  const room = createRoom({ code: 'ABCDEF', pack: prompts })
  for (const [id, icon] of [['ada', '🐐'], ['bo', '🦙'], ['cy', '🦊'], ['di', '🦉']]) addPlayer(room, { id, name: id, icon })
  start(room, 0)
  reconcile(room, OPEN)
  draft(room, 'ada', 0, 'Saturn', 4_000) // then disconnects; the saved draft still counts
  draft(room, 'bo', 0, 'Mars', 4_000)
  draft(room, 'bo', 0, '', 4_500) // clearing a valid draft leaves nothing to grade
  draft(room, 'cy', 0, 'Pluto', 4_000)
  // di never types
  reconcile(room, BUZZER)
  const outcomes = [...room.players.values()].map(({ results: [r] }) => [r.outcome, r.points])
  assert.deepEqual(outcomes, [['accepted', 30], ['blank', 0], ['invalid', 0], ['blank', 0]])
})

test('the buzzer leaves an already locked seat with its single result', () => {
  const room = openRoom()
  submit(room, 'ada', 0, 'Mars', 4_000)
  draft(room, 'bo', 0, 'Venus', 5_000)
  reconcile(room, BUZZER)
  assert.deepEqual(seat(room, 'ada').results, [
    { outcome: 'accepted', via: 'submit', input: 'Mars', name: 'Mars', tier: 'plankton', points: 10 },
  ])
  assert.deepEqual([seat(room, 'ada').points, seat(room, 'bo').points], [10, 30])
})

test('at exactly the deadline the buzzer wins and an in-flight submit misses the cutoff', () => {
  const before = openRoom()
  submit(before, 'ada', 0, 'Mars', BUZZER - 1)
  assert.equal(seat(before, 'ada').results[0].via, 'submit')

  const room = openRoom()
  draft(room, 'ada', 0, 'Mar', 10_000)
  assert.deepEqual(submit(room, 'ada', 0, 'Mars', BUZZER), { ok: false, error: 'stale' })
  assert.equal(room.phase, 'reveal')
  assert.deepEqual(seat(room, 'ada').results[0], { outcome: 'invalid', via: 'buzzer', input: 'Mar', points: 0 })
})

test('a delayed wake-up skips from preview through the buzzer and closes only once', () => {
  const room = createRoom({ code: 'ABCDEF', pack: prompts })
  addPlayer(room, { id: 'ada', name: 'Ada', icon: '🐐' })
  addPlayer(room, { id: 'bo', name: 'Bo', icon: '🦙' })
  start(room, 0)
  assert.deepEqual(draft(room, 'ada', 0, 'Mars', OPEN - 1), { ok: false, error: 'stale' })
  assert.equal(reconcile(room, 90_000), true)
  assert.equal(room.phase, 'reveal')
  assert.equal(reconcile(room, 91_000), false)
  for (const player of room.players.values()) {
    assert.equal(player.results.length, 1)
    assert.equal(player.points, 0)
  }
})

test('stale rounds and repeated advances are ignored; only a reveal can advance', () => {
  const room = openRoom()
  assert.deepEqual(advance(room, 0, 4_000), { ok: false, error: 'stale' })
  submit(room, 'ada', 0, 'Mars', 4_000)
  submit(room, 'bo', 0, 'Earth', 4_000)
  assert.deepEqual(advance(room, 1, 5_000), { ok: false, error: 'stale' })
  assert.deepEqual(advance(room, 0, 5_000), { ok: true })
  assert.deepEqual(advance(room, 0, 5_001), { ok: false, error: 'stale' })
  assert.equal(room.round, 1)
  reconcile(room, 5_000 + OPEN)
  assert.deepEqual(submit(room, 'bo', 0, 'Mars', 9_000), { ok: false, error: 'stale' })
  assert.deepEqual(draft(room, 'nobody', 1, 'Pacific', 9_000), { ok: false, error: 'unknown-seat' })
  assert.equal(seat(room, 'bo').draft, '')
})

test('a one-prompt room reaches results after one reveal and then ignores advances', () => {
  const room = openRoom([prompts[2]])
  submit(room, 'ada', 0, 'Superior', 4_000)
  submit(room, 'bo', 0, 'Lake Superior', 4_000)
  advance(room, 0, 5_000)
  assert.equal(room.phase, 'results')
  assert.deepEqual(advance(room, 0, 5_001), { ok: false, error: 'stale' })
  assert.deepEqual(standings(room).map(({ rank }) => rank), [1, 1])
})

test('equal depths share a place and the next rank skips the occupied positions', () => {
  const places = (depths) => rank(depths.map((depth, id) => ({ id, depth })))
    .map(({ depth, rank, podium }) => [depth, rank, podium])
  assert.deepEqual(places([700, 900, 100, 700]),
    [[900, 1, true], [700, 2, true], [700, 2, true], [100, 4, false]])
  assert.deepEqual(places([900, 700, 600, 600]),
    [[900, 1, true], [700, 2, true], [600, 3, true], [600, 3, true]])
})

test('each creature belongs to one seat, and leaving the lobby frees it', () => {
  const room = createRoom({ code: 'ABCDEF', pack: prompts })
  addPlayer(room, { id: 'ada', name: 'Ada', icon: '🐐' })
  addPlayer(room, { id: 'bo', name: 'Bo', icon: '🦙' })
  assert.deepEqual(takenIcons(room), ['🐐', '🦙'])
  assert.deepEqual(addPlayer(room, { id: 'cy', name: 'Cy', icon: '🦙' }), { ok: false, error: 'icon-taken' })

  assert.deepEqual(removePlayer(room, 'bo'), { ok: true })
  assert.deepEqual(removePlayer(room, 'bo'), { ok: false, error: 'unknown-seat' })
  assert.deepEqual(takenIcons(room), ['🐐'])
  assert.deepEqual(addPlayer(room, { id: 'cy', name: 'Cy', icon: '🦙' }), { ok: true })

  // Once the climb starts the roster is fixed.
  start(room, 0)
  assert.deepEqual(removePlayer(room, 'cy'), { ok: false, error: 'already-started' })
  assert.equal(room.players.size, 2)
})

// ---------- auto-advance, Pause and Next ----------

// Ada and Bo in an auto-advancing room, answer entry open on round 1 at OPEN.
function autoRoom(pack = prompts) {
  const room = createRoom({ code: 'ABCDEF', pack, autoAdvance: true })
  addPlayer(room, { id: 'ada', name: 'Ada', icon: '🐐' })
  addPlayer(room, { id: 'bo', name: 'Bo', icon: '🦙' })
  start(room, 0)
  reconcile(room, OPEN)
  return room
}

const lockBoth = (room, round, at) => {
  submit(room, 'ada', round, 'Mars', at)
  submit(room, 'bo', round, 'Venus', at)
}

test('an auto-advancing reveal opens the next round when its countdown ends', () => {
  // Early close: the countdown starts at the last lock-in.
  const room = autoRoom()
  lockBoth(room, 0, 4_000)
  assert.equal(room.phase, 'reveal')
  assert.equal(nextDeadline(room), 4_000 + REVEAL_MS)
  assert.equal(reconcile(room, 4_000 + REVEAL_MS - 1), false)
  assert.equal(reconcile(room, 4_000 + REVEAL_MS), true)
  assert.deepEqual([room.phase, room.round], ['preview', 1])
  assert.equal(room.previewDeadline, 4_000 + REVEAL_MS + PREVIEW_MS, 'timed from the reveal deadline')

  // Buzzer close: the countdown starts at the answer deadline.
  const quiet = autoRoom()
  reconcile(quiet, BUZZER)
  assert.equal(quiet.revealDeadline, BUZZER + REVEAL_MS)
})

test('a late wake-up crosses a reveal and the next preview in one step', () => {
  const room = autoRoom()
  lockBoth(room, 0, 4_000)
  const nextOpen = 4_000 + REVEAL_MS + PREVIEW_MS
  assert.equal(reconcile(room, nextOpen + 1_000), true)
  assert.deepEqual([room.phase, room.round], ['answer', 1])
  assert.equal(room.answerDeadline, nextOpen + ANSWER_MS)
})

test('the last reveal goes to results, and a game with no host commands finishes', () => {
  const room = autoRoom([prompts[2]])
  submit(room, 'ada', 0, 'Superior', 4_000)
  reconcile(room, BUZZER + REVEAL_MS)
  assert.equal(room.phase, 'results', 'Bo never answered, but the buzzer and the countdown still run')
  assert.equal(nextDeadline(room), null)

  const full = autoRoom()
  reconcile(full, 10 * 60_000)
  assert.equal(full.phase, 'results')
  assert.deepEqual([...full.players.values()].map(({ results }) => results.length), [3, 3])
})

test('Next skips a countdown once, and the old deadline does not advance again', () => {
  const room = autoRoom()
  lockBoth(room, 0, 4_000)
  assert.deepEqual(advance(room, 0, 5_000), { ok: true })
  assert.deepEqual([room.phase, room.round, room.revealDeadline], ['preview', 1, null])
  reconcile(room, 4_000 + REVEAL_MS)
  assert.equal(room.round, 1)
  assert.deepEqual(advance(room, 0, 5_001), { ok: false, error: 'stale' })
})

test('Pause holds a reveal, and Resume gives it a full countdown', () => {
  const room = autoRoom()
  lockBoth(room, 0, 4_000)
  assert.deepEqual(pause(room, 6_000), { ok: true })
  assert.equal(nextDeadline(room), null)
  assert.equal(reconcile(room, 60_000), false, 'a paused reveal waits')
  assert.deepEqual(resume(room, 60_000), { ok: true })
  assert.equal(room.revealDeadline, 60_000 + REVEAL_MS)
  // Next still works while paused, and the game holds again at the next reveal.
  pause(room, 61_000)
  advance(room, 0, 61_000)
  assert.equal(room.paused, true)
})

test('Pause mid-round leaves the answer clock alone and holds at that round\'s reveal', () => {
  const room = autoRoom()
  const deadline = room.answerDeadline
  pause(room, 4_000)
  assert.equal(room.answerDeadline, deadline)
  reconcile(room, BUZZER)
  assert.deepEqual([room.phase, room.revealDeadline], ['reveal', null])
  assert.equal(reconcile(room, BUZZER + 5 * REVEAL_MS), false)
  resume(room, BUZZER + 5 * REVEAL_MS)
  reconcile(room, BUZZER + 6 * REVEAL_MS)
  assert.deepEqual([room.phase, room.round], ['preview', 1])
  assert.deepEqual(pause(createRoom({ code: 'X', pack: prompts }), 0), { ok: false, error: 'not-playing' })
})

test('without auto-advance a reveal waits for the host, even after Resume', () => {
  const room = openRoom()
  lockBoth(room, 0, 4_000)
  assert.equal(nextDeadline(room), null)
  resume(room, 5_000)
  assert.equal(reconcile(room, 10 * 60_000), false)
})

test('the lobby can be configured, and the climb uses those settings', () => {
  const room = createRoom({ code: 'ABCDEF', pack: prompts })
  addPlayer(room, { id: 'ada', name: 'Ada', icon: '🐐' })
  addPlayer(room, { id: 'bo', name: 'Bo', icon: '🦙' })
  const rounds = createRoom({ code: 'X', pack: [prompts[2], prompts[0]] }).rounds
  assert.deepEqual(configure(room, { rounds: [], answerMs: 1, revealMs: 1, autoAdvance: true }), { ok: false, error: 'bad-settings' })
  assert.deepEqual(configure(room, { rounds, answerMs: 15_000, revealMs: 5_000, autoAdvance: true }), { ok: true })
  start(room, 0)
  assert.equal(room.rounds[0].text, prompts[2].text)
  assert.equal(room.answerDeadline, PREVIEW_MS + 15_000)
  assert.deepEqual(configure(room, { rounds, answerMs: 1, revealMs: 1, autoAdvance: false }), { ok: false, error: 'already-started' })
})
