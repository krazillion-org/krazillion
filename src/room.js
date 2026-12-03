// Host and player screens for a multiplayer room. The server owns all game
// state; this page renders the latest role-scoped snapshot, animates the
// clock locally, and sends commands. See server/index.js for the protocol.

import { bandFor } from './altitude.js'
import { creatures } from './creatures.js'
import { depthForPoints } from './game.js'
import { rankPlayers } from './mountain-layout.js'
import { tiers } from './prompts.js'
import { submissionLabels } from './submission-metadata.js'

const params = new URLSearchParams(location.search)
const mode = params.has('host') ? 'host' : 'join'
const urlCode = (params.get('join') ?? '').trim().toUpperCase()
let suggestedPrompt = params.get('prompt')
// The host shows the 3D race unless the URL asks for the 2D chart, WebGL
// can't start, or the scene fails (see the stage section below).
const wants3d = params.get('chart') !== '2d'
const SEAT_KEY = 'krazillion-seat'
const REPLACED = 4000
const ENDED = 4001 // the player left or the host closed the room; don't reconnect
const PEEK_EVERY = 3_000 // refresh taken creatures while the join form is open
const PING_EVERY = 25_000 // keeps hosts that sleep quiet servers awake while anyone is connected
const PONG_WITHIN = 10_000 // a connection that doesn't answer a ping by then is treated as lost
const DENSE_AFTER = 12 // more climbers than this switch the host chart to narrow lanes
const TICK_METRES = 100 // one step of the phone's altitude ruler and scene camera

const byId = (id) => document.getElementById(id)
const roomEl = byId('room')
const screens = {
  connecting: byId('screen-connecting'),
  error: byId('screen-error'),
  join: byId('screen-join'),
  lobby: byId('screen-lobby'),
  round: byId('screen-round'),
  results: byId('screen-results'),
}
const answerForm = byId('answer-form')
const answerInput = byId('answer')
const answerSubmit = byId('answer-submit')
const suggestionButton = byId('answer-suggestion')
const answerFeedback = byId('answer-feedback')
const joinForm = byId('join-form')
const joinFeedback = byId('join-feedback')
const connection = byId('connection')
const communityPicker = byId('community-prompts')
const communityChoice = byId('community-choice')
const communityUse = byId('community-use')
const communityFeedback = byId('community-feedback')

let socket = null
let seat = loadSeat()
let view = null
let clockOffset = 0 // server clock minus local performance.now()
let retries = 0
let reconnecting = false
let pendingJoin = null
let pendingCommunity = null
let communityLoad
let lastSubmitted = ''
let attempt = 0
let shownScreen = null
let shownRound = null // `${phase}:${round}` last rendered, for focus and draft restore
let frame = null
let ended = false
let taken = new Set()
const chartRows = new Map()
const stage = byId('stage')
let stageState = 'off' // off → loading → ready, or failed (the 2D chart for good)
let hostScene = null

function loadSeat() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(SEAT_KEY))
    if (!stored?.token || !stored?.code) return null
    if (mode === 'host' && stored.role !== 'host') return null
    if (mode === 'join' && (stored.role !== 'player' || (urlCode && urlCode !== stored.code))) return null
    return stored
  } catch {
    return null
  }
}

function saveSeat(next) {
  seat = next
  try {
    if (next) sessionStorage.setItem(SEAT_KEY, JSON.stringify(next))
    else sessionStorage.removeItem(SEAT_KEY)
  } catch {
    // Without storage a reload starts a fresh seat; the game still works.
  }
}

// ---------- connection ----------

function send(message) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message))
}

function connect() {
  const protocol = location.protocol === 'https:' ? 'wss' : 'ws'
  const ws = new WebSocket(`${protocol}://${location.host}/room`)
  socket = ws

  // A phone that changes network can keep a socket that never closes. Give up
  // on one that stops answering pings, and reconnect without waiting for it.
  let pongTimer = null
  const pinger = setInterval(() => {
    if (ws.readyState !== WebSocket.OPEN) return
    ws.send(JSON.stringify({ type: 'ping' }))
    pongTimer ??= setTimeout(() => {
      if (ws !== socket || ended) return
      socket = null
      ws.close()
      reconnect()
    }, PONG_WITHIN)
  }, PING_EVERY)

  ws.addEventListener('open', () => {
    retries = 0
    if (seat) send({ type: 'resume', code: seat.code, token: seat.token })
    else if (mode === 'host') send({ type: 'create' })
    else if (pendingJoin) send({ type: 'join', ...pendingJoin })
    else {
      showScreen('join')
      peek()
    }
  })
  ws.addEventListener('message', (event) => {
    if (ws !== socket) return
    const message = JSON.parse(event.data)
    if (message.type !== 'pong') return receive(message)
    clearTimeout(pongTimer)
    pongTimer = null
  })
  ws.addEventListener('close', (event) => {
    clearInterval(pinger)
    clearTimeout(pongTimer)
    if (ws !== socket) return // already given up on
    clearSuggestion()
    if (ended || event.code === ENDED) return
    if (event.code === REPLACED) {
      showError('This seat was opened in another tab. Keep playing there.')
      return
    }
    reconnect()
  })
}

