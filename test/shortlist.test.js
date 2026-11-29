import assert from 'node:assert/strict'
import test from 'node:test'
import { prepareShortlist } from '../server/shortlist.js'

test('shortlists rank by vector and best matching alias, break ties by ID and isolate prompts', () => {
  const records = Array.from({ length: 15 }, (_, i) => ({
    id: String(i).padStart(2, '0'), name: 'Specimen', aliases: [],
  })).reverse()
  records[0].aliases = ['First Example', 'Second Example']
  const vectors = new Float32Array(15).fill(1)
  vectors[2] = 2
  const lookup = prepareShortlist(records, vectors, 1)
  assert.deepEqual(lookup('Example', [1]), ['12', '00', '01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '14'])
  assert.deepEqual(lookup('ZZZ', [1]), ['12', '00', '01', '02', '03', '04', '05', '06', '07', '08', '09', '10'])
  assert.deepEqual(prepareShortlist([{ id: 'other', name: 'Other', aliases: [] }], [1], 1)('Example', [1]), ['other'])
})
