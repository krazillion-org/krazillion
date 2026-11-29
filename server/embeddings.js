import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { env } from 'node:process'

const model = 'Xenova/all-MiniLM-L6-v2'
export const encoderRevision = `${model}@751bff37182d3f1213fa05d7196b954e230abad9:q8:mean:v1`
export const dimensions = 384
export const vectorBytes = dimensions * Float32Array.BYTES_PER_ELEMENT
export const digest = (input) => createHash('sha256').update(input).digest('hex')
export const artifactPath = (packFile) => `${packFile}.suggestions.bin`

const recordText = ({ name, aliases, description }) => [name, ...aliases, description].filter(Boolean).join('\n')
export const embeddingRows = (pack) => pack.prompts.flatMap(({ id: prompt, answers }) => answers.map((answer) => ({
  prompt, id: answer.id, text: recordText(answer), hash: digest(recordText(answer)),
})))

export async function createEncoder() {
  const { pipeline, env: modelEnv } = await import('@huggingface/transformers')
  if (env.KRAZILLION_MODEL_CACHE) modelEnv.cacheDir = env.KRAZILLION_MODEL_CACHE
  const encode = await pipeline('feature-extraction', model, {
    revision: encoderRevision.split(/[@:]/)[1], dtype: 'q8', device: 'cpu',
  })
  return async (texts) => (await encode(texts, { pooling: 'mean', normalize: true })).data
}

export function readArtifact(file) {
  const data = readFileSync(file)
  const separator = data.indexOf(10)
  if (separator < 0) throw new Error('Missing vector manifest')
  const manifest = JSON.parse(data.toString('utf8', 0, separator))
  const bytes = data.subarray(separator + 1)
  if (manifest.encoder !== encoderRevision || manifest.dimensions !== dimensions
      || !Array.isArray(manifest.rows) || bytes.length !== manifest.rows.length * vectorBytes
      || digest(bytes) !== manifest.checksum) throw new Error('Incompatible or damaged vector artifact')
  return { manifest, bytes }
}

export function loadVectors(file, pack) {
  const { manifest, bytes } = readArtifact(artifactPath(file))
  const rows = embeddingRows(pack).map(({ prompt, id, hash }) => ({ prompt, id, hash }))
  if (manifest.pack !== digest(JSON.stringify(pack)) || JSON.stringify(rows) !== JSON.stringify(manifest.rows)) {
    throw new Error('Vector manifest does not match this pack')
  }
  const values = new Float32Array(bytes.length / 4)
  for (let i = 0; i < values.length; i++) values[i] = bytes.readFloatLE(i * 4)
  return values
}