function reconnect() {
  clearSuggestion()
  pendingCommunity = null
  reconnecting = true
  setConnection('Connection lost. Reconnecting…')
  const delay = Math.min(500 * 2 ** retries, 5_000)
  retries += 1
  setTimeout(connect, delay)
}

function setConnection(text) {
  connection.textContent = text
  connection.hidden = !text
  answerSubmit.disabled = Boolean(text)
}

function receive(message) {
  if (message.type === 'welcome') {
    saveSeat({ code: message.code, token: message.token, role: message.role })
    pendingJoin = null
    setConnection('')
  } else if (message.type === 'snapshot') {
    clockOffset = message.serverNow - performance.now()
    view = message
    render()
    if (reconnecting) syncDraftAfterReconnect()
    reconnecting = false
  } else if (message.type === 'feedback') {
    if (activeAttempt(message)) {
      showAnswerFeedback(message)
      showSuggestion(message.suggestion)
    }
  } else if (message.type === 'suggestion') {
    if (activeAttempt(message)) showSuggestion(message.name)
  } else if (message.type === 'error') {
    handleError(message)
  } else if (message.type === 'room') {
    showRoomInfo(message)
  } else if (message.type === 'left') {
    leaveForBaseCamp()
  } else if (message.type === 'closed') {
    if (view?.role === 'host' || mode === 'host') leaveForBaseCamp()
    else {
      ended = true
      saveSeat(null)
      // After the game, keep showing the player's final rank.
      if (view?.phase !== 'results') showError('The host closed this room.')
    }
  }
}

// Forget this tab's seat and go back to the menu.
function leaveForBaseCamp() {
  ended = true
  disposeStage()
  saveSeat(null)
  location.assign('/')
}

// Ask which creatures are taken in the room the join form names.
function peek() {
  const code = byId('join-code').value.trim().toUpperCase()
  if (!screens.join.hidden && code.length === 6) send({ type: 'peek', code })
}

function showRoomInfo({ code, open, full, taken: icons }) {
  if (code !== byId('join-code').value.trim().toUpperCase()) return
  taken = new Set(icons)
  markTakenCreatures()
  if (!open) joinFeedback.textContent = joinErrors.closed
  else if (full) joinFeedback.textContent = joinErrors['room-full']
  else if (joinFeedback.dataset.fromPeek) joinFeedback.textContent = ''
  joinFeedback.dataset.fromPeek = !open || full ? 'yes' : ''
}

const joinErrors = {
  'no-such-room': 'No room has that code. Check it with the host.',
  closed: 'That climb has already started.',
  'name-required': 'Enter a name.',
  'name-too-long': 'Use a name of 24 characters or fewer.',
  'icon-required': 'Pick a creature.',
  'icon-taken': 'Someone just took that creature. Pick another.',
  'room-full': 'This room is full.',
}

function handleError({ error, command }) {
  if (command === 'create' && error === 'server-busy') {
    ended = true // the server keeps this socket open; don't create again on a drop
    showError('Too many rooms are open right now. Try again in a few minutes.', '/room.html?host', 'Try again')
  } else if (command === 'resume') {
    saveSeat(null)
    if (mode === 'host') {
      showError('That room has ended. The server may have restarted.', '/room.html?host', 'Host a new room')
    } else {
      showScreen('join')
      joinFeedback.textContent = 'That room has ended. Join another one.'
    }
  } else if (command === 'peek') {
    if (error === 'no-such-room') {
      taken = new Set()
      markTakenCreatures()
      joinFeedback.textContent = joinErrors['no-such-room']
      joinFeedback.dataset.fromPeek = 'yes'
    }
  } else if (command === 'select-community' || (command === 'start' && error === 'community-pending')) {
    pendingCommunity = null
    communityFeedback.textContent = error === 'community-pending' ? 'Wait for the prompt to load, then start.'
      : 'That prompt could not be selected. Try again.'
    if (view?.phase === 'lobby') renderLobby()
  } else if (command === 'configure' && view?.phase === 'lobby') {
    renderSettingsForm() // put back the room's real settings
  } else if (command === 'join') {
    pendingJoin = null
    if (error === 'icon-taken') peek()
    joinFeedback.textContent = joinErrors[error] ?? 'Could not join that room.'
  }
  // Stale or repeated round commands are expected around deadlines; the next
  // snapshot shows the true state.
}

// A socket drop leaves the input mounted. Resend whatever was typed meanwhile.
function syncDraftAfterReconnect() {
  if (view?.role === 'player' && view.phase === 'answer' && !view.you.locked) {
    send({ type: 'draft', round: view.round, text: answerInput.value })
  }
}

