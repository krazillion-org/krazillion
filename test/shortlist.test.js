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

test('prepared vectors reject stale metadata and damaged payloads', async (t) => {
  const { mkdtempSync, rmSync, writeFileSync } = await import('node:fs')
  const { join } = await import('node:path')
  const { tmpdir } = await import('node:os')
  const { artifactPath, digest, dimensions, embeddingRows, encoderRevision, loadVectors, vectorBytes } = await import('../server/embeddings.js')
  const { largePack } = await import('./fixtures/large-pack.js')
  const directory = mkdtempSync(join(tmpdir(), 'krazillion-vectors-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const file = join(directory, 'pack.json')
  const pack = largePack(3)
  const rows = embeddingRows(pack).map(({ prompt, id, hash }) => ({ prompt, id, hash }))
  const bytes = Buffer.alloc(rows.length * vectorBytes)
  bytes.writeFloatLE(0.75, 0)
  const manifest = Buffer.from(`${JSON.stringify({
    pack: digest(JSON.stringify(pack)), encoder: encoderRevision, dimensions, rows, checksum: digest(bytes),
  })}\n`)
  const write = () => writeFileSync(artifactPath(file), Buffer.concat([manifest, bytes]))
  write()
  assert.equal(loadVectors(file, pack)[0], 0.75)
  assert.throws(() => loadVectors(file, { ...pack, version: 2 }), /does not match/)
  bytes[0] = 1
  write()
  assert.throws(() => loadVectors(file, pack), /damaged/)
})
