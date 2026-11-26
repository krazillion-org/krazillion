import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ANSWER_MS, PREVIEW_MS, buildAnswerIndex, createGame, depthForPoints, gradeAnswer, totals,
  updateGame,
} from '../src/game.js'
import { prompts } from '../src/prompts.js'

const tick = { type: 'tick' }
const start = { type: 'start' }
const advance = { type: 'advance' }
const submit = (input) => ({ type: 'submit', input })

function openRound(pack = prompts) {
  const preview = updateGame(createGame(pack), start, 0)
  return updateGame(preview, tick, PREVIEW_MS)
}

test('the documented run retries Pluto, accepts Mars and Southern, times out, then resets', () => {
  let game = openRound()
  game = updateGame(game, submit('Pluto'), 4_000)
  assert.equal(game.phase, 'answer')
  assert.deepEqual(game.feedback, { reason: 'unknown', input: 'Pluto' })
  game = updateGame(game, submit('Mars'), 5_000)
  assert.deepEqual(totals(game), { points: 10, depth: 100 })
  assert.equal(updateGame(game, submit('Mars'), 5_001), game)

  game = updateGame(game, advance, 6_000)
  game = updateGame(game, tick, 9_000)
  game = updateGame(game, submit('  anTaRcTic   OCEAN  '), 10_000)
  assert.deepEqual(game.results[1], {
    outcome: 'accepted', name: 'Southern', tier: 'rare', points: 60,
    input: '  anTaRcTic   OCEAN  ',
  })
  assert.deepEqual(totals(game), { points: 70, depth: 700 })

  game = updateGame(game, advance, 11_000)
  game = updateGame(game, tick, 14_000)
  game = updateGame(game, submit('Huron'), 39_000)
  assert.equal(game.phase, 'reveal')
  assert.deepEqual(game.results[2], { outcome: 'timeout', points: 0 })
  game = updateGame(game, advance, 40_000)
  assert.equal(game.phase, 'results')
  assert.deepEqual(game.results.map(({ points }) => points), [10, 60, 0])
  game = updateGame(game, start, 41_000)
  assert.equal(game.phase, 'preview')
  assert.equal(game.roundIndex, 0)
  assert.equal(game.answerDeadline, 69_000)
  assert.deepEqual(totals(game), { points: 0, depth: 0 })
})

test('a submission one millisecond before expiry scores and a submission at expiry times out', () => {
  const game = openRound()
  const deadline = PREVIEW_MS + ANSWER_MS
  assert.equal(updateGame(game, submit('Ｍａｒｓ'), deadline - 1).results[0].name, 'Mars')
  assert.equal(updateGame(game, submit('Mars'), deadline).results[0].outcome, 'timeout')
})

test('a delayed tick jumps from preview to a single timeout without extending the round', () => {
  const preview = updateGame(createGame(prompts), start, 0)
  assert.equal(updateGame(preview, submit('Mars'), PREVIEW_MS - 1), preview)
  const reveal = updateGame(preview, tick, 90_000)
  assert.equal(reveal.phase, 'reveal')
  assert.deepEqual(reveal.results, [{ outcome: 'timeout', points: 0 }])
  assert.equal(updateGame(reveal, tick, 91_000), reveal)
})

test('empty inputs, substrings and other prompts’ answers stay retryable', () => {
  const game = openRound()
  assert.equal(updateGame(game, submit('　 '), 4_000).feedback.reason, 'blank')
  for (const input of ['Huron', 'Mars Rover']) {
    const retry = updateGame(game, submit(input), 4_000)
    assert.equal(retry.phase, 'answer')
    assert.equal(retry.feedback.reason, 'unknown')
    assert.equal(retry.answerDeadline, game.answerDeadline)
  }
})

test('a one-prompt pack reaches results after one reveal', () => {
  const reveal = updateGame(openRound([prompts[2]]), submit(' Lake   Huron '), 4_000)
  const results = updateGame(reveal, advance, 5_000)
  assert.equal(results.phase, 'results')
  assert.deepEqual(totals(results), { points: 60, depth: 600 })
})

test('the starter pack awards each of the four rarity tiers', () => {
  const game = openRound()
  const answers = ['Mars', 'Venus', 'Uranus', 'Neptune']
  const scores = answers.map((answer) => {
    const { tier, points } = updateGame(game, submit(answer), 4_000).results[0]
    return [tier, points]
  })
  assert.deepEqual(scores, [['plankton', 10], ['schooler', 30], ['rare', 60], ['deep-cut', 85]])
})

test('the shipped data has unique normalized keys and ambiguity is rejected', () => {
  assert.deepEqual(createGame(prompts).rounds.map(({ answers }) => answers.size), [8, 12, 10])
  const duplicate = { name: 'Venus', aliases: [' ＭＡＲＳ '], tier: 'schooler' }
  assert.throws(() => createGame([{
    ...prompts[0],
    answers: [...prompts[0].answers, duplicate],
  }]), /Ambiguous answer/)
})

test('the shared lookup grades answers outside the solo phase machine', () => {
  const [planets, oceans] = prompts.map(buildAnswerIndex)
  assert.deepEqual(gradeAnswer(planets, 'Mars'),
    { accepted: true, name: 'Mars', tier: 'plankton', points: 10 })
  assert.deepEqual(gradeAnswer(oceans, '  anTaRcTic   OCEAN  '),
    { accepted: true, name: 'Southern', tier: 'rare', points: 60 })
  assert.deepEqual(gradeAnswer(planets, 'Pluto'), { accepted: false, reason: 'unknown' })
  assert.deepEqual(gradeAnswer(planets, ' '), { accepted: false, reason: 'blank' })
  assert.deepEqual(gradeAnswer(oceans, 'Mars'), { accepted: false, reason: 'unknown' })
  assert.equal(depthForPoints(10 + 60 + 60), 1_300)
})
