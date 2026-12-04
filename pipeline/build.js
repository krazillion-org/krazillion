// Pure steps of the prompt-bank generator: no network, no files. Tested in
// test/bank-generator.test.js.

import { createHash } from 'node:crypto'
import { normalizeAnswer } from '../src/game.js'
import { labelRules, maxUnnamedShare, tierCutoffs } from './rules.js'

// A stable number in [0, 1) for deterministic choices.
export const rank = (text) => parseInt(createHash('sha256').update(text).digest('hex').slice(0, 8), 16) / 2 ** 32

// "Mercury (planet)" -> "Mercury", "Inception_(film)" -> "Inception".
export function cleanTitle(text) {
  return text.replace(/_/g, ' ').replace(/\s*\([^()]*\)\s*$/u, '').replace(/\s+/gu, ' ').trim()
}

export const answerId = (qid) => qid.toLowerCase()

// Tiers by popularity rank within the prompt. Equal popularity shares a tier.
export function assignTiers(answers) {
  const sorted = [...answers].sort((a, b) => b.popularity - a.popularity || a.id.localeCompare(b.id))
  const tierOf = new Map()
  sorted.forEach((answer, index) => {
    if (tierOf.has(answer.popularity)) return
    const share = index / sorted.length
    tierOf.set(answer.popularity, tierCutoffs.find(([limit]) => share < limit)[1])
  })
  return answers.map((answer) => ({ ...answer, tier: tierOf.get(answer.popularity) }))
}

// Raw items -> one prompt in the demo-pack format, or a rejection with a reason.
// `items` are { qid, label, description?, popularity, aliases: [] }.
export function buildPrompt({ id, text, source, topic, family, items }, { minAnswers, maxAnswers, cleanAlias = (alias) => alias }) {
  const named = items.filter((item) => item.label && normalizeAnswer(cleanTitle(item.label)))
  const unnamed = items.length - named.length
  if (unnamed > items.length * maxUnnamedShare) return { reject: `${unnamed} of ${items.length} answers have no English name` }

  // Two items with the same name (a remake by the same director) are one
  // answer to a player: merge them, keeping the more popular item's ID.
  const byName = new Map()
  const merged = []
  for (const item of [...named].sort((a, b) => b.popularity - a.popularity || a.qid.localeCompare(b.qid))) {
    const name = cleanTitle(item.label)
    const key = normalizeAnswer(name)
    const existing = byName.get(key)
    if (existing) {
      existing.forms.push(...item.aliases)
      merged.push(`${item.qid} into ${existing.qid}`)
      continue
    }
    byName.set(key, { qid: item.qid, name, description: item.description, popularity: item.popularity, forms: [...item.aliases] })
  }
  const answers = [...byName.values()]
  if (answers.length < minAnswers || answers.length > maxAnswers) {
    return { reject: `${answers.length} answers, outside ${minAnswers}-${maxAnswers}` }
  }

  // Aliases: cleaned, distinct, not another answer's name, and dropped from
  // every answer when two answers claim the same one.
  const claims = new Map()
  for (const answer of answers) {
    const own = new Map()
    for (const form of answer.forms) {
      const alias = cleanTitle(cleanAlias(cleanTitle(form)))
      const key = normalizeAnswer(alias)
      // Old Wikipedia redirects can be dot-encoded: "Aliens .28film.29".
      if (key.length < 2 || /\.[0-9a-f]{2}/.test(key) || byName.has(key) || own.has(key)) continue
      own.set(key, alias)
    }
    answer.aliasKeys = own
    for (const key of own.keys()) claims.set(key, (claims.get(key) ?? 0) + 1)
  }
  let droppedAliases = 0
  const prompt = {
    id, text, source, topic, family,
    answers: assignTiers(answers.map((answer) => {
      const aliases = [...answer.aliasKeys].filter(([key]) => claims.get(key) === 1).map(([, alias]) => alias).sort()
      droppedAliases += answer.aliasKeys.size - aliases.length
      return {
        id: answerId(answer.qid),
        name: answer.name,
        aliases,
        ...(answer.description && normalizeAnswer(answer.description) ? { description: answer.description } : {}),
        popularity: answer.popularity,
      }
    })).sort((a, b) => b.popularity - a.popularity || a.id.localeCompare(b.id)),
  }
  return { prompt, notes: { merged, droppedAliases, unnamed } }
}

// Labelled test guesses for the later meaning-based evaluation, in the format
// `npm run eval:suggestions` reads. A held-back alias is removed from the pack,
// so it tests a different wording of a real answer. No-match guesses are
// answers to other prompts in the same family that aren't answers here.
export function buildLabels(prompts) {
  const labels = []
  const split = (guess, promptId) => (rank(`split:${promptId}:${guess}`) < labelRules.tuningShare ? 'tuning' : 'held-out')
  const packPrompts = prompts.map((prompt) => {
    const forms = prompt.answers.flatMap((answer) => answer.aliases.map((alias) => ({ answer, alias })))
      .sort((a, b) => rank(`alias:${prompt.id}:${a.alias}`) - rank(`alias:${prompt.id}:${b.alias}`))
    const held = forms.slice(0, labelRules.heldBackAliasesPerPrompt)
    for (const { answer, alias } of held) {
      labels.push({ prompt: prompt.id, family: prompt.family, kind: 'held-back alias', guess: alias, answer: answer.id, split: split(alias, prompt.id) })
    }
    const heldSet = new Set(held.map(({ alias }) => alias))
    return {
      ...prompt,
      answers: prompt.answers.map((answer) => ({ ...answer, aliases: answer.aliases.filter((alias) => !heldSet.has(alias)) })),
    }
  })
  for (const prompt of prompts) {
    const known = new Set(prompt.answers.flatMap((answer) => [answer.name, ...answer.aliases].map(normalizeAnswer)))
    const others = prompts.filter((other) => other.id !== prompt.id)
      .flatMap((other) => other.answers.filter((answer) => answer.tier === 'plankton').map((answer) => answer.name))
      .filter((name) => !known.has(normalizeAnswer(name)))
    const chosen = [...new Set(others)].sort((a, b) => rank(`none:${prompt.id}:${a}`) - rank(`none:${prompt.id}:${b}`))
      .slice(0, labelRules.noMatchPerPrompt)
    for (const guess of chosen) {
      labels.push({ prompt: prompt.id, family: prompt.family, kind: 'same kind, not an answer', guess, answer: null, split: split(guess, prompt.id) })
    }
  }
  return { prompts: packPrompts, labels }
}

// Replace one family's prompts in a topic pack. The version goes up only when
// the prompts change, so an identical rerun leaves the file identical.
export function mergePack(existing, { id, name, family, prompts }) {
  const kept = (existing?.prompts ?? []).filter((prompt) => prompt.family !== family)
  const next = [...kept, ...prompts].sort((a, b) => a.id.localeCompare(b.id))
  const same = existing && JSON.stringify(existing.prompts) === JSON.stringify(next)
  return { id, version: same ? existing.version : (existing?.version ?? 0) + 1, name, prompts: next }
}

export function mergeLabels(existing, family, labels) {
  return [...(existing ?? []).filter((label) => label.family !== family), ...labels]
    .sort((a, b) => a.prompt.localeCompare(b.prompt) || a.guess.localeCompare(b.guess))
}

export function mergeReport(existing, family, report) {
  return { ...existing, families: { ...existing?.families, [family]: report } }
}
