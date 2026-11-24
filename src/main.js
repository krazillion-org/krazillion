import {
  ANSWER_MS, METRES_PER_POINT, PREVIEW_MS, createGame, phaseDeadline, totals, updateGame,
} from './game.js'
import { prompts, tiers } from './prompts.js'

const byId = (id) => document.getElementById(id)
const screens = {
  ready: byId('ready'),
  preview: byId('round'),
  answer: byId('round'),
  reveal: byId('reveal'),
  results: byId('results'),
}
const form = byId('answer-form')
const input = byId('answer')
const feedback = byId('feedback')
const promptHeading = byId('prompt')
const seconds = byId('seconds')
const dive = byId('dive')
const diveDialog = byId('dive-dialog')
const progressSteps = prompts.map(() => document.createElement('span'))
const maxDepth = prompts.reduce((depth, { answers }) => {
  const maxPoints = Math.max(...answers.map(({ tier }) => tiers[tier].points))
  return depth + maxPoints * METRES_PER_POINT
}, 0)
const depthInterval = 100
const depthFormatter = new Intl.NumberFormat('en-US')
const depthTicks = byId('depth-ticks')
for (let depth = 0; depth <= maxDepth + 500; depth += depthInterval) {
  const tick = document.createElement('span')
  tick.className = 'depth-tick'
  tick.textContent = depth === 0 ? '0m' : `−${depthFormatter.format(depth)}m`
  depthTicks.append(tick)
}

let game = createGame(prompts)
let timer = null
let progressFrame

function metres(depth) {
  return `${depthFormatter.format(depth)} m`
}

function roundLabel(game) {
  return `Prompt ${game.roundIndex + 1} of ${game.rounds.length}`
}

function renderTelemetry() {
  const { points, depth } = totals(game)
  byId('depth-value').textContent = metres(depth)
  byId('score-value').textContent = String(points)
  dive.style.setProperty('--depth-intervals', depth / depthInterval)
  dive.dataset.zone = depth > 900 ? 'abyss' : depth >= 500 ? 'twilight' : 'shallows'
  dive.dataset.submerged = String(depth > 0)

  const activeRound = game.results.length
  byId('progress-label').textContent = activeRound < game.rounds.length
    ? `Prompt ${activeRound + 1} of ${game.rounds.length}`
    : `${game.rounds.length} of ${game.rounds.length} complete`
  progressSteps.forEach((step, index) => {
    step.classList.toggle('complete', index < game.results.length)
    step.classList.toggle('current', index === activeRound)
  })
}

function renderReveal() {
  const result = game.results.at(-1)
  const accepted = result.outcome === 'accepted'
  screens.reveal.dataset.tier = accepted ? result.tier : 'timeout'
  byId('outcome-detail').textContent = accepted ? tiers[result.tier].label : 'Nothing landed'
  byId('outcome').textContent = accepted ? `“${result.name}”` : 'Time ran out'
  byId('round-points').textContent = String(result.points)
  byId('depth-gain').textContent = metres(result.points * METRES_PER_POINT).replace(' ', '')
  byId('reveal-gain').hidden = !accepted
  byId('reveal-note').textContent = accepted ? {
    plankton: 'A familiar catch.',
    schooler: 'A little farther from the surface.',
    rare: 'An uncommon find.',
    'deep-cut': 'A find from the deep.',
  }[result.tier] : 'No answer before the clock ran out.'
  byId('advance').textContent = game.results.length === game.rounds.length
    ? 'View results'
    : 'Descend ▼'
}

function renderScoreCurve() {
  const canvas = byId('score-curve')
  const ctx = canvas.getContext('2d')
  const { width, height } = canvas
  const baseline = height - 32
  const scale = Math.max(totals(game).points, 1)
  const coordinates = [[4, baseline]]
  let score = 0
  game.results.forEach((result, index) => {
    score += result.points
    coordinates.push([4 + (width - 8) * (index + 1) / game.results.length,
      baseline - (baseline - 12) * score / scale])
  })

  ctx.clearRect(0, 0, width, height)
  ctx.strokeStyle = '#2b4962'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(4, baseline)
  ctx.lineTo(width - 4, baseline)
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(...coordinates[0])
  let [previousX, previousY] = coordinates[0]
  for (const [x, y] of coordinates.slice(1)) {
    const midpoint = (x + previousX) / 2
    ctx.bezierCurveTo(midpoint, previousY, midpoint, y, x, y)
    previousX = x
    previousY = y
  }
  ctx.strokeStyle = '#42d8f2'
  ctx.stroke()
  ctx.lineTo(width - 4, baseline)
  ctx.lineTo(4, baseline)
  ctx.closePath()
  const fill = ctx.createLinearGradient(0, 0, 0, baseline)
  fill.addColorStop(0, '#42d8f255')
  fill.addColorStop(1, '#42d8f204')
  ctx.fillStyle = fill
  ctx.fill()

  ctx.font = '18px VT323, monospace'
  coordinates.forEach(([x, y], index) => {
    ctx.textAlign = index === 0 ? 'left' : index === game.results.length ? 'right' : 'center'
    ctx.fillStyle = '#8197b3'
    ctx.fillText(String(index), x, height - 6)
    ctx.fillStyle = '#ff5385'
    ctx.fillRect(x - 2, y - 2, 5, 5)
  })
}

