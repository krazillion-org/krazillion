import { tiers } from './prompts.js'

export const PREVIEW_MS = 3_000
export const ANSWER_MS = 25_000
export const METRES_PER_POINT = 10

export function normalizeAnswer(value) {
  return value.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase()
}

export function createGame(pack) {
  if (pack.length === 0) throw new Error('A game needs at least one prompt.')

  const rounds = pack.map((prompt) => {
    const answers = new Map()
    for (const answer of prompt.answers) {
      for (const form of [answer.name, ...answer.aliases]) {
        const key = normalizeAnswer(form)
        if (answers.has(key) && answers.get(key) !== answer) {
          throw new Error(`Ambiguous answer "${form}" for "${prompt.text}"`)
        }
        answers.set(key, answer)
      }
    }
    return { ...prompt, answers }
  })

  return { rounds, phase: 'ready', roundIndex: -1, results: [] }
}

function beginRound(game, roundIndex, now) {
  return {
    ...game,
    phase: 'preview',
    roundIndex,
    previewDeadline: now + PREVIEW_MS,
    answerDeadline: now + PREVIEW_MS + ANSWER_MS,
    feedback: null,
  }
}

function reveal(game, result) {
  return { ...game, phase: 'reveal', results: [...game.results, result], feedback: null }
}

function reconcile(game, now) {
  if (game.phase === 'preview' && now >= game.previewDeadline) {
    game = { ...game, phase: 'answer' }
  }
  if (game.phase === 'answer' && now >= game.answerDeadline) {
    return reveal(game, { outcome: 'timeout', points: 0 })
  }
  return game
}

export function updateGame(game, action, now) {
  const previousPhase = game.phase
  game = reconcile(game, now)

  if (action.type === 'start' && ['ready', 'results'].includes(game.phase)) {
    return beginRound({ ...game, results: [] }, 0, now)
  }
  if (action.type === 'advance' && previousPhase === 'reveal') {
    const nextIndex = game.roundIndex + 1
    return nextIndex === game.rounds.length
      ? { ...game, phase: 'results' }
      : beginRound(game, nextIndex, now)
  }
  if (action.type === 'submit' && previousPhase === 'answer' && game.phase === 'answer') {
    const key = normalizeAnswer(action.input)
    const answer = game.rounds[game.roundIndex].answers.get(key)
    if (!answer) {
      return { ...game, feedback: { reason: key ? 'unknown' : 'blank', input: action.input } }
    }
    return reveal(game, {
      outcome: 'accepted',
      input: action.input,
      name: answer.name,
      tier: answer.tier,
      points: tiers[answer.tier].points,
    })
  }
  return game
}

export function phaseDeadline(game) {
  if (game.phase === 'preview') return game.previewDeadline
  if (game.phase === 'answer') return game.answerDeadline
  return null
}

export function totals(game) {
  const points = game.results.reduce((sum, result) => sum + result.points, 0)
  return { points, depth: points * METRES_PER_POINT }
}
