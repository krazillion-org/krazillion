// Rules for one multiplayer room, independent of sockets, timers and storage.
// Every function takes the current monotonic time so a test can play a whole
// game without sleeping. The server owns one mutable room object per code.

import { ANSWER_MS, PREVIEW_MS, buildAnswerIndex, depthForPoints, gradeAnswer } from '../src/game.js'

export const MIN_PLAYERS = 2
export const PODIUM_RANKS = 3

export function createRoom({ code, pack, previewMs = PREVIEW_MS, answerMs = ANSWER_MS }) {
  if (pack.length === 0) throw new Error('A room needs at least one prompt.')
  return {
    code,
    rounds: pack.map((prompt) => ({ text: prompt.text, answers: buildAnswerIndex(prompt) })),
    previewMs,
    answerMs,
    phase: 'lobby',
    round: -1,
    previewDeadline: null,
    answerDeadline: null,
    players: new Map(),
  }
}

const fail = (error) => ({ ok: false, error })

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
  for (const player of room.players.values()) {
    player.draft = ''
    player.locked = false
  }
}

function award(player, round, result) {
  player.results[round] = result
  player.points += result.points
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
  room.phase = 'reveal'
}

// Apply any deadlines that have elapsed. Call before every command and on
// each scheduled wake-up. Returns true when the phase changed.
export function reconcile(room, now) {
  const before = room.phase
  if (room.phase === 'preview' && now >= room.previewDeadline) room.phase = 'answer'
  if (room.phase === 'answer' && now >= room.answerDeadline) closeRound(room)
  return room.phase !== before
}

export function nextDeadline(room) {
  if (room.phase === 'preview') return room.previewDeadline
  if (room.phase === 'answer') return room.answerDeadline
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
  if ([...room.players.values()].every((seat) => seat.locked)) room.phase = 'reveal'
  return { ok: true, grade }
}

export function advance(room, round, now) {
  reconcile(room, now)
  if (room.phase !== 'reveal' || round !== room.round) return fail('stale')
  if (room.round + 1 === room.rounds.length) {
    room.phase = 'results'
    room.previewDeadline = room.answerDeadline = null
  } else {
    openPreview(room, room.round + 1, now)
  }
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
