// One Node process serves the built site from dist/ and runs every room over a
// WebSocket at /room. Rooms live in memory; a restart ends them.
//
// Client → server (JSON):
//   fresh connection: { type: 'create' } | { type: 'join', code, name, icon } | { type: 'resume', code, token }
//                     | { type: 'peek', code }   (look up a room without joining it)
//   host:             { type: 'configure', settings } (lobby) | { type: 'start' } | { type: 'advance', round }
//                     | { type: 'pause' } | { type: 'unpause' } | { type: 'close' }   (lobby or results)
//   player:           { type: 'draft', round, text } | { type: 'submit', round, text } | { type: 'leave' }   (lobby)
//   any connection:   { type: 'ping' }   keeps the connection busy; not room activity
// Server → client:
//   { type: 'room', code, open, full, taken }   reply to peek: whether it still admits players, creatures taken
//   { type: 'welcome', role, code, token }  once per bound connection
//   { type: 'left' } | { type: 'closed' }   then the server closes the socket with code 4001
//   { type: 'snapshot', ... }               role-scoped state, see hostView / playerView. Both carry the
//                                           room's settings; the host's lobby also lists the choices.
//   { type: 'feedback', round, attempt?, accepted, reason?, name?, tier?, points?, suggestion? }  sender only
//   { type: 'suggestion', round, attempt, name }   delayed semantic suggestion, sender only
//   { type: 'error', error, command }       sender only
//   { type: 'pong' }                        reply to ping
//
// A public server caps how many rooms exist at once, and closes rooms nobody
// has been connected to for a while or that have had no commands for longer.
// Pages ping every 25 s so hosts that sleep idle servers see traffic, and the
// server pings every connection so ones that died without closing are dropped.

