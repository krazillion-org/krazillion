import { normalizeAnswer } from '../src/game.js'

function trigrams(text) {
  const chars = [...normalizeAnswer(text)]
  const grams = new Set()
  for (let i = 2; i < chars.length; i++) grams.add(chars[i - 2] + chars[i - 1] + chars[i])
  return grams
}

function overlap(a, b) {
  let intersection = 0
  for (const gram of a) if (b.has(gram)) intersection++
  return intersection / (a.size + b.size - intersection || 1)
}

const rank = (a, b) => b.score - a.score || (a.id < b.id ? -1 : Number(a.id > b.id))

export function prepareShortlist(records, vectors, dimensions) {
  const forms = records.map(({ name, aliases }) => [name, ...aliases].map(trigrams))
  return (guess, vector) => {
    const grams = trigrams(guess)
    const meaning = []
    const spelling = []
    for (const [i, { id }] of records.entries()) {
      let score = 0
      const offset = i * dimensions
      for (let j = 0; j < dimensions; j++) score += vector[j] * vectors[offset + j]
      meaning.push({ id, score })
      score = 0
      for (const form of forms[i]) score = Math.max(score, overlap(grams, form))
      if (score > 0) spelling.push({ id, score })
    }
    return [...new Set([
      ...meaning.sort(rank).slice(0, 12).map(({ id }) => id),
      ...spelling.sort(rank).slice(0, 8).map(({ id }) => id),
    ])]
  }
}
