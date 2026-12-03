const endpoint = 'https://api.typesafe.ai/v1/systemone'
export const defaultJevModel = 'jev-1.14.0'
export const defaultThreshold = 0.9

const triviaInstructions = [
  "You're judging a timed trivia game.",
  'Players often know an answer but forget its name.',
  'Accept short, informal descriptions when they identify one specific answer to the round prompt.',
  'A distinctive detail can be enough, even in two or three words.',
  'Choose no_match if the guess only names a category, could reasonably describe several answers, or needs you to supply the distinguishing detail.',
  "Consider other plausible answers even if they're missing from the shortlist.",
].join(' ')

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
            instructions: triviaInstructions,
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
