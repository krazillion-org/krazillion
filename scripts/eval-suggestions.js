import { readFileSync } from 'node:fs'
import { loadDemoPack, prepareRounds } from '../server/demo-pack.js'
import { loadVectors } from '../server/embeddings.js'
import { createJev, jevThreshold } from '../server/jev.js'
import { normalizeAnswer } from '../src/game.js'
import { startShortlist } from '../server/shortlist-client.js'

const [packFile, labelsFile, mode] = process.argv.slice(2)
const modes = ['--jev-tuning', '--jev-held-out']
if (!packFile || !labelsFile || (mode && !modes.includes(mode))) {
  throw new Error('Usage: npm run eval:suggestions -- <pack-file> <labels-file> [--jev-tuning|--jev-held-out]')
}
const apiKey = process.env.TYPESAFE_API_KEY
if (mode && !apiKey) throw new Error('The Jev evaluation requires TYPESAFE_API_KEY.')
const thresholds = mode === '--jev-tuning' ? [0.75, 0.85, 0.90, 0.95, 0.99] : [jevThreshold(process.env.KRAZILLION_JEV_THRESHOLD)]
const choose = mode ? createJev({ apiKey }) : null
const targetSplit = mode === '--jev-tuning' ? 'tuning' : 'held-out'
const results = []
const usage = { input: 0, output: 0 }
let calls = 0
let failed = 0
let timedOut = 0
const remoteTimings = []
const pack = loadDemoPack(packFile)
const labels = JSON.parse(readFileSync(labelsFile, 'utf8'))
const prompts = new Map(pack.prompts.map((prompt) => [prompt.id, new Map(prompt.answers.map((answer) => [answer.id, answer]))]))
const rounds = new Map(prepareRounds(pack.prompts).map((round) => [round.id, round]))
if (!Array.isArray(labels) || !labels.length || labels.some(({ prompt, guess, answer, split }) =>
  typeof guess !== 'string' || !guess.trim() || !['tuning', 'held-out'].includes(split)
  || !prompts.has(prompt) || (answer !== null && !prompts.get(prompt).has(answer)))) {
  throw new Error('Labels must contain prompt, guess, answer (ID or null) and split (tuning or held-out).')
}
const shortlist = startShortlist(pack, loadVectors(packFile, pack))
const groups = Object.fromEntries(['tuning', 'held-out'].map((split) => [
  split, { found: 0, valid: 0, noMatch: 0, local: 0, misses: [], timings: [] },
]))
try {
  await shortlist.ready
  for (const { prompt, guess, answer, split } of labels) {
    // Only inputs eligible for semantic matching belong in the recall denominator.
    const round = rounds.get(prompt)
    if (round.suggestSpelling(guess) || round.answers.get(normalizeAnswer(guess))) {
      groups[split].local++
      continue
    }
    const started = performance.now()
    const ids = await shortlist.retrieve(prompt, guess)
    const group = groups[split]
    group.timings.push(performance.now() - started)
    if (answer === null) group.noMatch++
    else {
      group.valid++
      if (ids.includes(answer)) group.found++
      else group.misses.push({ prompt, guess, answer, candidates: ids })
    }
    if (choose && split === targetSplit) {
      let selection
      const candidates = ids.map((id) => prompts.get(prompt).get(id))
      if (candidates.length) {
        const signal = AbortSignal.timeout(1_000)
        calls++
        try {
          selection = await choose({ prompt: round.text, guess: normalizeAnswer(guess), candidates, signal })
          usage.input += selection.usage?.input_tokens ?? 0
          usage.output += selection.usage?.output_tokens ?? 0
        } catch {
          if (signal.aborted) timedOut++
          else failed++
        }
      }
      remoteTimings.push(performance.now() - started)
      results.push({ expected: answer, selection })
    }
  }
  for (const [split, { found, valid, noMatch, local, misses, timings }] of Object.entries(groups)) {
    timings.sort((a, b) => a - b)
    console.log(JSON.stringify({
      split, found, valid, recall: valid ? found / valid : null, noMatch, local, misses,
      p95Ms: timings[Math.ceil(timings.length * 0.95) - 1] ?? null,
    }, null, 2))
  }
  if (choose) {
    const inputPrice = Number(process.env.JEV_INPUT_USD_PER_MILLION)
    const outputPrice = Number(process.env.JEV_OUTPUT_USD_PER_MILLION)
    const metrics = thresholds.map((threshold) => {
      const proposed = results.flatMap(({ expected, selection }) =>
        selection && selection.id !== 'no_match' && selection.probability >= threshold
          ? [{ expected, suggested: selection.id }] : [])
      const correct = proposed.filter(({ expected, suggested }) => expected === suggested).length
      return {
        threshold, suggestions: proposed.length, correct,
        precision: proposed.length ? correct / proposed.length : null,
        validGuessesHelped: groups[targetSplit].valid ? correct / groups[targetSplit].valid : null,
        falseSuggestionsOnNoMatch: proposed.filter(({ expected }) => expected === null).length,
        noMatchInputs: groups[targetSplit].noMatch,
      }
    })
    remoteTimings.sort((a, b) => a - b)
    console.log(JSON.stringify({
      jevSplit: targetSplit, calls, failed, timedOut, usage, metrics,
      p95Ms: remoteTimings[Math.ceil(remoteTimings.length * 0.95) - 1] ?? null,
      estimatedUsdPer1000: results.length && Number.isFinite(inputPrice) && Number.isFinite(outputPrice)
        ? (usage.input * inputPrice + usage.output * outputPrice) / (1_000 * results.length) : null,
    }, null, 2))
  }
} finally {
  await shortlist.close()
}
