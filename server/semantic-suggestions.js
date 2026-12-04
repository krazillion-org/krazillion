import { normalizeAnswer } from '../src/game.js'
import { defaultThreshold } from './jev.js'

// `packs` is one pack or a list of them. Prompt ids must be unique across
// them, because the shortlist and Jev look prompts up by id alone.
export function createSemanticSuggestions(packs, { retrieve, choose, threshold = defaultThreshold, timeoutMs = 1_000 }) {
  const prompts = new Map()
  for (const pack of [packs].flat()) {
    for (const { id, text, answers } of pack.prompts) {
      if (prompts.has(id)) throw new Error(`Prompt id "${id}" appears in more than one pack.`)
      prompts.set(id, { text, answers: new Map(answers.map((answer) => [answer.id, answer])) })
    }
  }
  // One service per server and immutable pack, worker, model and policy.
  const cache = new Map()
  const inflight = new Map()
  const stats = { requests: 0, calls: 0, skipped: 0, timedOut: 0, failed: 0, cacheHits: 0, coalesced: 0, inputTokens: 0, outputTokens: 0 }

  async function match(promptId, guess, key, signal) {
    const prompt = prompts.get(promptId)
    const ids = await retrieve(promptId, guess, signal)
    signal.throwIfAborted()
    const candidates = [...new Set(ids)].map((id) => prompt.answers.get(id)).filter(Boolean).slice(0, 20)
    if (!candidates.length) {
      stats.skipped++
      return
    }
    stats.calls++
    const { id, probability, usage } = await choose({ prompt: prompt.text, guess, candidates, signal })
    stats.inputTokens += usage?.input_tokens ?? 0
    stats.outputTokens += usage?.output_tokens ?? 0
    signal.throwIfAborted()
    if (id !== 'no_match' && !candidates.some((candidate) => candidate.id === id)) return
    const name = probability >= threshold ? prompt.answers.get(id)?.name : undefined
    if (cache.size >= 512) cache.delete(cache.keys().next().value)
    cache.set(key, name)
    return name
  }

  return {
    stats,
    // Only prompts from packs with prepared vectors get meaning-based suggestions.
    covers: (promptId) => prompts.has(promptId),
    suggest(promptId, text) {
      stats.requests++
      const guess = normalizeAnswer(text)
      const key = JSON.stringify([promptId, guess])
      if (cache.has(key)) {
        stats.cacheHits++
        return Promise.resolve(cache.get(key))
      }
      if (inflight.has(key)) {
        stats.coalesced++
        return inflight.get(key)
      }
      if (inflight.size >= 8) {
        stats.skipped++
        return Promise.resolve()
      }
      const controller = new AbortController()
      let timer
      const timeout = new Promise((resolve) => {
        timer = setTimeout(() => {
          stats.timedOut++
          controller.abort()
          resolve()
        }, timeoutMs)
        timer.unref()
      })
      const matching = match(promptId, guess, key, controller.signal).catch(() => {
        if (!controller.signal.aborted) stats.failed++
      }).finally(() => {
        clearTimeout(timer)
        inflight.delete(key)
      })
      const result = Promise.race([matching, timeout])
      inflight.set(key, result)
      return result
    },
  }
}