// ---------- rendering ----------

function showScreen(name) {
  for (const [key, element] of Object.entries(screens)) element.hidden = key !== name
  if (name === 'join' && shownScreen !== 'join') byId(urlCode ? 'join-name' : 'join-code').focus()
  shownScreen = name
}

function showError(text, href = '/', label = 'Back to base camp') {
  cancelClock()
  disposeStage()
  showScreen('error')
  byId('error-text').textContent = text
  const link = screens.error.querySelector('a')
  link.href = href
  link.textContent = label
  byId('error-text').focus()
}

function render() {
  roomEl.dataset.role = view.role
  roomEl.dataset.phase = view.phase
  roomEl.dataset.round = view.round
  if (view.role === 'player') renderScene()
  const screen = view.phase === 'lobby' ? 'lobby' : view.phase === 'results' ? 'results' : 'round'
  showScreen(screen)
  if (view.role === 'host') prepareStage(screen)
  if (screen === 'lobby') renderLobby()
  if (screen === 'round') renderRound()
  if (screen === 'results') renderResults()
  if (view.role === 'host' && screen !== 'lobby') updateStage()

  const key = `${view.phase}:${view.round}`
  if (key !== shownRound) {
    shownRound = key
    moveFocus()
  }
  if (clockRunning()) startClock()
  else cancelClock()
}

// The clock counts down the preview and answer phases, and a reveal that
// advances on its own.
const clockRunning = () => ['preview', 'answer'].includes(view.phase) || Boolean(view.revealDeadline)

const seconds = (ms) => `${Math.round(ms / 1_000)} s`

function settingsSummary({ packName, communityId, rounds, order, answerMs, autoAdvance, revealMs }) {
  return [
    communityId ? packName : `${packName} pack`,
    `${rounds} ${rounds === 1 ? 'round' : 'rounds'}${order === 'shuffled' && rounds > 1 ? ', shuffled' : ''}`,
    `${seconds(answerMs)} to answer`,
    autoAdvance ? `next prompt after ${seconds(revealMs)}` : 'host moves on',
  ].join(' · ')
}

function moveFocus() {
  if (view.phase === 'answer' && view.role === 'player' && !view.you.locked) answerInput.focus()
  else if (view.phase === 'preview') byId('prompt').focus()
  else if (view.phase === 'results') byId('results-heading').focus()
  else if (view.phase === 'reveal' && view.role === 'host') byId('advance').focus()
}

// The climbing scene behind a player's phone. As in the old solo game, the
// climb happens at the reveal: while answering, a locked-in answer's metres are
// held back from the scene, though the altitude readout already shows them.
let sceneAltitude = null
let hikeTimer = null
const HIKE_MS = 1_300 // as long as the scene's climb transition, plus a beat

function renderScene() {
  const { you } = view
  const held = view.phase === 'answer' && you.result ? depthForPoints(you.result.points) : 0
  const altitude = Math.max(0, you.depth - held)
  roomEl.style.setProperty('--depth-intervals', altitude / TICK_METRES)
  roomEl.dataset.zone = bandFor(altitude).id
  // The climber walks while the scene scrolls up, then stands still.
  if (sceneAltitude !== null && altitude > sceneAltitude) {
    roomEl.classList.add('hiking')
    clearTimeout(hikeTimer)
    hikeTimer = setTimeout(() => roomEl.classList.remove('hiking'), HIKE_MS)
  }
  sceneAltitude = altitude
  // Keep the ruler at least 2 km above the climber.
  const ticks = byId('depth-ticks')
  for (let metres = ticks.children.length * TICK_METRES; metres <= altitude + 2_000; metres += TICK_METRES) {
    const tick = document.createElement('span')
    tick.className = 'depth-tick'
    tick.textContent = `${metres.toLocaleString('en-US')}m`
    ticks.append(tick)
  }
}

function renderLobby() {
  if (view.role === 'host') {
    const link = `${location.origin}/room.html?join=${view.code}`
    byId('room-code').textContent = view.code
    byId('join-url').textContent = `${location.host}/room.html`
    byId('join-link').textContent = link
    byId('join-link').href = link
    byId('local-warning').hidden = !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
    const count = view.players.length
    byId('roster-count').textContent = `(${count})`
    byId('roster-empty').hidden = count > 0
    byId('roster').replaceChildren(...view.players.map((player) => {
      const item = document.createElement('li')
      const icon = document.createElement('span')
      icon.className = 'creature'
      icon.setAttribute('aria-hidden', 'true')
      icon.textContent = player.icon
      const name = document.createElement('span')
      name.textContent = player.name
      item.append(icon, ' ', name)
      item.classList.toggle('offline', !player.connected)
      return item
    }))
    const start = byId('start')
    if (pendingCommunity && view.settings.communityId === pendingCommunity) {
      pendingCommunity = null
      communityFeedback.textContent = 'Prompt selected.'
    }
    start.disabled = count < 2 || Boolean(pendingCommunity)
    start.textContent = count < 2 ? `Waiting for climbers (${count}/2)` : `Start the climb (${count})`
    renderSettingsForm()
    communityPicker.hidden = !view.choices.community
    if (view.choices.community && suggestedPrompt && !communityPicker.open) communityPicker.open = true
    communityUse.disabled = Boolean(pendingCommunity) || !communityChoice.value
  } else {
    byId('player-room-code').textContent = view.code
    byId('you-icon').textContent = view.you.icon
    byId('you-name').textContent = view.you.name
    byId('settings-summary').textContent = settingsSummary(view.settings)
  }
}

