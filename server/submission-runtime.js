import pg from 'pg'
import { createSubmissionModel } from './submission-model.js'
import { createSubmissionStore } from './submission-store.js'
import { startSubmissionWorker } from './submission-worker.js'

export async function startSubmissionRuntime(env) {
  const {
    KRAZILLION_SUBMISSIONS_DATABASE_URL: connectionString,
    KRAZILLION_SUBMISSIONS_MODEL_URL: endpoint,
    KRAZILLION_SUBMISSIONS_MODEL_KEY: apiKey,
    KRAZILLION_SUBMISSIONS_MODEL: model,
  } = env
  const settings = [connectionString, endpoint, apiKey, model]
  if (settings.every((value) => !value)) return null
  if (settings.some((value) => !value)) throw new Error('Prompt submissions require all four KRAZILLION_SUBMISSIONS settings.')
  const url = new URL(endpoint)
  if (!['https:', 'http:'].includes(url.protocol)) throw new Error('A valid HTTP model endpoint is required.')
  if (url.protocol === 'http:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    throw new Error('Remote submission model endpoints require HTTPS.')
  }

  const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 5_000, query_timeout: 5_000 })
  pool.on('error', () => console.warn('Prompt submissions: idle database connection closed.'))
  try {
    const store = await createSubmissionStore(pool)
    const stop = startSubmissionWorker({ store, model: createSubmissionModel({ endpoint, apiKey, model }) })
    return {
      store,
      async close() {
        await stop()
        await pool.end()
      },
    }
  } catch (error) {
    await pool.end()
    throw error
  }
}
