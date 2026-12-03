import { normalizeAnswer } from '../src/game.js'
import { prompts } from '../src/prompts.js'
import { prepareRounds, validateDemoPack } from './demo-pack.js'

const planets = prompts[0]
const sources = {
  'solar-system-planets': {
    key: 'solar-system-planets',
    scope: 'All eight planets in our Solar System, excluding dwarf planets. Use only for an equivalent scope.',
    prompt: planets,
  },
}

export function validateIdea(value) {
  const idea = typeof value === 'string' ? value.trim() : ''
  if (!idea || idea.length > 200) throw new Error('Enter a topic between 1 and 200 characters.')
  return idea
}

function requiredText(value, limit) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > limit) {
    throw new Error('The generator returned invalid text.')
  }
  return value.trim()
}

// The provider chooses a source only when its full scope matches the request.
// A playable idea outside the supported sources continues to answer generation.
export async function refineSubmission(idea, model, signal) {
  const sourceOptions = Object.values(sources).map(({ key, scope }) => ({ key, scope }))
  const result = await model.refine({ idea: validateIdea(idea), sources: sourceOptions, signal })
  if (result?.decision === 'reject') {
    return { decision: 'reject', reason: requiredText(result.reason, 240) }
  }
  if (result?.decision !== 'playable') throw new Error('The generator returned an invalid decision.')
  const source = Object.hasOwn(sources, result.source) ? result.source : null
  return {
    decision: 'playable',
    text: source ? sources[source].prompt.text : requiredText(result.text, 200),
    inclusionRule: requiredText(result.inclusionRule, 400),
    source,
  }
}

function packAnswers(candidates) {
  if (!Array.isArray(candidates) || candidates.length < 4 || candidates.length > 300) {
    throw new Error('Expected between 4 and 300 answers for a submitted prompt.')
  }
  const answers = candidates.map((candidate, index) => {
    const name = requiredText(candidate?.name, 200)
    if (!Array.isArray(candidate.aliases) || candidate.aliases.length > 15) {
      throw new Error('Expected at most 15 aliases per answer.')
    }
    return {
      id: `answer-${index + 1}`,
      name,
      tier: candidate.tier,
      aliases: [...new Set(candidate.aliases.map((alias) => requiredText(alias, 200)))],
    }
  })
  const names = new Set(answers.map(({ name }) => normalizeAnswer(name)))
  if (names.size !== answers.length) throw new Error('Expected distinct answer names.')

  const claims = new Map()
  for (const answer of answers) {
    const own = new Map()
    for (const alias of answer.aliases) {
      const key = normalizeAnswer(alias)
      if (!names.has(key) && !own.has(key)) own.set(key, alias)
    }
    for (const key of own.keys()) claims.set(key, (claims.get(key) ?? 0) + 1)
    answer.aliases = [...own.values()]
  }
  for (const answer of answers) {
    answer.aliases = answer.aliases.filter((alias) => claims.get(normalizeAnswer(alias)) === 1)
  }
  return answers
}

export async function buildSubmissionPack(id, refined, model, signal) {
  if (refined.decision !== 'playable') throw new Error('Expected a playable prompt.')
  const sourced = refined.source && sources[refined.source].prompt
  const candidates = sourced?.answers ?? await model.generate({
    text: refined.text,
    inclusionRule: refined.inclusionRule,
    signal,
  })
  const source = sourced ? sourced.source : 'AI-generated answers'
  const pack = validateDemoPack({
    id: `community-${id}`,
    version: 1,
    name: refined.text,
    prompts: [{ id: 'round', text: refined.text, source, answers: packAnswers(candidates) }],
  })
  prepareRounds(pack.prompts)
  return {
    pack,
    method: sourced ? 'source-backed' : 'ai-generated',
    tierMethod: sourced ? 'fixed-curated' : 'ai-estimated',
  }
}