function fillSelect(select, options, value) {
  const wanted = options.map(([key, label]) => `${key}=${label}`).join('|')
  if (select.dataset.options !== wanted) {
    select.replaceChildren(...options.map(([key, label]) => new Option(label, key)))
    select.dataset.options = wanted
  }
  select.value = String(value)
}

// A row of radio buttons drawn as pixel buttons; one name per group.
function fillSegments(group, name, options, value, disabled = false) {
  const wanted = options.map(([key, label]) => `${key}=${label}`).join('|')
  if (group.dataset.options !== wanted) {
    group.replaceChildren(...options.map(([key, label]) => {
      const item = document.createElement('label')
      const input = document.createElement('input')
      input.type = 'radio'
      input.name = name
      input.value = String(key)
      const face = document.createElement('span')
      face.textContent = label
      item.append(input, face)
      return item
    }))
    group.dataset.options = wanted
  }
  for (const input of group.querySelectorAll('input')) {
    input.checked = input.value === String(value)
    input.disabled = disabled
  }
  group.toggleAttribute('aria-disabled', disabled)
}

const ORDER_LABELS = { shuffled: 'Shuffled', pack: 'Pack order' }

// The server echoes every change, so the form always shows the room's settings.
function renderSettingsForm() {
  const { settings, choices } = view
  const packs = [...choices.packs]
  if (settings.communityId) packs.push({ id: settings.pack, name: settings.packName, size: 1 })
  const pack = packs.find(({ id }) => id === settings.pack)
  fillSelect(byId('setting-pack'), packs.map(({ id, name, size }) => [id, `${name} (${size})`]), settings.pack)
  byId('setting-rounds').textContent = settings.rounds
  byId('rounds-down').disabled = settings.rounds <= 1
  byId('rounds-up').disabled = settings.rounds >= pack.size
  fillSegments(byId('setting-order'), 'order', choices.orders.map((order) => [order, ORDER_LABELS[order]]), settings.order,
    Boolean(settings.communityId))
  fillSegments(byId('setting-answer'), 'answerMs', choices.answerMs.map((ms) => [ms, seconds(ms)]), settings.answerMs)
  byId('setting-auto').checked = settings.autoAdvance
  fillSegments(byId('setting-reveal'), 'revealMs', choices.revealMs.map((ms) => [ms, seconds(ms)]), settings.revealMs,
    !settings.autoAdvance)
}

async function loadCommunity() {
  if (!communityPicker.open || view?.phase !== 'lobby' || view.role !== 'host') return
  const request = {}
  communityLoad = request
  try {
    const response = await fetch('/api/submissions', { cache: 'no-store' })
    if (!response.ok) throw new Error('Could not load prompts')
    const prompts = await response.json()
    if (communityLoad !== request) return
    const options = prompts.map(({ id, text, method }) => [id, `${text} · ${submissionLabels[method]}`])
    const preferred = suggestedPrompt ?? (communityChoice.value || view.settings.communityId)
    const selection = options.some(([id]) => id === preferred) ? preferred : options[0]?.[0] ?? ''
    suggestedPrompt = null
    fillSelect(communityChoice, options, selection)
    communityChoice.disabled = !options.length
    communityUse.disabled = Boolean(pendingCommunity) || !selection
    if (!options.length) communityFeedback.textContent = 'No prompts are ready yet.'
    else if (!pendingCommunity && /^(No prompts|Could not load)/.test(communityFeedback.textContent)) {
      communityFeedback.textContent = ''
    }
  } catch {
    if (communityLoad !== request || pendingCommunity) return
    communityFeedback.textContent = 'Could not load prompts. Retrying…'
  }
}

function renderRound() {
  byId('round-label').textContent = `Prompt ${view.round + 1} of ${view.roundCount}`
  byId('prompt').textContent = view.prompt
  byId('clock').hidden = view.phase === 'reveal' && !view.revealDeadline
  const last = view.round + 1 === view.roundCount
  byId('clock-label').textContent = {
    preview: 'Get ready',
    answer: 'Time left',
    reveal: last ? 'Results in' : 'Next prompt in',
  }[view.phase]
  if (view.role === 'host') {
    renderChart() // always, so the hidden chart stays a full text version
    renderHostControls()
    if (show3d()) renderRanking()
  } else renderPlayerRound()
}

