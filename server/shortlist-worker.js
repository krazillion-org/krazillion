import { parentPort, workerData } from 'node:worker_threads'
import { normalizeAnswer } from '../src/game.js'
import { createEncoder, dimensions } from './embeddings.js'
import { prepareShortlist } from './shortlist.js'

let offset = 0
const prompts = new Map(workerData.prompts.map(({ id, answers }) => {
  const size = answers.length * dimensions
  const vectorSlice = workerData.vectors.subarray(offset, offset + size)
  offset += size
  return [id, prepareShortlist(answers, vectorSlice, dimensions)]
}))
const encode = await createEncoder()
parentPort.postMessage({ ready: true })

// Serialize inference inside the worker. The caller allows only one outstanding job.
parentPort.on('message', async ({ promptId, guess }) => {
  try {
    const vector = await encode([normalizeAnswer(guess)])
    parentPort.postMessage({ ids: prompts.get(promptId)(guess, vector) })
  } catch (error) {
    parentPort.postMessage({ error: error.message })
  }
})
