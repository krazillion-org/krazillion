// Rules for one multiplayer room, independent of sockets, timers and storage.
// Every function takes the current monotonic time so a test can play a whole
// game without sleeping. The server owns one mutable room object per code.

import { ANSWER_MS, PREVIEW_MS, depthForPoints, gradeAnswer } from '../src/game.js'

import { prepareRounds } from './demo-pack.js'

export const MIN_PLAYERS = 2
export const PODIUM_RANKS = 3
export const REVEAL_MS = 10_000

// With autoAdvance, each reveal sets a deadline and the next round opens on
// its own. Without it, a reveal waits for the host, as it always did.
export function createRoom({
  code, pack, rounds = prepareRounds(pack), previewMs = PREVIEW_MS, answerMs = ANSWER_MS,
  revealMs = REVEAL_MS, autoAdvance = false,
}) {
  return {
    code,
    rounds,
    previewMs,
    answerMs,
    revealMs,
    autoAdvance,
    phase: 'lobby',
    round: -1,
    previewDeadline: null,
    answerDeadline: null,
    revealDeadline: null,
    paused: false, // holds the game at reveals until the host resumes
    players: new Map(),
  }
}

const fail = (error) => ({ ok: false, error })

// The host's lobby choices. Rounds are a prepared, already selected list.
export function configure(room, { rounds, answerMs, revealMs, autoAdvance }) {
  if (room.phase !== 'lobby') return fail('already-started')
  if (rounds.length === 0) return fail('bad-settings')
  Object.assign(room, { rounds, answerMs, revealMs, autoAdvance })
  return { ok: true }
}

export function addPlayer(room, { id, name, icon }) {
  if (room.phase !== 'lobby') return fail('closed')
  if (room.players.has(id)) return fail('duplicate-seat')
  const displayName = String(name ?? '').normalize('NFKC').trim().replace(/\s+/gu, ' ')
  if (!displayName) return fail('name-required')
  if (!icon) return fail('icon-required')
  if (takenIcons(room).includes(icon)) return fail('icon-taken')
  room.players.set(id, {
    id, name: displayName, icon, draft: '', locked: false, results: [], points: 0,
  })
  return { ok: true }
}

export function takenIcons(room) {
  return [...room.players.values()].map(({ icon }) => icon)
}

// Players can leave only before the dive starts; after that the roster is fixed.
export function removePlayer(room, id) {
  if (room.phase !== 'lobby') return fail('already-started')
  if (!room.players.delete(id)) return fail('unknown-seat')
  return { ok: true }
}

function openPreview(room, round, now) {
  room.phase = 'preview'
  room.round = round
  room.previewDeadline = now + room.previewMs
  room.answerDeadline = room.previewDeadline + room.answerMs
  room.revealDeadline = null
  for (const player of room.players.values()) {
    player.draft = ''
    player.locked = false
  }
}

function award(player, round, result) {
  player.results[round] = result
  player.points += result.points
}

// `at` is when the round closed: the buzzer, or the last lock-in.
function openReveal(room, at) {
  room.phase = 'reveal'
  room.revealDeadline = room.autoAdvance && !room.paused ? at + room.revealMs : null
}

// After a reveal: the next round's preview, or the final results.
function nextRound(room, now) {
  if (room.round + 1 === room.rounds.length) {
    room.phase = 'results'
    room.previewDeadline = room.answerDeadline = room.revealDeadline = null
  } else {
    openPreview(room, room.round + 1, now)
  }
}

function closeRound(room) {
  for (const player of room.players.values()) {
    if (player.locked) continue
    // The buzzer grades the last draft the server received.
    const grade = gradeAnswer(room.rounds[room.round].answers, player.draft)
    if (grade.accepted) {
      const { name, tier, points } = grade
      award(player, room.round, { outcome: 'accepted', via: 'buzzer', input: player.draft, name, tier, points })
    } else {
      award(player, room.round, { outcome: grade.reason === 'blank' ? 'blank' : 'invalid', via: 'buzzer', input: player.draft, points: 0 })
    }
    player.locked = true
  }
  openReveal(room, room.answerDeadline)
}