function outcomeLabel(answer) {
  if (!answer) return null
  if (answer.outcome === 'accepted') {
    return { text: answer.name, detail: `${tiers[answer.tier].label} +${answer.points}`, tier: answer.tier }
  }
  if (answer.outcome === 'invalid') return { text: `“${answer.text}”`, detail: 'not on the list', tier: 'miss' }
  return { text: 'No answer', detail: '+0', tier: 'miss' }
}

function chartRow(player) {
  let row = chartRows.get(player.id)
  if (row) return row
  const item = document.createElement('li')
  item.className = 'lane'
  item.innerHTML = `<div class="track"><div class="diver"><span class="creature" aria-hidden="true"></span>
    <span class="diver-answer"><strong></strong> <small></small></span></div></div>
    <p class="lane-name"><span class="lane-text"></span> <span class="lane-lock"></span></p>`
  row = {
    item,
    diver: item.querySelector('.diver'),
    icon: item.querySelector('.creature'),
    answer: item.querySelector('.diver-answer'),
    answerText: item.querySelector('.diver-answer strong'),
    answerDetail: item.querySelector('.diver-answer small'),
    name: item.querySelector('.lane-text'),
    lock: item.querySelector('.lane-lock'),
  }
  chartRows.set(player.id, row)
  return row
}

function renderChart() {
  const deepest = Math.max(0, ...view.players.map(({ depth }) => depth))
  const scale = Math.max(1_000, Math.ceil(deepest / 500) * 500)
  const chart = byId('chart')
  chart.dataset.scale = `${scale.toLocaleString()} m`
  // Class-sized rooms get narrow lanes with vertical names and answer labels;
  // tier colours (explained by the legend) stand in for the points text.
  const dense = view.players.length > DENSE_AFTER
  chart.classList.toggle('dense', dense)
  const rows = view.players.map((player) => {
    const row = chartRow(player)
    row.item.style.setProperty('--depth', player.depth / scale)
    // Altitude runs up the track. Answer tags sit above a climber, or below one
    // in the upper half so they stay inside the chart.
    row.item.classList.toggle('high', player.depth / scale >= .5)
    row.item.classList.toggle('locked', player.locked)
    row.item.classList.toggle('offline', !player.connected)
    row.icon.textContent = player.icon
    row.name.textContent = dense ? player.name : `${player.name} · ${player.depth.toLocaleString()} m`
    row.lock.textContent = view.phase === 'answer' && player.locked ? '✓' : ''
    row.item.setAttribute('aria-label', `${player.name}, ${player.depth} metres${player.locked ? ', locked in' : ''}`)
    const label = view.phase === 'reveal' ? outcomeLabel(player.answer) : null
    // Clear old labels too, so no earlier answer lingers in the DOM during play.
    row.answer.hidden = !label
    row.answerText.textContent = label?.text ?? ''
    row.answerDetail.textContent = label?.detail ?? ''
    row.answer.dataset.tier = label?.tier ?? ''
    return row.item
  })
  chart.replaceChildren(...rows)
}

// The clock is in the round header; status, legend, Pause and Next sit under
// the race in both chart modes.
function renderHostControls() {
  const dense = view.players.length > DENSE_AFTER
  // Tier colours stand in for points text in a dense chart and on the 3D tags.
  byId('tier-legend').hidden = !((dense || show3d()) && view.phase === 'reveal')
  const locked = view.players.filter((player) => player.locked).length
  const status = {
    preview: 'Climbers are reading the prompt.',
    answer: `${locked} of ${view.players.length} locked in`,
    reveal: 'Answers revealed.',
  }
  const held = view.paused && view.phase === 'reveal' ? 'Paused. Resume to count down, or move on now.'
    : view.paused ? `${status[view.phase]} Paused: the game will hold at the reveal.` : status[view.phase]
  byId('host-status').textContent = held
  // Pause only matters when reveals move on by themselves.
  const pauseButton = byId('pause')
  pauseButton.hidden = !view.settings.autoAdvance
  pauseButton.textContent = view.paused ? 'Resume' : 'Pause'
  pauseButton.setAttribute('aria-pressed', String(view.paused))
  const advance = byId('advance')
  advance.hidden = view.phase !== 'reveal'
  advance.textContent = view.round + 1 === view.roundCount ? 'Show results' : 'Next prompt'
}

