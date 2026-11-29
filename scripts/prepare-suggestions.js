import { randomUUID } from 'node:crypto'
import { renameSync, rmSync, writeFileSync } from 'node:fs'
import { loadDemoPack } from '../server/demo-pack.js'
import { artifactPath, createEncoder, digest, dimensions, embeddingRows, encoderRevision, readArtifact, vectorBytes } from '../server/embeddings.js'

const [file] = process.argv.slice(2)
if (!file) throw new Error('Usage: npm run prepare:suggestions -- <pack-file>')
const pack = loadDemoPack(file)
const rows = embeddingRows(pack)
const output = artifactPath(file)
const vectors = Buffer.alloc(rows.length * vectorBytes)
const known = new Map()
try {
  const { manifest, bytes } = readArtifact(output)
  for (const [i, { hash }] of manifest.rows.entries()) known.set(hash, bytes.subarray(i * vectorBytes, (i + 1) * vectorBytes))
} catch (error) {
  if (error.code !== 'ENOENT') console.warn(`Regenerating vectors: ${error.message}`)
}

const missing = [...new Map(rows.filter(({ hash }) => !known.has(hash)).map((row) => [row.hash, row])).values()]
if (missing.length) {
  const encode = await createEncoder()
  for (let i = 0; i < missing.length; i += 32) {
    const batch = missing.slice(i, i + 32)
    const values = await encode(batch.map(({ text }) => text))
    if (values.length !== batch.length * dimensions) throw new Error('Unexpected model output dimensions')
    for (const [j, { hash }] of batch.entries()) {
      const bytes = Buffer.alloc(vectorBytes)
      for (let k = 0; k < dimensions; k++) bytes.writeFloatLE(values[j * dimensions + k], k * 4)
      known.set(hash, bytes)
    }
  }
}
for (const [i, { hash }] of rows.entries()) known.get(hash).copy(vectors, i * vectorBytes)
const manifest = {
  pack: digest(JSON.stringify(pack)), encoder: encoderRevision, dimensions,
  rows: rows.map(({ prompt, id, hash }) => ({ prompt, id, hash })), checksum: digest(vectors),
}
const temporary = `${output}.${randomUUID()}.tmp`
try {
  writeFileSync(temporary, Buffer.concat([Buffer.from(`${JSON.stringify(manifest)}\n`), vectors]))
  renameSync(temporary, output)
} finally {
  rmSync(temporary, { force: true })
}
console.log(`Prepared ${rows.length} rows, encoded ${missing.length} distinct records: ${output}`)
