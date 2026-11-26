import assert from 'node:assert/strict'
import test from 'node:test'
import { buildAnswerIndex, gradeAnswer } from '../src/game.js'
import { packs } from '../src/packs.js'
import { prompts, tiers } from '../src/prompts.js'

const grade = (round, input) => {
  const result = gradeAnswer(buildAnswerIndex(packs.classroom[round]), input)
  return result.accepted ? [result.name, result.points] : [result.reason, 0]
}

test('the classroom pack keeps the three fixture rounds and adds four', () => {
  assert.equal(packs.fixture, prompts)
  assert.equal(packs.classroom.length, 7)
  assert.deepEqual(packs.classroom.slice(0, 3), prompts)
  assert.deepEqual(packs.classroom.slice(3).map(({ text }) => text), [
    'Name one of the seven continents',
    'Name a piece in a standard chess set',
    'Name a noble gas',
    'Name a US state that borders Canada',
  ])
})

test('every classroom prompt has a source, known tiers and no ambiguous keys', () => {
  for (const prompt of packs.classroom) {
    assert.match(prompt.source, /^https:\/\//, prompt.text)
    for (const { tier } of prompt.answers) assert.ok(tiers[tier], `${prompt.text}: ${tier}`)
    assert.doesNotThrow(() => buildAnswerIndex(prompt), prompt.text)
  }
  // Sizes match each source's complete set.
  assert.deepEqual(packs.classroom.slice(3).map(({ answers }) => answers.length), [7, 6, 7, 13])
})

test('classroom aliases resolve to their canonical answers', () => {
  assert.deepEqual(grade(3, 'oceania'), ['Australia', 30])
  assert.deepEqual(grade(3, ' Australia/Oceania '), ['Australia', 30])
  assert.deepEqual(grade(4, 'Castle'), ['Rook', 60])
  assert.deepEqual(grade(4, 'HORSE'), ['Knight', 30])
  assert.deepEqual(grade(6, 'washington state'), ['Washington', 10])
  assert.deepEqual(grade(6, 'New  York   State'), ['New York', 10])
})

test('each classroom prompt awards its curated tiers', () => {
  assert.deepEqual(['Asia', 'South America', 'Antarctica'].map((input) => grade(3, input)),
    [['Asia', 10], ['South America', 30], ['Antarctica', 60]])
  assert.deepEqual(['Pawn', 'Bishop', 'Rook'].map((input) => grade(4, input)),
    [['Pawn', 10], ['Bishop', 30], ['Rook', 60]])
  assert.deepEqual(['Helium', 'Argon', 'Radon', 'Oganesson'].map((input) => grade(5, input)),
    [['Helium', 10], ['Argon', 30], ['Radon', 60], ['Oganesson', 85]])
  assert.deepEqual(['Alaska', 'Vermont', 'Idaho', 'Ohio', 'Pennsylvania'].map((input) => grade(6, input)),
    [['Alaska', 10], ['Vermont', 30], ['Idaho', 60], ['Ohio', 85], ['Pennsylvania', 85]])
})

test('near misses and answers to other prompts are rejected', () => {
  for (const [round, input] of [
    [3, 'Pangaea'], [3, 'America'], [3, 'Zealandia'],
    [4, 'Jester'], [4, 'Checker'],
    [5, 'Hydrogen'], [5, 'Oxygen'], [5, 'Nitrogen'],
    [6, 'Texas'], [6, 'Wisconsin'], [6, 'Lake Erie'], [6, 'Ontario'],
    [6, 'Mars'],
  ]) {
    assert.deepEqual(grade(round, input), ['unknown', 0], `${input} for round ${round + 1}`)
  }
})