// The ranking beside the 3D race: everyone, in altitude order, so a climber
// behind the peak can always be read. Answers show with their tier at reveals.
function renderRanking() {
  const ranking = byId('ranking')
  // Two columns above the dense-chart size; fixed for the game, so the canvas never jumps.
  ranking.classList.toggle('dense', view.players.length > DENSE_AFTER)
  ranking.style.setProperty('--rows', Math.ceil(view.players.length / 2))
  ranking.replaceChildren(...rankPlayers(view.players).map((player) => {
    const item = document.createElement('li')
    item.classList.toggle('offline', !player.connected)
    item.classList.toggle('locked', view.phase === 'answer' && player.locked)
    const rank = document.createElement('span')
    rank.className = 'ranking-rank'
    rank.textContent = ordinal(player.rank)
    const icon = document.createElement('span')
    icon.className = 'creature'
    icon.setAttribute('aria-hidden', 'true')
    icon.textContent = player.icon
    const name = document.createElement('span')
    name.className = 'ranking-name'
    name.textContent = player.name
    const depth = document.createElement('span')
    depth.className = 'ranking-depth'
    depth.textContent = `${player.depth.toLocaleString()} m`
    item.append(rank, icon, name, depth)
    if (view.phase === 'answer' && player.locked) name.append(' ', Object.assign(document.createElement('span'), { className: 'lane-lock', textContent: '✓' }))
    const label = view.phase === 'reveal' ? outcomeLabel(player.answer) : null
    if (label) {
      const answer = document.createElement('span')
      answer.className = 'ranking-answer'
      answer.dataset.tier = label.tier
      answer.append(Object.assign(document.createElement('strong'), { textContent: label.text }), ' ',
        Object.assign(document.createElement('small'), { textContent: label.detail }))
      item.append(answer)
    }
    return item
  }))
}

// ---------- 3D stage ----------

// The 3D race needs `three`, so it loads only for the host once the room
// leaves the lobby. Until it is ready the stage is empty beside the ranking;
// if WebGL or the scene fails, the host switches to the 2D chart for good.
const show3d = () => wants3d && stageState !== 'failed'

function prepareStage(screen) {
  roomEl.dataset.chart = show3d() ? '3d' : '2d'
  if (!show3d() || screen === 'lobby') return
  // One canvas follows the game from the round screen onto the results.
  const slot = byId(screen === 'results' ? 'stage-slot-results' : 'stage-slot-round')
  if (stage.parentElement !== slot) slot.append(stage)
  if (stageState !== 'off') return
  stageState = 'loading'
  import('./host-scene.js')
    .then(({ createHostScene }) => {
      if (stageState !== 'loading') return
      hostScene = createHostScene(stage, { onError: fallBackTo2d })
      stageState = 'ready'
      stageResize.observe(stage)
      updateStage()
    })
    .catch(fallBackTo2d)
}

function updateStage() {
  if (!hostScene || !view) return
  try {
    hostScene.update(view)
  } catch (error) {
    fallBackTo2d(error)
  }
}

const stageResize = new ResizeObserver(() => hostScene?.resize())

function fallBackTo2d(error) {
  console.warn('The 3D race is unavailable, so the host shows the 2D chart.', error)
  disposeStage()
  stageState = 'failed'
  if (view && !ended) render()
}

function disposeStage() {
  stageResize.disconnect()
  try {
    hostScene?.dispose()
  } catch {
    // Already broken; the page is leaving or falling back anyway.
  }
  hostScene = null
  if (stageState !== 'failed') stageState = 'off'
}

addEventListener('pagehide', disposeStage)

function renderPlayerRound() {
  const { you } = view
  byId('player-depth').textContent = `${you.depth.toLocaleString()} m`
  byId('player-points').textContent = you.points
  const answering = view.phase === 'answer' && !you.locked
  const enteringRound = shownRound !== `${view.phase}:${view.round}`
  answerForm.hidden = !answering
  if (!answering || enteringRound) clearSuggestion()
  if (answering && enteringRound) {
    // Restore the saved draft on entry or reload; never overwrite while typing.
    answerInput.value = you.draft
    answerFeedback.textContent = ''
    answerInput.removeAttribute('aria-invalid')
  }

  // While answering, a locked-in answer shows in a panel; the reveal gets the
  // full-screen tier, answer and climb.
  const revealing = view.phase === 'reveal'
  const outcome = byId('player-outcome')
  const result = you.result ? outcomeLabel(resultAsAnswer(you.result)) : null
  outcome.hidden = !result || revealing
  if (result && !revealing) {
    byId('outcome-title').textContent = `Locked in: ${result.text}`
    byId('outcome-detail').textContent = `${result.detail} · now at ${you.depth.toLocaleString()} m. Waiting for the others…`
    outcome.dataset.tier = result.tier
  }
  byId('player-reveal').hidden = !revealing
  if (revealing) renderPlayerReveal()
}

const REVEAL_NOTES = {
  plankton: 'A well-trodden trail.',
  schooler: 'A little farther from base camp.',
  rare: 'An uncommon route to the top.',
  'deep-cut': 'A route nobody else has climbed.',
}

