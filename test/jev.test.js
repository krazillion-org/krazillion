import assert from 'node:assert/strict'
import test from 'node:test'
import { createJev } from '../server/jev.js'

test('Jev sees only candidate records and no_match, and returns the selected probability', async () => {
  let body
  const choose = createJev({ apiKey: 'test', fetcher: async (_url, request) => {
    body = JSON.parse(request.body)
    return new Response(JSON.stringify({
      answers: { answer: { choice: 'no_match', probabilities: { no_match: 0.91 }, confidence: 0.99 } },
    }))
  } })
  const result = await choose({
    prompt: 'Name a specimen', guess: 'unrelated guess',
    candidates: [{ id: 'rival', name: 'Rival', aliases: [], description: 'Candidate description' }],
  })
  assert.deepEqual(Object.keys(body.questions.answer.criteria), ['rival', 'no_match'])
  assert.deepEqual(body.state, { prompt: 'Name a specimen', guess: 'unrelated guess' })
  assert.equal(result.id, 'no_match')
  assert.equal(result.probability, 0.91)
})

test('semantic requests coalesce while pending and reuse results by normalized guess', async () => {
  const { createSemanticSuggestions } = await import('../server/semantic-suggestions.js')
  const { largePack } = await import('./fixtures/large-pack.js')
  const service = createSemanticSuggestions(largePack(3), {
    retrieve: async () => ['specimen-0'],
    choose: async () => ({ id: 'specimen-0', probability: 0.91 }),
  })
  const first = service.suggest('specimens', 'Round Sea Animal')
  const second = service.suggest('specimens', 'round sea animal')
  assert.strictEqual(first, second)
  assert.equal(await first, 'Moon Jelly')
  assert.equal(await service.suggest('specimens', '  round   sea animal '), 'Moon Jelly')
  assert.equal(service.stats.calls, 1)
  assert.equal(service.stats.coalesced, 1)
  assert.equal(service.stats.cacheHits, 1)
})
