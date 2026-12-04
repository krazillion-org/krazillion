import { readFileSync } from 'node:fs'
import { buildAnswerIndex, normalizeAnswer } from '../src/game.js'
import { tiers } from '../src/prompts.js'
import { prepareSpelling } from './suggestions.js'

const hasText = (value) => typeof value === 'string' && Boolean(normalizeAnswer(value))
const validId = (value) => typeof value === 'string' && /^[a-z0-9][a-z0-9_-]{0,79}$/.test(value)

export function validateDemoPack(pack) {
  const { id, version, prompts } = pack ?? {}
  if (!validId(id) || ['fixture', 'classroom'].includes(id) || !Number.isSafeInteger(version)
      || version < 1 || !Array.isArray(prompts) || prompts.length === 0) {
    throw new Error('Expected a demo pack with a distinct ID, positive version and prompts.')
  }
  const promptIds = new Set()
  for (const prompt of prompts) {
    if (!validId(prompt?.id) || promptIds.has(prompt.id) || !hasText(prompt.text)
        || !hasText(prompt.source) || !Array.isArray(prompt.answers) || prompt.answers.length === 0) {
      throw new Error('Expected unique prompt IDs, text, source and at least one answer.')
    }
    promptIds.add(prompt.id)
    const answerIds = new Set()
    for (const answer of prompt.answers) {
      if (!validId(answer?.id) || answer.id === 'no_match' || answerIds.has(answer.id)
          || !hasText(answer.name) || answer.name.length > 200 || !Object.hasOwn(tiers, answer.tier)
          || !Array.isArray(answer.aliases) || !answer.aliases.every(hasText)
          || (answer.description !== undefined && !hasText(answer.description))) {
        throw new Error(`Invalid or duplicate answer in ${prompt.id}: ${answer?.id}`)
      }
      answerIds.add(answer.id)
    }
  }
  return pack
}

export function loadDemoPack(file) {
  return validateDemoPack(JSON.parse(readFileSync(file, 'utf8')))
}

export function prepareRounds(prompts) {
  if (prompts.length === 0) throw new Error('A room needs at least one prompt.')
  return Object.freeze(prompts.map((prompt) => {
    const records = prompt.answers.map((answer) => Object.freeze({
      ...answer, aliases: Object.freeze([...answer.aliases]),
    }))
    const index = buildAnswerIndex({ ...prompt, answers: records })
    return Object.freeze({
      id: prompt.id,
      text: prompt.text,
      // Generated packs say which family and topic a prompt came from, so a
      // shuffled draw can vary them (server/draw.js).
      family: prompt.family,
      topic: prompt.topic,
      answers: Object.freeze({ get: (key) => index.get(key) }),
      suggestSpelling: prepareSpelling(index),
    })
  }))
}