import { randomBytes, randomInt, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { fileURLToPath } from 'node:url'
import sirv from 'sirv'
import { WebSocketServer } from 'ws'
import { creatures } from '../src/creatures.js'
import { ANSWER_MS } from '../src/game.js'
import { loadVectors } from './embeddings.js'
import { createJev, jevThreshold } from './jev.js'
import { createSemanticSuggestions } from './semantic-suggestions.js'
import { startShortlist } from './shortlist-client.js'
import { loadDemoPack, prepareRounds, validateDemoPack } from './demo-pack.js'
import { handleSubmissionRequest, isSubmissionId } from './submission-http.js'
import { startSubmissionRuntime } from './submission-runtime.js'
import { packs } from '../src/packs.js'
import {
  REVEAL_MS, addPlayer, advance, configure, createRoom, depthOf, draft, nextDeadline, pause, reconcile,
  removePlayer, resume, standings, start, submit, takenIcons,
} from './room.js'

const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ' // no I or O, which read like 1 and 0
const MAX_NAME = 24
const MAX_TEXT = 200
const REPLACED = 4000 // close code sent to a connection taken over by resume
const ENDED = 4001 // close code after a player leaves or the host closes the room
const MINUTE = 60_000

// What a host can choose in the lobby. See docs/plans/room-settings.md.
const PACK_NAMES = { fixture: 'Starter', classroom: 'Classroom' }
const ANSWER_CHOICES = [15_000, 25_000, 40_000]
const REVEAL_CHOICES = [5_000, 10_000, 15_000, 20_000]
const DEFAULT_MAX_ROUNDS = 10
const ORDERS = ['shuffled', 'pack']

const now = () => performance.now()
const token = () => randomBytes(18).toString('base64url')

function roundView(room) {
  const view = {
    code: room.code,
    phase: room.phase,
    round: room.round,
    roundCount: room.rounds.length,
    serverNow: now(),
  }
  if (['preview', 'answer', 'reveal'].includes(room.phase)) view.prompt = room.rounds[room.round].text
  if (['preview', 'answer'].includes(room.phase)) {
    view.previewDeadline = room.previewDeadline
    view.answerDeadline = room.answerDeadline
  }
  if (room.phase === 'reveal') view.revealDeadline = room.revealDeadline
  view.paused = room.paused
  return view
}

// What the host chart may show about one round result. Answer text appears
// only after the round closes.
function revealedAnswer(result) {
  if (!result) return null
  if (result.outcome === 'accepted') {
    return { outcome: 'accepted', name: result.name, tier: result.tier, points: result.points }
  }
  if (result.outcome === 'invalid') return { outcome: 'invalid', text: result.input, points: 0 }
  return { outcome: 'blank', points: 0 }
}

function hostView(entry) {
  const { room } = entry
  const closed = room.phase === 'reveal'
  const players = [...room.players.values()].map((player) => {
    const row = {
      id: player.id,
      name: player.name,
      icon: player.icon,
      depth: depthOf(player),
      locked: player.locked,
      connected: Boolean(entry.seats.get(player.id)?.socket),
    }
    if (closed) row.answer = revealedAnswer(player.results[room.round])
    return row
  })
  const view = { ...roundView(room), role: 'host', players, settings: entry.settingsView() }
  if (room.phase === 'lobby') view.choices = entry.choices
  if (room.phase === 'results') view.standings = standings(room)
  return view
}

function playerView(entry, playerId) {
  const { room } = entry
  const player = room.players.get(playerId)
  const you = {
    id: player.id,
    name: player.name,
    icon: player.icon,
    draft: player.draft,
    locked: player.locked,
    points: player.points,
    depth: depthOf(player),
  }
  if (room.round >= 0 && player.results[room.round]) you.result = player.results[room.round]
  if (room.phase === 'results') {
    you.rank = standings(room).find(({ id }) => id === playerId).rank
  }
  return { ...roundView(room), role: 'player', you, settings: entry.settingsView() }
}

// `pack` is the default pack: a built-in one, or any prompt list (offered as
// "Custom"). A demo pack is added beside the built-in packs and becomes the
// default. `answerMs` and `revealMs` set the default timings and are added to
// the choices, so tests can use short ones. `settings` overrides other defaults.
export function createAppServer({
  pack = packs.fixture, demoPack, semantic, previewMs, answerMs = ANSWER_MS, revealMs = REVEAL_MS,
  settings: settingDefaults = {}, distDir, submissions,
  maxRooms = 200, // `create` fails with server-busy beyond this
  emptyRoomMs = 30 * MINUTE, // close a room after this long with no one connected
  idleRoomMs = 120 * MINUTE, // close a room after this long with no commands
  sweepMs = MINUTE, // how often to look for rooms to close
  heartbeatMs = 30_000, // drop a connection that misses a protocol ping for this long
} = {}) {
  // Every pack is prepared once; rooms take a selection of its rounds.
  const catalog = new Map()
  const addPack = (id, name, prompts) => catalog.set(id, { id, name, rounds: prepareRounds(prompts) })
  for (const [id, prompts] of Object.entries(packs)) addPack(id, PACK_NAMES[id] ?? id, prompts)
  let defaultPack = Object.keys(packs).find((id) => packs[id] === pack)
  if (!defaultPack) addPack(defaultPack = 'custom', 'Custom', pack)
  if (demoPack) {
    validateDemoPack(demoPack)
    addPack(defaultPack = demoPack.id, demoPack.name ?? demoPack.id, demoPack.prompts)
  }
  const semantics = demoPack && semantic && createSemanticSuggestions(demoPack, semantic)

  const byNumber = (a, b) => a - b
  const choices = {
    packs: [...catalog.values()].map(({ id, name, rounds }) => ({ id, name, size: rounds.length })),
    orders: ORDERS,
    answerMs: [...new Set([answerMs, ...ANSWER_CHOICES])].sort(byNumber),
    revealMs: [...new Set([revealMs, ...REVEAL_CHOICES])].sort(byNumber),
    ...(submissions ? { community: true } : {}),
  }
  const defaultRounds = (id) => Math.min(catalog.get(id).rounds.length, DEFAULT_MAX_ROUNDS)

  // Merge a host's changes into the current settings, or refuse them all.
  function checkSettings(current, changes, community) {
    if (!changes || typeof changes !== 'object' || Array.isArray(changes)) return { error: 'bad-settings' }
    const next = { ...current, ...changes }
    const selected = next.pack === community?.id ? community : catalog.get(next.pack)
    if (changes.pack !== undefined && changes.pack !== current.pack && changes.rounds === undefined
        && selected) next.rounds = Math.min(selected.rounds.length, DEFAULT_MAX_ROUNDS)
    const ok = Object.keys(next).length === 6
      && selected
      && Number.isInteger(next.rounds) && next.rounds >= 1 && next.rounds <= selected.rounds.length
      && ORDERS.includes(next.order)
      && choices.answerMs.includes(next.answerMs)
      && typeof next.autoAdvance === 'boolean'
      && choices.revealMs.includes(next.revealMs)
    return ok ? { settings: next } : { error: 'bad-settings' }
  }

  const baseline = { pack: defaultPack, rounds: defaultRounds(defaultPack), order: 'shuffled', answerMs, autoAdvance: true, revealMs }
  const defaults = checkSettings(baseline, settingDefaults).settings
  if (!defaults) throw new Error(`Invalid default room settings: ${JSON.stringify(settingDefaults)}`)

  // The chosen pack's first N rounds, or N drawn at random without repeats.
  function selectRounds({ pack: id, rounds: count, order }, shuffle) {
    const pool = [...catalog.get(id).rounds]
    if (order !== 'shuffled' || !shuffle) return pool.slice(0, count)
    for (let i = 0; i < count; i += 1) {
      const j = randomInt(i, pool.length)
      ;[pool[i], pool[j]] = [pool[j], pool[i]]
    }
    return pool.slice(0, count)
  }

  function applySettings(entry, { shuffle }) {
    const { answerMs: answer, revealMs: reveal, autoAdvance } = entry.settings
    const rounds = entry.settings.pack === entry.community?.id ? entry.community.rounds : selectRounds(entry.settings, shuffle)
    return configure(entry.room, { rounds, answerMs: answer, revealMs: reveal, autoAdvance })
  }
  const rooms = new Map()
  const dist = distDir ?? fileURLToPath(new URL('../dist', import.meta.url))
  // Pages must be rechecked on every load, or a browser keeps showing an old
  // build after `npm run build`. Built assets carry a content hash in their
  // names, so they can be cached for good.
  const cacheHeaders = (res, pathname) => res.setHeader('Cache-Control', pathname.startsWith('/assets/')
    ? 'public, max-age=31536000, immutable'
    : 'no-cache')
  const serveStatic = existsSync(dist) ? sirv(dist, { etag: true, setHeaders: cacheHeaders }) : null

  const http = createServer((req, res) => {
    if (handleSubmissionRequest(req, res, submissions)) return
    if (serveStatic) return serveStatic(req, res, () => { res.statusCode = 404; res.end('Not found') })
    res.statusCode = 503
    res.end('Run `npm run build` before `npm start` so there is a site to serve.')
  })
  const wss = new WebSocketServer({ server: http, path: '/room', maxPayload: 4 * 1024 })

  function newCode() {
    let code
    do {
      code = Array.from(randomBytes(6), (byte) => CODE_LETTERS[byte % CODE_LETTERS.length]).join('')
    } while (rooms.has(code))
    return code
  }

  const send = (socket, message) => {
    if (socket && socket.readyState === socket.OPEN) socket.send(JSON.stringify(message))
  }

  function broadcast(entry) {
    send(entry.host.socket, { type: 'snapshot', ...hostView(entry) })
    for (const [playerId, seat] of entry.seats) {
      send(seat.socket, { type: 'snapshot', ...playerView(entry, playerId) })
    }
  }

  // Keep exactly one wake-up per room, aimed at its next deadline.
  function schedule(entry) {
    clearTimeout(entry.timer)
    entry.timer = null
    const deadline = nextDeadline(entry.room)
    if (deadline === null) return
    entry.timer = setTimeout(() => {
      entry.timer = null
      if (reconcile(entry.room, now())) broadcast(entry)
      schedule(entry)
    }, Math.max(0, deadline - now()))
  }

  // Attach a socket to a seat, closing any connection it replaces.
  function bind(seat, socket) {
    if (seat.socket && seat.socket !== socket) seat.socket.close(REPLACED, 'Replaced by a newer connection')
    seat.attempt = null
    seat.socket = socket
  }

  // End a room for everyone: tell each connected seat, then drop the room.
  function closeRoom(entry) {
    entry.closed = true
    clearTimeout(entry.timer)
    rooms.delete(entry.room.code)
    for (const seat of [entry.host, ...entry.seats.values()]) {
      send(seat.socket, { type: 'closed' })
      seat.socket?.close(ENDED, 'Room closed')
    }
  }

  // Anyone connected keeps a room from going empty; commands keep it active.
  const connected = (entry) => Boolean(entry.host.socket) || [...entry.seats.values()].some((seat) => seat.socket)
  function touch(entry) {
    entry.lastActive = entry.lastConnected = now()
  }

  function sweep() {
    const at = now()
    for (const entry of [...rooms.values()]) {
      if (connected(entry)) entry.lastConnected = at
      if (at - entry.lastConnected >= emptyRoomMs || at - entry.lastActive >= idleRoomMs) closeRoom(entry)
    }
  }
  const sweeper = setInterval(sweep, sweepMs)
  sweeper.unref()

  function welcome(socket, entry, role, seat) {
    touch(entry)
    send(socket, { type: 'welcome', role, code: entry.room.code, token: seat.token })
    broadcast(entry)
  }

  function bindFresh(socket, message, session) {
    if (message.type === 'create') {
      if (rooms.size >= maxRooms) sweep()
      if (rooms.size >= maxRooms) return { error: 'server-busy' }
      const code = newCode()
      const settings = { ...defaults }
      const entry = {
        room: createRoom({
          code, rounds: selectRounds(settings, false), previewMs,
          answerMs: settings.answerMs, revealMs: settings.revealMs, autoAdvance: settings.autoAdvance,
        }),
        host: { token: token(), socket: null },
        seats: new Map(),
        timer: null,
        settings,
        choices,
        settingsView: () => ({
          ...entry.settings,
          ...(entry.settings.pack === entry.community?.id
            ? { packName: entry.community.name, communityId: entry.community.submissionId }
            : { packName: catalog.get(entry.settings.pack).name }),
        }),
      }
      rooms.set(code, entry)
      bind(entry.host, socket)
      Object.assign(session, { entry, role: 'host' })
      return welcome(socket, entry, 'host', entry.host)
    }

    if (!['join', 'resume', 'peek'].includes(message.type)) return { error: 'not-joined' }
    const code = String(message.code ?? '').trim().toUpperCase()
    const entry = rooms.get(code)
    if (!entry) return { error: 'no-such-room' }

    // The join screen uses this to grey out creatures that are already taken.
    if (message.type === 'peek') {
      const taken = takenIcons(entry.room)
      send(socket, { type: 'room', code, open: entry.room.phase === 'lobby', full: taken.length >= creatures.length, taken })
      return null
    }

    if (message.type === 'join') {
      const name = String(message.name ?? '').trim()
      if (name.length > MAX_NAME) return { error: 'name-too-long' }
      if (entry.room.phase === 'lobby' && takenIcons(entry.room).length >= creatures.length) return { error: 'room-full' }
      if (!creatures.includes(message.icon)) return { error: 'icon-required' }
      const playerId = randomUUID()
      const added = addPlayer(entry.room, { id: playerId, name, icon: message.icon })
      if (!added.ok) return added
      const seat = { token: token(), socket: null }
      entry.seats.set(playerId, seat)
      bind(seat, socket)
      Object.assign(session, { entry, role: 'player', playerId })
      return welcome(socket, entry, 'player', seat)
    }

    if (typeof message.token !== 'string') return { error: 'bad-token' }
    if (message.token === entry.host.token) {
      bind(entry.host, socket)
      Object.assign(session, { entry, role: 'host' })
      return welcome(socket, entry, 'host', entry.host)
    }
    for (const [playerId, seat] of entry.seats) {
      if (seat.token !== message.token) continue
      bind(seat, socket)
      Object.assign(session, { entry, role: 'player', playerId })
      return welcome(socket, entry, 'player', seat)
    }
    return { error: 'bad-token' }
  }

  function command(socket, message, session) {
    const { entry, role, playerId } = session
    const { room } = entry
    const phaseBefore = room.phase
    const at = now()

    if ((role === 'host' ? entry.host : entry.seats.get(playerId))?.socket !== socket) return { error: 'stale' }
    touch(entry)
    if (['create', 'join', 'resume', 'peek'].includes(message.type)) return { error: 'already-joined' }
    const hostOnly = ['configure', 'start', 'advance', 'pause', 'unpause', 'close'].includes(message.type)
    const playerOnly = ['draft', 'submit', 'leave'].includes(message.type)
    if (!hostOnly && !playerOnly) return { error: 'unknown-command' }
    if ((hostOnly && role !== 'host') || (playerOnly && role !== 'player')) return { error: 'forbidden' }

    if (message.type === 'leave') {
      reconcile(room, at)
      const left = removePlayer(room, playerId)
      if (!left.ok) return left
      entry.seats.delete(playerId)
      delete session.entry // this socket no longer holds a seat
      send(socket, { type: 'left' })
      socket.close(ENDED, 'Left the room')
      broadcast(entry)
      return null
    }
    if (message.type === 'configure') {
      if (room.phase !== 'lobby') return { error: 'already-started' }
      const checked = checkSettings(entry.settings, message.settings, entry.community)
      if (checked.error) return checked
      if (message.settings.pack !== undefined) entry.pendingCommunity = null
      entry.settings = checked.settings
      applySettings(entry, { shuffle: false })
      broadcast(entry)
      return null
    }
    if (message.type === 'close') {
      reconcile(room, at)
      if (!['lobby', 'results'].includes(room.phase)) return { error: 'already-started' }
      closeRoom(entry)
      return null
    }

    const text = String(message.text ?? '').slice(0, MAX_TEXT)
    let outcome
    if (message.type === 'start') {
      if (entry.pendingCommunity) return { error: 'community-pending' }
      // Shuffled packs draw a fresh selection at the moment the dive starts.
      if (room.phase === 'lobby') applySettings(entry, { shuffle: true })
      outcome = start(room, at)
    }
    if (message.type === 'advance') outcome = advance(room, message.round, at)
    if (message.type === 'pause') outcome = pause(room, at)
    if (message.type === 'unpause') outcome = resume(room, at)
    if (message.type === 'draft') outcome = draft(room, playerId, message.round, text, at)
    if (message.type === 'submit') outcome = submit(room, playerId, message.round, text, at)

    const seat = entry.seats.get(playerId)
    if (outcome.ok && (message.type === 'draft' || message.type === 'submit')) seat.attempt = null
    if (outcome.grade) {
      const { accepted, reason, name, tier, points } = outcome.grade
      const attempt = Number.isSafeInteger(message.attempt) ? message.attempt : undefined
      const suggestion = reason === 'unknown' ? room.rounds[room.round].suggestSpelling(text)?.name : undefined
      send(socket, { type: 'feedback', round: message.round, attempt, accepted, reason, name, tier, points, suggestion })
      if (semantics && entry.settings.pack === demoPack.id && reason === 'unknown' && !suggestion && attempt !== undefined) {
        const current = { round: message.round, attempt }
        seat.attempt = current
        void semantics.suggest(room.rounds[room.round].id, text).then((name) => {
          if (!name || seat.attempt !== current || seat.socket !== socket || room.phase !== 'answer'
              || room.round !== current.round || now() >= room.answerDeadline || room.players.get(playerId)?.locked) return
          send(socket, { type: 'suggestion', ...current, name })
        })
      }
    }
    // Keystrokes and rejected guesses stay private. They broadcast only if the
    // command tripped an elapsed deadline first.
    const quiet = message.type === 'draft' || (message.type === 'submit' && !outcome.grade?.accepted)
    if (room.phase !== phaseBefore || (outcome.ok && !quiet)) broadcast(entry)
    schedule(entry)
    return outcome.ok ? null : outcome
  }

  async function selectCommunity(socket, session, id) {
    const { entry, role } = session
    const fail = (error) => send(socket, { type: 'error', error, command: 'select-community' })
    if (!entry || role !== 'host' || entry.host.socket !== socket || entry.room.phase !== 'lobby') return fail('bad-settings')
    if (!submissions || !isSubmissionId(id)) return fail('community-unavailable')
    const request = {}
    entry.pendingCommunity = request
    const current = () => entry.pendingCommunity === request && entry.host.socket === socket
      && !entry.closed && entry.room.phase === 'lobby'
    try {
      const pack = await submissions.readyPack(id)
      if (!current()) return
      if (!pack) return fail('community-unavailable')
      validateDemoPack(pack)
      if (pack.id !== `community-${id}` || pack.prompts.length !== 1) return fail('community-unavailable')
      const [round] = prepareRounds(pack.prompts)
      entry.community = { id: pack.id, submissionId: id, name: round.text, rounds: [round] }
      entry.settings = { ...entry.settings, pack: pack.id, rounds: 1 }
      applySettings(entry, { shuffle: false })
      touch(entry)
      broadcast(entry)
    } catch {
      if (current()) fail('community-unavailable')
    } finally {
      if (entry.pendingCommunity === request) entry.pendingCommunity = null
    }
  }

  // A connection that hasn't answered the previous protocol ping is gone.
  const heartbeat = setInterval(() => {
    for (const client of wss.clients) {
      if (client.isAlive === false) {
        client.terminate()
        continue
      }
      client.isAlive = false
      client.ping()
    }
  }, heartbeatMs)
  heartbeat.unref()

  wss.on('connection', (socket) => {
    const session = {}
    socket.isAlive = true
    socket.on('pong', () => { socket.isAlive = true })
    socket.on('message', (data) => {
      let message
      try {
        message = JSON.parse(data)
      } catch {
        return send(socket, { type: 'error', error: 'bad-message' })
      }
      if (!message || typeof message.type !== 'string') {
        return send(socket, { type: 'error', error: 'bad-message' })
      }
      // Answered before a room sees it, so pings never count as room activity.
      if (message.type === 'ping') return send(socket, { type: 'pong' })
      if (message.type === 'select-community') return void selectCommunity(socket, session, message.id)
      const failure = session.entry ? command(socket, message, session) : bindFresh(socket, message, session)
      if (failure?.error) send(socket, { type: 'error', error: failure.error, command: message.type })
    })
    socket.on('close', () => {
      const { entry, role, playerId } = session
      if (!entry || entry.closed) return
      const seat = role === 'host' ? entry.host : entry.seats.get(playerId)
      if (seat.socket !== socket) return // already replaced by a resume
      seat.attempt = null
      seat.socket = null
      entry.lastConnected = now()
      if (role === 'player') send(entry.host.socket, { type: 'snapshot', ...hostView(entry) })
    })
  })

  return {
    http,
    rooms,
    suggestionStats: semantics?.stats,
    listen(port = 0, host) {
      return new Promise((resolve) => http.listen(port, host, () => resolve(http.address().port)))
    },
    close() {
      clearInterval(sweeper)
      clearInterval(heartbeat)
      for (const entry of rooms.values()) clearTimeout(entry.timer)
      for (const client of wss.clients) client.terminate()
      wss.close()
      return new Promise((resolve) => http.close(() => resolve()))
    },
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // `node server/index.js --pack classroom` picks a pack; the default is the
  // three-round fixture. PORT=0 picks a free port.
  const flag = process.argv.indexOf('--pack')
  const packName = flag === -1 ? 'fixture' : process.argv[flag + 1]
  const demoFlag = process.argv.indexOf('--demo-pack')
  if (demoFlag !== -1 && (!process.argv[demoFlag + 1] || flag !== -1)) {
    throw new Error('Use --demo-pack <file> by itself.')
  }
  const demoPack = demoFlag === -1 ? undefined : loadDemoPack(process.argv[demoFlag + 1])
  if (!demoPack && !Object.hasOwn(packs, packName)) {
    console.error(`Unknown pack "${packName}". Choose one of: ${Object.keys(packs).join(', ')}.`)
    process.exit(1)
  }
  let semantic
  let shortlist
  if (process.argv.includes('--jev')) {
    if (!demoPack || !process.env.TYPESAFE_API_KEY) {
      console.warn('Jev requires --demo-pack and TYPESAFE_API_KEY. Using local spelling.')
    } else {
      try {
        const threshold = jevThreshold(process.env.KRAZILLION_JEV_THRESHOLD)
        shortlist = startShortlist(demoPack, loadVectors(process.argv[demoFlag + 1], demoPack))
        shortlist.ready.catch((error) => console.warn(`Shortlist worker unavailable: ${error.message}. Using local spelling.`))
        semantic = { retrieve: shortlist.retrieve, threshold, choose: createJev({ apiKey: process.env.TYPESAFE_API_KEY }) }
      } catch (error) {
        console.warn(`Cannot load suggestions: ${error.message}. Run npm run prepare:suggestions for this pack. Using local spelling.`)
      }
    }
  }
  let submissionRuntime
  try {
    submissionRuntime = await startSubmissionRuntime(process.env)
  } catch {
    console.warn('Prompt submissions are unavailable. Check the submission model and database settings.')
  }
  const app = createAppServer({ pack: packs[packName], demoPack, semantic, submissions: submissionRuntime?.store })
  const port = await app.listen(Number(process.env.PORT ?? 3000))
  console.log(`Krazillion is running at http://localhost:${port} with the ${demoPack?.id ?? packName} pack (${(demoPack?.prompts ?? packs[packName]).length} prompts)`)
  // Phones join through the host page's link, so open it with an address they can reach.
  const lan = Object.values(networkInterfaces()).flat()
    .filter((address) => address?.family === 'IPv4' && !address.internal)
  for (const { address } of lan) console.log(`Host for phones at http://${address}:${port}/room.html?host`)
}
