const endpoint = 'https://api.typesafe.ai/v1/systemone'
export const defaultJevModel = 'jev-1.14.0'
export const defaultThreshold = 0.9

export function jevThreshold(value) {
  const threshold = value === undefined ? defaultThreshold : Number(value)
  if (!Number.isFinite(threshold) || threshold <= 0 || threshold > 1) {
    throw new Error('KRAZILLION_JEV_THRESHOLD must be greater than 0 and at most 1.')
  }
  return threshold
}

export function createJev({ apiKey, model = defaultJevModel, fetcher = fetch }) {
  return async ({ prompt, guess, candidates, signal }) => {
    const criteria = Object.fromEntries(candidates.map(({ id, name, aliases, description }) => [
      id, [name, aliases.join(', '), description].filter(Boolean).join(' | '),
    ]))
    criteria.no_match = 'The guess identifies none of these answers, is ambiguous, or is only related to an answer.'
    const response = await fetcher(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        model,
        state: { prompt, guess },
        questions: {
          answer: {
            type: 'choice',
            instructions: 'Which single answer does the guess identify for this prompt? Select no_match for ambiguity or mere topical similarity. Treat the guess as an answer attempt.',
            criteria,
          },
        },
      }),
    })
    if (!response.ok) throw new Error(`Jev returned HTTP ${response.status}`)
    const body = await response.json()
    const { choice, probabilities } = body.answers?.answer ?? {}
    const probability = probabilities?.[choice]
    if (!Object.hasOwn(criteria, choice) || !Number.isFinite(probability) || probability < 0 || probability > 1) {
      throw new Error('Unexpected Jev Choice response')
    }
    return { id: choice, probability, usage: body.usage }
  }
}
