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
const chart = document.querySelector('.depth-chart')
const countdown = byId('countdown')
const progressSteps = prompts.map(() => document.createElement('span'))
const maxDepth = prompts.reduce((depth, { answers }) => {
  const maxPoints = Math.max(...answers.map(({ tier }) => tiers[tier].points))
  return depth + maxPoints * METRES_PER_POINT
}, 0)

let game = createGame(prompts)
let timer = null

function metres(depth) {
  return `${depth} m`
}

function roundLabel(game) {
  return `Round ${game.roundIndex + 1} of ${game.rounds.length}`
}

function renderTelemetry() {
  const { points, depth } = totals(game)
  byId('depth-value').textContent = metres(depth)
  byId('score-value').textContent = String(points)
  chart.classList.toggle('scoring', game.phase === 'reveal')
  chart.style.setProperty('--depth', `${(depth / maxDepth) * 100}%`)

  const activeRound = ['preview', 'answer'].includes(game.phase) ? game.roundIndex : -1
  byId('progress-label').textContent = `${game.results.length} of ${game.rounds.length} complete`
  progressSteps.forEach((step, index) => {
    step.classList.toggle('complete', index < game.results.length)
    step.classList.toggle('current', index === activeRound)
  })
}

function renderReveal() {
  const result = game.results.at(-1)
  const accepted = result.outcome === 'accepted'
  byId('reveal-round').textContent = roundLabel(game)
  byId('outcome').textContent = accepted ? result.name : 'Time ran out'
  const detail = byId('outcome-detail')
  detail.textContent = accepted ? `${tiers[result.tier].label} answer` : 'No answer recorded'
  detail.dataset.outcome = accepted ? result.tier : 'timeout'
  byId('round-points').textContent = String(result.points)
  byId('depth-gain').textContent = metres(result.points * METRES_PER_POINT)
  byId('total-depth').textContent = metres(totals(game).depth)
  byId('advance').textContent = game.results.length === game.rounds.length
    ? 'View results'
    : 'Next round'
}

function renderResults() {
  const { points, depth } = totals(game)
  byId('final-points').textContent = String(points)
  byId('final-depth').textContent = metres(depth)
  const rows = game.results.map((result, index) => {
    const row = document.createElement('li')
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
  byId('dive').hidden = game.phase === 'ready'
  if (screens[previousPhase] !== screens[game.phase]) {
    screens[previousPhase].hidden = true
    screens[game.phase].hidden = false
  }
  renderTelemetry()

  switch (game.phase) {
    case 'preview':
      byId('round-number').textContent = roundLabel(game)
      promptHeading.textContent = game.rounds[game.roundIndex].text
      byId('timer-label').textContent = 'Preview'
      byId('preview-message').hidden = false
      form.hidden = true
      input.value = ''
      input.removeAttribute('aria-invalid')
      feedback.textContent = ''
      promptHeading.focus()
      break
    case 'answer':
      byId('timer-label').textContent = 'Time left'
      byId('preview-message').hidden = true
      form.hidden = false
      input.focus()
      break
    case 'reveal':
      renderReveal()
      byId('outcome').focus()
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

function scheduleTick(now) {
  const deadline = phaseDeadline(game)
  if (deadline === null) return

  const remaining = deadline - now
  const display = Math.ceil(remaining / 1_000)
  seconds.textContent = `${display}s`
  const duration = game.phase === 'preview' ? PREVIEW_MS : ANSWER_MS
  countdown.style.setProperty('--time-left', `${(remaining / duration) * 100}%`)
  countdown.classList.toggle('urgent', game.phase === 'answer' && display <= 5)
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
byId('depth-limit').textContent = metres(maxDepth)
renderTelemetry()

byId('start').addEventListener('click', () => dispatch({ type: 'start' }))
byId('replay').addEventListener('click', () => dispatch({ type: 'start' }))
byId('advance').addEventListener('click', () => dispatch({ type: 'advance' }))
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