function renderResults() {
  const { points, depth } = totals(game)
  byId('final-points').textContent = String(points)
  byId('final-depth').textContent = depth ? `−${metres(depth)}` : metres(depth)
  renderScoreCurve()
  const maxRoundPoints = Math.max(...Object.values(tiers).map((tier) => tier.points))
  const logLimit = Math.ceil(maxRoundPoints / 25) * 25
  const log = byId('dive-log')
  log.style.setProperty('--log-rounds', game.results.length)
  const columns = game.results.map((result, index) => {
    const column = document.createElement('div')
    column.className = 'log-round'
    column.dataset.tier = result.tier ?? 'timeout'
    column.style.setProperty('--log-depth', `${result.points / logLimit * 100}%`)
    const label = document.createElement('span')
    label.textContent = index + 1
    column.append(label)
    return column
  })
  const scale = document.createElement('div')
  scale.className = 'log-scale'
  for (let fraction = 0; fraction <= 1; fraction += .25) {
    const label = document.createElement('span')
    label.textContent = fraction === 0 ? '0m' : `−${depthFormatter.format(fraction * logLimit * METRES_PER_POINT)}m`
    scale.append(label)
  }
  log.replaceChildren(scale, ...columns)

  const rows = game.results.map((result, index) => {
    const row = document.createElement('li')
    row.dataset.tier = result.tier ?? 'timeout'
    const prompt = document.createElement('p')
    prompt.textContent = game.rounds[index].text
    const summary = document.createElement('p')
    summary.textContent = result.outcome === 'accepted' ? result.name : 'Timed out'
    const points = document.createElement('span')
    points.className = 'result-points'
    points.textContent = `${result.points} pts`
    const entry = document.createElement('div')
    entry.append(prompt, summary)
    row.append(entry, points)
    return row
  })
  byId('result-list').replaceChildren(...rows)
}

function renderPhase(previousPhase) {
  if (previousPhase === 'answer') cancelAnimationFrame(progressFrame)
  dive.hidden = game.phase === 'ready'
  dive.dataset.phase = game.phase
  if (screens[previousPhase] !== screens[game.phase]) {
    screens[previousPhase].hidden = true
    screens[game.phase].hidden = false
  }
  renderTelemetry()

  switch (game.phase) {
    case 'preview':
      byId('round-number').textContent = roundLabel(game)
      promptHeading.textContent = game.rounds[game.roundIndex].text
      byId('timer-label').textContent = 'descending · the clock starts in'
      form.hidden = true
      input.value = ''
      input.removeAttribute('aria-invalid')
      feedback.textContent = ''
      promptHeading.focus({ preventScroll: true })
      break
    case 'answer':
      byId('timer-label').textContent = 'Seconds left'
      form.hidden = false
      renderTimerProgress(performance.now())
      input.focus()
      break
    case 'reveal':
      renderReveal()
      byId('outcome-detail').focus({ preventScroll: true })
      break
    case 'results':
      renderResults()
      byId('results-heading').focus()
      break
  }
}

function renderFeedback() {
  const { reason, input: attempt } = game.feedback
  feedback.textContent = reason === 'blank'
    ? 'Enter an answer to continue.'
    : `“${attempt}” isn’t an accepted answer. Try again.`
  input.setAttribute('aria-invalid', 'true')
  input.focus()
  input.select()
}

function renderTimerProgress(now) {
  const remaining = Math.max(0, phaseDeadline(game) - now)
  dive.style.setProperty('--time-left', `${remaining / ANSWER_MS * 100}%`)
  if (remaining > 0) progressFrame = requestAnimationFrame(renderTimerProgress)
}

function scheduleTick(now) {
  const deadline = phaseDeadline(game)
  if (deadline === null) return

  const remaining = deadline - now
  const display = Math.ceil(remaining / 1_000)
  seconds.textContent = display
  dive.classList.toggle('urgent', game.phase === 'answer' && display <= 5)
  const scheduled = setTimeout(() => {
    if (timer === scheduled) dispatch({ type: 'tick' })
  }, remaining - (display - 1) * 1_000)
  timer = scheduled
}

function dispatch(action) {
  clearTimeout(timer)
  timer = null
  const now = performance.now()
  const previous = game
  game = updateGame(game, action, now)
  if (game.phase !== previous.phase) renderPhase(previous.phase)
  if (game.feedback && game.feedback !== previous.feedback) renderFeedback()
  scheduleTick(now)
}

byId('menu-rounds').textContent = prompts.length
byId('preview-duration').textContent = `${PREVIEW_MS / 1_000} seconds`
const answerDuration = `${ANSWER_MS / 1_000} seconds`
byId('answer-duration').textContent = answerDuration
byId('play-duration').textContent = answerDuration
byId('round-progress').append(...progressSteps)
renderTelemetry()

byId('start').addEventListener('click', () => dispatch({ type: 'start' }))
byId('replay').addEventListener('click', () => dispatch({ type: 'start' }))
byId('advance').addEventListener('click', () => dispatch({ type: 'advance' }))
let menuPhase
byId('dive-menu').addEventListener('click', () => {
  menuPhase = game.phase
  diveDialog.returnValue = ''
  diveDialog.showModal()
})
diveDialog.addEventListener('close', () => {
  if (diveDialog.returnValue === 'surface') {
    clearTimeout(timer)
    timer = null
    const previousPhase = game.phase
    game = createGame(prompts)
    renderPhase(previousPhase)
    byId('start').focus()
  } else if (game.phase !== menuPhase) {
    const phaseTarget = { preview: promptHeading, answer: input, reveal: byId('outcome-detail') }
    phaseTarget[game.phase]?.focus()
  }
})
form.addEventListener('submit', (event) => {
  event.preventDefault()
  dispatch({ type: 'submit', input: input.value })
})
input.addEventListener('input', () => {
  input.removeAttribute('aria-invalid')
  feedback.textContent = ''
})
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) dispatch({ type: 'tick' })
})
window.addEventListener('pageshow', () => dispatch({ type: 'tick' }))
