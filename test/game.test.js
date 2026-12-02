import assert from 'node:assert/strict'
import test from 'node:test'
import { buildAnswerIndex, depthForPoints, gradeAnswer } from '../src/game.js'
import { prompts } from '../src/prompts.js'

// The answer rules every room uses. Round timing, retries until the deadline
// and scoring across rounds are covered by test/room.test.js.
const [planets, oceans] = prompts.map(buildAnswerIndex)

test('the shared lookup grades exact names and aliases after normalizing', () => {
  assert.deepEqual(gradeAnswer(planets, 'Mars'),
    { accepted: true, name: 'Mars', tier: 'plankton', points: 10 })
  assert.deepEqual(gradeAnswer(oceans, '  anTaRcTic   OCEAN  '),
    { accepted: true, name: 'Southern', tier: 'rare', points: 60 })
  assert.equal(gradeAnswer(planets, 'Ｍａｒｓ').name, 'Mars')
  assert.deepEqual(gradeAnswer(planets, 'Pluto'), { accepted: false, reason: 'unknown' })
  assert.deepEqual(gradeAnswer(oceans, 'Mars'), { accepted: false, reason: 'unknown' })
  assert.equal(depthForPoints(10 + 60 + 60), 1_300)
})

test('empty inputs, substrings and other prompts’ answers are not accepted', () => {
  assert.deepEqual(gradeAnswer(planets, '　 '), { accepted: false, reason: 'blank' })
  for (const input of ['Huron', 'Mars Rover', 'Mar']) {
    assert.deepEqual(gradeAnswer(planets, input), { accepted: false, reason: 'unknown' })
  }
})

test('the starter pack awards each of the four rarity tiers', () => {
  const scores = ['Mars', 'Venus', 'Uranus', 'Neptune'].map((answer) => {
    const { tier, points } = gradeAnswer(planets, answer)
    return [tier, points]
  })
  assert.deepEqual(scores, [['plankton', 10], ['schooler', 30], ['rare', 60], ['deep-cut', 85]])
})

test('the shipped data has unique normalized keys and ambiguity is rejected', () => {
  assert.deepEqual(prompts.map((prompt) => buildAnswerIndex(prompt).size), [8, 12, 10])
  const duplicate = { name: 'Venus', aliases: [' ＭＡＲＳ '], tier: 'schooler' }
  assert.throws(() => buildAnswerIndex({ ...prompts[0], answers: [...prompts[0].answers, duplicate] }),
    /Ambiguous answer/)
})
