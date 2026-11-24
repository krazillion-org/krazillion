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
const marker = byId('depth-marker')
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

function renderDepth() {
  const { depth } = totals(game)
  byId('depth-value').textContent = metres(depth)
  marker.classList.toggle('scoring', game.phase === 'reveal')
  marker.style.setProperty('--depth', `${(depth / maxDepth) * 100}%`)
}

function renderReveal() {
  const result = game.results.at(-1)
  const accepted = result.outcome === 'accepted'
  byId('reveal-round').textContent = roundLabel(game)
  byId('outcome').textContent = accepted ? `Accepted: ${result.name}` : 'Time ran out'
  byId('outcome-detail').textContent = accepted
    ? `${tiers[result.tier].label} answer`
    : 'The round ended before an answer was accepted.'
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
    const outcome = result.outcome === 'accepted' ? result.name : 'Timed out'
    summary.textContent = `${outcome} · ${result.points} points`
    row.append(prompt, summary)
    return row
  })
  byId('result-list').replaceChildren(...rows)
}

function renderPhase(previousPhase) {
  screens[previousPhase].hidden = true
  screens[game.phase].hidden = false
  renderDepth()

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

byId('preview-duration').textContent = `${PREVIEW_MS / 1_000} seconds`
byId('answer-duration').textContent = `${ANSWER_MS / 1_000} seconds`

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