function renderPlayerReveal() {
  const { you } = view
  const result = you.result
  const accepted = result?.outcome === 'accepted'
  byId('player-reveal').dataset.tier = accepted ? result.tier : 'miss'
  byId('reveal-title').textContent = accepted ? tiers[result.tier].label : 'No foothold'
  byId('reveal-answer').textContent = accepted ? `“${result.name}”`
    : result?.outcome === 'invalid' ? `“${result.input}” isn’t on the list` : 'No answer in time'
  byId('reveal-points').textContent = `+${result?.points ?? 0} pts`
  byId('reveal-gain').textContent = accepted ? ` · climb ${depthForPoints(result.points).toLocaleString()} m` : ''
  byId('reveal-note').textContent = accepted ? REVEAL_NOTES[result.tier] : ''
  const last = view.round + 1 === view.roundCount
  byId('reveal-wait').textContent = view.paused ? 'Paused by the host.'
    : view.revealDeadline ? (last ? 'Results soon.' : 'Next prompt soon.') : 'Waiting for the host…'
}

// Player results carry the raw input; reuse the host's labelling.
const resultAsAnswer = (result) => (result.outcome === 'invalid' ? { ...result, text: result.input } : result)

function clearSuggestion() {
  attempt++
  suggestionButton.hidden = true
  suggestionButton.textContent = ''
  delete suggestionButton.dataset.answer
}

function activeAttempt(message) {
  return socket?.readyState === WebSocket.OPEN && view?.phase === 'answer'
    && !view.you.locked && message.round === view.round && message.attempt === attempt
    && performance.now() + clockOffset < view.answerDeadline
}

function showSuggestion(answer) {
  if (!answer) return
  suggestionButton.dataset.answer = answer
  suggestionButton.textContent = `Use ${answer}`
  suggestionButton.hidden = false
  answerFeedback.textContent = 'Did you mean the suggested answer?'
}

function showAnswerFeedback(message) {
  if (message.accepted) return
  answerInput.setAttribute('aria-invalid', 'true')
  answerFeedback.textContent = message.reason === 'blank'
    ? 'Type an answer first.'
    : `“${lastSubmitted.trim()}” isn’t on the list. Try another.`
  answerInput.focus()
  answerInput.select()
}

const ordinal = (n) => {
  const suffix = { one: 'st', two: 'nd', few: 'rd', other: 'th' }[new Intl.PluralRules('en', { type: 'ordinal' }).select(n)]
  return `${n}${suffix}`
}

function standingItem(entry, withRank = true) {
  const item = document.createElement('li')
  item.dataset.rank = entry.rank
  const rank = document.createElement('span')
  rank.className = 'standing-rank'
  rank.textContent = ordinal(entry.rank)
  const icon = document.createElement('span')
  icon.className = 'creature'
  icon.setAttribute('aria-hidden', 'true')
  icon.textContent = entry.icon
  const name = document.createElement('span')
  name.className = 'standing-name'
  name.textContent = entry.name
  const depth = document.createElement('span')
  depth.className = 'standing-depth'
  depth.textContent = `${entry.depth.toLocaleString()} m`
  item.append(...(withRank ? [rank] : []), icon, name, depth)
  return item
}

function renderResults() {
  if (view.role === 'host') {
    byId('podium').replaceChildren(...view.standings.filter(({ podium }) => podium).map((entry) => standingItem(entry)))
    byId('standings').replaceChildren(...view.standings.map((entry) => standingItem(entry)))
  } else {
    byId('final-rank').textContent = `${ordinal(view.you.rank)} place`
    byId('final-depth').textContent = `${view.you.depth.toLocaleString()} m`
  }
}

// ---------- clock ----------

function startClock() {
  if (frame === null) frame = requestAnimationFrame(drawClock)
}

function cancelClock() {
  if (frame !== null) cancelAnimationFrame(frame)
  frame = null
}

function drawClock() {
  frame = null
  if (!view || !clockRunning()) return
  const serverNow = performance.now() + clockOffset
  const deadline = { preview: view.previewDeadline, answer: view.answerDeadline, reveal: view.revealDeadline }[view.phase]
  const remaining = Math.max(0, deadline - serverNow)
  byId('clock-seconds').textContent = Math.ceil(remaining / 1_000)
  const fraction = view.phase === 'answer' ? remaining / (view.answerDeadline - view.previewDeadline)
    : view.phase === 'reveal' ? remaining / view.settings.revealMs : 1
  byId('clock-fill').style.width = `${fraction * 100}%`
  roomEl.classList.toggle('urgent', view.phase === 'answer' && remaining <= 5_000)
  frame = requestAnimationFrame(drawClock)
}

// ---------- input ----------

function buildCreaturePicker() {
  const start = Math.floor(Math.random() * creatures.length)
  byId('creature-picker').replaceChildren(...creatures.map((creature, index) => {
    const label = document.createElement('label')
    const input = document.createElement('input')
    input.type = 'radio'
    input.name = 'icon'
    input.value = creature
    input.checked = index === start
    const face = document.createElement('span')
    face.textContent = creature
    label.append(input, face)
    return label
  }))
}