// Apply any deadlines that have elapsed. Call before every command and on
// each scheduled wake-up. A late wake-up can cross several deadlines, and each
// step is timed from the deadline it replaces, not from the late wake-up.
// Returns true when the phase or round changed.
export function reconcile(room, now) {
  const before = `${room.phase}:${room.round}`
  for (;;) {
    if (room.phase === 'preview' && now >= room.previewDeadline) room.phase = 'answer'
    else if (room.phase === 'answer' && now >= room.answerDeadline) closeRound(room)
    else if (room.phase === 'reveal' && room.revealDeadline !== null && now >= room.revealDeadline) {
      nextRound(room, room.revealDeadline)
    } else break
  }
  return `${room.phase}:${room.round}` !== before
}

export function nextDeadline(room) {
  if (room.phase === 'preview') return room.previewDeadline
  if (room.phase === 'answer') return room.answerDeadline
  if (room.phase === 'reveal') return room.revealDeadline
  return null
}

export function start(room, now) {
  reconcile(room, now)
  if (room.phase !== 'lobby') return fail('already-started')
  if (room.players.size < MIN_PLAYERS) return fail('not-enough-players')
  openPreview(room, 0, now)
  return { ok: true }
}

function openSeat(room, playerId, round, now) {
  reconcile(room, now)
  const player = room.players.get(playerId)
  if (!player) return { error: 'unknown-seat' }
  if (room.phase !== 'answer' || round !== room.round) return { error: 'stale' }
  if (player.locked) return { error: 'locked' }
  return { player }
}

export function draft(room, playerId, round, text, now) {
  const { player, error } = openSeat(room, playerId, round, now)
  if (error) return fail(error)
  player.draft = String(text)
  return { ok: true }
}

// A manual submit also replaces the draft. Rejected input leaves the seat open
// for unlimited retries; the first accepted answer scores once and locks it.
export function submit(room, playerId, round, text, now) {
  const { player, error } = openSeat(room, playerId, round, now)
  if (error) return fail(error)
  player.draft = String(text)
  const grade = gradeAnswer(room.rounds[room.round].answers, player.draft)
  if (!grade.accepted) return { ok: true, grade }

  const { name, tier, points } = grade
  award(player, room.round, { outcome: 'accepted', via: 'submit', input: player.draft, name, tier, points })
  player.locked = true
  if ([...room.players.values()].every((seat) => seat.locked)) openReveal(room, now)
  return { ok: true, grade }
}

// Next: the host skips the rest of a reveal, whether or not it auto-advances.
export function advance(room, round, now) {
  reconcile(room, now)
  if (room.phase !== 'reveal' || round !== room.round) return fail('stale')
  nextRound(room, now)
  return { ok: true }
}

// Pause holds the game at reveals; it never changes the answer clock. Pressed
// mid-round, the game holds at that round's reveal.
export function pause(room, now) {
  reconcile(room, now)
  if (!['preview', 'answer', 'reveal'].includes(room.phase)) return fail('not-playing')
  room.paused = true
  room.revealDeadline = null
  return { ok: true }
}

// Resume gives a held reveal its full length again.
export function resume(room, now) {
  reconcile(room, now)
  if (!['preview', 'answer', 'reveal'].includes(room.phase)) return fail('not-playing')
  room.paused = false
  if (room.phase === 'reveal') openReveal(room, now)
  return { ok: true }
}

export function depthOf(player) {
  return depthForPoints(player.points)
}

// Rank equals one plus the number of entries strictly deeper. Equal depths
// share a place, and everyone ranked within the podium places is on it.
export function rank(entries) {
  return [...entries]
    .sort((a, b) => b.depth - a.depth)
    .map((entry, _, sorted) => {
      const place = 1 + sorted.filter((other) => other.depth > entry.depth).length
      return { ...entry, rank: place, podium: place <= PODIUM_RANKS }
    })
}

export function standings(room) {
  return rank([...room.players.values()].map((player) => ({
    id: player.id, name: player.name, icon: player.icon, points: player.points, depth: depthOf(player),
  })))
}
