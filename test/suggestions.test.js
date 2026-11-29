import assert from 'node:assert/strict'
import test from 'node:test'
import { createAppServer } from '../server/index.js'
import { prepareRounds } from '../server/demo-pack.js'
import { addPlayer, createRoom, start, submit } from '../server/room.js'
import { largePack } from './fixtures/large-pack.js'

test('spelling suggests only one canonical answer one edit away', () => {
  const [{ suggestSpelling }] = prepareRounds(largePack(3).prompts)
  for (const input of ['Mon Jelly', 'Moonx Jelly', 'M00n', 'Mooan Jelly', 'Mon oJelly']) {
    if (['M00n', 'Mon oJelly'].includes(input)) assert.equal(suggestSpelling(input), null)
    else assert.equal(suggestSpelling(input)?.name, 'Moon Jelly')
  }
  assert.equal(suggestSpelling('Moon Jelyl')?.name, 'Moon Jelly')
  assert.equal(suggestSpelling('Mooon')?.name, 'Moon Jelly')
  for (const input of ['Grab', 'Moo', ' ', 'MOONS']) assert.equal(suggestSpelling(input), null)
})

test('large prompts share immutable lookup and preserve independent scoring', () => {
  const pack = largePack()
  const heapBefore = process.memoryUsage().heapUsed
  const started = performance.now()
  const rounds = prepareRounds(pack.prompts)
  console.log(`10k lookup prepared in ${(performance.now() - started).toFixed(1)} ms; heap delta ${((process.memoryUsage().heapUsed - heapBefore) / 1048576).toFixed(1)} MiB`)
  const rooms = ['A', 'B'].map((code) => createRoom({ code, rounds, previewMs: 0 }))
  for (const room of rooms) {
    addPlayer(room, { id: 'a', name: 'Ada', icon: '🐙' })
    addPlayer(room, { id: 'b', name: 'Bo', icon: '🐠' })
    start(room, 0)
  }
  assert.strictEqual(rooms[0].rounds, rooms[1].rounds)
  assert(Object.isFrozen(rounds[0].answers.get('moon jelly')))
  assert.equal(submit(rooms[0], 'a', 0, 'moons', 1).grade.points, 60)
  assert.equal(rooms[1].players.get('a').points, 0)
  pack.prompts[0].answers[1].aliases.push(' MOONS ')
  assert.throws(() => createAppServer({ demoPack: pack }), /Ambiguous answer/)
})
