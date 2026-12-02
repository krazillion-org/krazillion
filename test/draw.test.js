import assert from 'node:assert/strict'
import test from 'node:test'
import { drawRounds } from '../server/draw.js'

// 3 topics x 2 families x 3 prompts.
const pool = ['movies', 'music', 'books'].flatMap((topic) => ['a', 'b'].flatMap((family) =>
  [1, 2, 3].map((n) => ({ id: `${topic}-${family}-${n}`, topic, family: `${topic}-${family}` }))))
// A seeded pick, so every draw is reproducible.
const seeded = (seed) => (n) => {
  seed = (seed * 1_103_515_245 + 12_345) % 2 ** 31
  return seed % n
}

test('a draw never repeats a prompt, uses every family before repeating one, and spreads topics', () => {
  for (let seed = 1; seed <= 50; seed += 1) {
    const draw = drawRounds(pool, 9, seeded(seed))
    assert.equal(new Set(draw.map(({ id }) => id)).size, 9)
    assert.equal(new Set(draw.slice(0, 6).map(({ family }) => family)).size, 6, 'the first six use all six families')
    for (let i = 3; i <= 9; i += 3) {
      const counts = ['movies', 'music', 'books'].map((topic) => draw.slice(0, i).filter((round) => round.topic === topic).length)
      assert.deepEqual(counts, [i / 3, i / 3, i / 3], `topics are even after ${i} rounds`)
    }
  }
})

test('a draw from one family still fills the game, and asking for more than the pool returns the pool', () => {
  const one = pool.filter(({ family }) => family === 'music-a')
  assert.equal(drawRounds(one, 3, seeded(7)).length, 3)
  assert.equal(drawRounds(pool, 50, seeded(7)).length, pool.length)
})

test('prompts without a family or topic are a plain random sample', () => {
  const plain = Array.from({ length: 7 }, (_, i) => ({ id: `p${i}` }))
  const firsts = new Set(Array.from({ length: 40 }, (_, seed) => drawRounds(plain, 3, seeded(seed + 1))[0].id))
  assert.ok(firsts.size >= 5, `the first round varies (${[...firsts]})`)
})
