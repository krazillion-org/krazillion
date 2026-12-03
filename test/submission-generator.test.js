import assert from 'node:assert/strict'
import test from 'node:test'
import { gradeAnswer } from '../src/game.js'
import { prepareRounds } from '../server/demo-pack.js'
import { buildSubmissionPack, refineSubmission, validateIdea } from '../server/submission-generator.js'

const failIfCalled = async () => assert.fail('Answer generation ran unexpectedly.')

test('uses the existing planet source and its scores when the request fits', async () => {
  const model = {
    async refine({ idea, sources }) {
      assert.equal(idea, 'solar system planets')
      assert.equal(sources[0].key, 'solar-system-planets')
      return { decision: 'playable', inclusionRule: 'The eight Solar System planets.', source: sources[0].key }
    },
    generate: failIfCalled,
  }
  const refined = await refineSubmission(' solar system planets ', model)
  const { pack, method, tierMethod } = await buildSubmissionPack('planets-test', refined, model)
  assert.equal(method, 'source-backed')
  assert.equal(tierMethod, 'fixed-curated')
  assert.match(pack.prompts[0].source, /^https:\/\/science\.nasa\.gov\//)
  const [round] = prepareRounds(pack.prompts)
  assert.equal(gradeAnswer(round.answers, 'NEPTUNE').points, 85)
  assert.deepEqual(gradeAnswer(round.answers, 'Pluto'), { accepted: false, reason: 'unknown' })
})

test('publishes a labeled AI fallback with playable aliases and drops colliding forms', async () => {
  const model = {
    async refine() {
      return { decision: 'playable', text: 'Name a programming language.', inclusionRule: 'Programming languages.', source: null }
    },
    async generate({ inclusionRule }) {
      assert.equal(inclusionRule, 'Programming languages.')
      return [
        { name: 'JavaScript', aliases: ['JS', 'Python', 'shared'], tier: 'plankton' },
        { name: 'Python', aliases: ['shared'], tier: 'plankton' },
        { name: 'Rust', aliases: [], tier: 'schooler' },
        { name: 'C', aliases: [], tier: 'rare' },
      ]
    },
  }
  const refined = await refineSubmission('coding languages', model)
  const { pack, method, tierMethod } = await buildSubmissionPack('coding-test', refined, model)
  assert.equal(method, 'ai-generated')
  assert.equal(tierMethod, 'ai-estimated')
  const [round] = prepareRounds(pack.prompts)
  assert.equal(gradeAnswer(round.answers, 'js').name, 'JavaScript')
  assert.equal(gradeAnswer(round.answers, 'Python').name, 'Python')
  assert.equal(gradeAnswer(round.answers, 'shared').accepted, false)
  assert.equal(gradeAnswer(round.answers, 'c').points, 60)
})

test('rejects impossible ideas and blocks answer generation for rejected decisions', async () => {
  const model = {
    refine: async () => ({ decision: 'reject', reason: 'Future lottery results are not known.' }),
    generate: failIfCalled,
  }
  const refined = await refineSubmission('tomorrow’s winning lottery numbers', model)
  assert.deepEqual(refined, { decision: 'reject', reason: 'Future lottery results are not known.' })
  await assert.rejects(buildSubmissionPack('bad-idea', refined, model), /Expected a playable prompt/)
})

test('refuses malformed input and undersized banks', async () => {
  assert.throws(() => validateIdea('  '), /between 1 and 200/)
  const refined = { decision: 'playable', text: 'Name a programming language.', source: null }
  await assert.rejects(buildSubmissionPack('tiny-bank', refined, { generate: async () => [] }), /between 4 and 300/)
})
