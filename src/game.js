import { tiers } from './prompts.js'

export const PREVIEW_MS = 3_000
export const ANSWER_MS = 25_000
export const METRES_PER_POINT = 10

export function normalizeAnswer(value) {
  return value.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase()
}

export function depthForPoints(points) {
  return points * METRES_PER_POINT
}

// Map every normalized name and alias of one prompt to its canonical answer.
// Shared by the room server and the pack checks.
export function buildAnswerIndex(prompt) {
  const index = new Map()
  for (const answer of prompt.answers) {
    for (const form of [answer.name, ...answer.aliases]) {
      const key = normalizeAnswer(form)
      if (index.has(key) && index.get(key) !== answer) {
        throw new Error(`Ambiguous answer "${form}" for "${prompt.text}"`)
      }
      index.set(key, answer)
    }
  }
  return index
}

// Grade raw input against one prompt's index. Accepted answers carry the
// canonical name, tier and preset points; rejections say why.
export function gradeAnswer(index, input) {
  const key = normalizeAnswer(input)
  const answer = index.get(key)
  if (!answer) return { accepted: false, reason: key ? 'unknown' : 'blank' }
  return { accepted: true, name: answer.name, tier: answer.tier, points: tiers[answer.tier].points }
}