// Grey out creatures other players hold. If ours was just taken, move to a free one.
function markTakenCreatures() {
  const radios = [...byId('creature-picker').querySelectorAll('input')]
  for (const radio of radios) {
    radio.disabled = taken.has(radio.value)
    radio.closest('label').title = radio.disabled ? 'Taken' : ''
  }
  const chosen = radios.find((radio) => radio.checked)
  if (!chosen || chosen.disabled) {
    const free = radios.filter((radio) => !radio.disabled)
    if (free.length) free[Math.floor(Math.random() * free.length)].checked = true
  }
}

joinForm.addEventListener('submit', (event) => {
  event.preventDefault()
  const data = new FormData(joinForm)
  const code = String(data.get('code')).trim().toUpperCase()
  const name = String(data.get('name')).trim()
  if (code.length !== 6) return void (joinFeedback.textContent = 'Room codes have six letters.')
  if (!name) return void (joinFeedback.textContent = joinErrors['name-required'])
  joinFeedback.textContent = ''
  pendingJoin = { code, name, icon: data.get('icon') }
  if (socket?.readyState === WebSocket.OPEN) send({ type: 'join', ...pendingJoin })
})

byId('join-code').addEventListener('input', (event) => {
  event.target.value = event.target.value.toUpperCase().replace(/[^A-Z]/g, '')
  taken = new Set()
  markTakenCreatures()
  peek()
})
setInterval(peek, PEEK_EVERY)

answerInput.addEventListener('input', () => {
  clearSuggestion()
  answerInput.removeAttribute('aria-invalid')
  answerFeedback.textContent = ''
  if (view?.phase === 'answer') send({ type: 'draft', round: view.round, text: answerInput.value })
})

answerForm.addEventListener('submit', (event) => {
  event.preventDefault()
  submitGuess(answerInput.value)
})

function submitGuess(text) {
  if (answerSubmit.disabled || view?.phase !== 'answer' || view.you.locked) return
  clearSuggestion()
  lastSubmitted = text
  send({ type: 'submit', round: view.round, text, attempt })
}

suggestionButton.addEventListener('click', () => {
  if (!suggestionButton.hidden && activeAttempt({ round: view.round, attempt })) {
    submitGuess(suggestionButton.dataset.answer)
  }
})

byId('start').addEventListener('click', () => send({ type: 'start' }))
byId('leave-room').addEventListener('click', () => {
  if (socket?.readyState === WebSocket.OPEN) send({ type: 'leave' })
  else leaveForBaseCamp()
})

// The host leaving the lobby or results closes the room for everyone in it.
function closeRoom(event) {
  event?.preventDefault()
  const players = view?.players?.length ?? 0
  if (view?.phase === 'lobby' && players > 0
    && !confirm(`Close room ${view.code}? The ${players === 1 ? 'player' : `${players} players`} in the lobby will be sent back.`)) return
  if (socket?.readyState === WebSocket.OPEN) send({ type: 'close' })
  else leaveForBaseCamp()
}
byId('close-room').addEventListener('click', closeRoom)
byId('results-base-camp').addEventListener('click', (event) => {
  if (view?.role === 'host') closeRoom(event)
  else {
    event.preventDefault()
    leaveForBaseCamp()
  }
})
byId('advance').addEventListener('click', () => send({ type: 'advance', round: view.round }))
byId('pause').addEventListener('click', () => send({ type: view.paused ? 'unpause' : 'pause' }))

// Each change goes to the server, which checks it and echoes the room's settings.
byId('settings-form').addEventListener('change', (event) => {
  const { name, value, checked, type } = event.target
  if (name === 'pack' && pendingCommunity) {
    pendingCommunity = null
    communityFeedback.textContent = ''
  }
  const parsed = type === 'checkbox' ? checked : ['rounds', 'answerMs', 'revealMs'].includes(name) ? Number(value) : value
  send({ type: 'configure', settings: { [name]: parsed } })
})
byId('settings-form').addEventListener('submit', (event) => event.preventDefault())
communityPicker.addEventListener('toggle', () => void loadCommunity())
if (mode === 'host') setInterval(() => void loadCommunity(), 3_000)
communityUse.addEventListener('click', () => {
  if (socket?.readyState !== WebSocket.OPEN || !communityChoice.value) return
  if (view?.settings.communityId === communityChoice.value && !pendingCommunity) return
  pendingCommunity = communityChoice.value
  communityFeedback.textContent = 'Selecting prompt…'
  renderLobby()
  send({ type: 'select-community', id: pendingCommunity })
})
for (const [id, step] of [['rounds-down', -1], ['rounds-up', 1]]) {
  byId(id).addEventListener('click', () => send({ type: 'configure', settings: { rounds: view.settings.rounds + step } }))
}

document.title = mode === 'host' ? 'Krazillion · Host' : 'Krazillion · Join'
byId('join-code').value = urlCode
buildCreaturePicker()
byId('connecting-text').textContent = mode === 'host' ? 'Opening a room…' : 'Connecting…'
connect()
