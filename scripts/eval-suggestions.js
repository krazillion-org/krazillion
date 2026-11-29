import { readFileSync } from 'node:fs'
import { loadDemoPack, prepareRounds } from '../server/demo-pack.js'
import { loadVectors } from '../server/embeddings.js'
import { normalizeAnswer } from '../src/game.js'
import { startShortlist } from '../server/shortlist-client.js'

const [packFile, labelsFile] = process.argv.slice(2)
if (!packFile || !labelsFile) throw new Error('Usage: npm run eval:suggestions -- <pack-file> <labels-file>')
const pack = loadDemoPack(packFile)
const labels = JSON.parse(readFileSync(labelsFile, 'utf8'))
const prompts = new Map(pack.prompts.map((prompt) => [prompt.id, new Set(prompt.answers.map(({ id }) => id))]))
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
  }
  for (const [split, { found, valid, noMatch, local, misses, timings }] of Object.entries(groups)) {
    timings.sort((a, b) => a - b)
    console.log(JSON.stringify({
      split, found, valid, recall: valid ? found / valid : null, noMatch, local, misses,
      p95Ms: timings[Math.ceil(timings.length * 0.95) - 1] ?? null,
    }, null, 2))
  }
} finally {
  await shortlist.close()
}
