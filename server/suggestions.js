import { normalizeAnswer } from '../src/game.js'

// The arrays contain Unicode characters, so one edit can also fix a
// supplementary-plane character without counting its surrogate halves.
function oneEdit(a, b) {
  if (a.length > b.length) return oneEdit(b, a)
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  if (a.length < b.length) {
    while (i < a.length && a[i] === b[i + 1]) i++
    return i === a.length
  }
  if (i === a.length) return false
  if (a[i] === b[i + 1] && a[i + 1] === b[i]) i++
  for (i++; i < a.length; i++) if (a[i] !== b[i]) return false
  return true
}

export function prepareSpelling(index) {
  const buckets = new Map()
  for (const [form, answer] of index) {
    const chars = [...form]
    if (!buckets.has(chars.length)) buckets.set(chars.length, [])
    buckets.get(chars.length).push({ chars, answer })
  }
  return (input) => {
    const normalized = normalizeAnswer(input)
    const guess = [...normalized]
    if (guess.length < 4 || index.has(normalized)) return null
    let candidate = null
    for (const length of [guess.length - 1, guess.length, guess.length + 1]) {
      for (const { chars, answer } of buckets.get(length) ?? []) {
        if (answer === candidate || !oneEdit(guess, chars)) continue
        if (candidate) return null
        candidate = answer
      }
    }
    return candidate
  }
}
