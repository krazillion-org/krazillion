import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import pg from 'pg'
import { createSubmissionStore } from '../server/submission-store.js'
import { processNextSubmission } from '../server/submission-worker.js'

const connectionString = process.env.TEST_SUBMISSIONS_DATABASE_URL

test('the durable queue recovers interrupted work and publishes a pack only once', {
  skip: !connectionString && 'Set TEST_SUBMISSIONS_DATABASE_URL to exercise Postgres.',
}, async (t) => {
  const schema = `submission_test_${randomUUID().replaceAll('-', '')}`
  const admin = new pg.Pool({ connectionString })
  await admin.query(`CREATE SCHEMA ${schema}`)
  const setup = () => new pg.Pool({ connectionString, options: `-c search_path=${schema}` })
  const pool = setup()
  const restartedPool = setup()
  t.after(async () => {
    await Promise.all([pool.end(), restartedPool.end()])
    try {
      await admin.query(`DROP SCHEMA ${schema} CASCADE`)
    } finally {
      await admin.end()
    }
  })
  const store = await createSubmissionStore(pool)
  const { id, status } = await store.submit('planets')
  assert.equal(status, 'pending')

  const oldClaim = await store.claim(120_000)
  assert.equal(oldClaim.id, id)
  assert.equal(await store.claim(120_000), null)
  await pool.query("UPDATE prompt_submissions SET lease_until = now() - interval '1 second' WHERE id = $1", [id])

  const restarted = await createSubmissionStore(restartedPool)
  const model = {
    async refine({ idea }) {
      if (idea === 'nonsense') return { decision: 'reject', reason: 'Try naming a category such as planets.' }
      if (idea === 'provider outage') throw new Error('Fixture outage')
      return { decision: 'playable', source: 'solar-system-planets', inclusionRule: 'Eight planets' }
    },
    generate: async () => assert.fail('The source-backed and rejected jobs never generate answers.'),
  }
  const reportError = () => {}
  const run = () => processNextSubmission({ store: restarted, model, reportError })
  assert.equal(await run(), true)
  assert.equal(await store.finish(oldClaim, { status: 'failed', reason: 'Stale worker' }), false)
  assert.equal(await run(), false)
  const [ready] = await restarted.listReady()
  assert.deepEqual(ready, { id, text: 'Name a planet in our solar system', method: 'source-backed' })
  assert.deepEqual(await restarted.status(id), { ...ready, status: 'ready', reason: null })
  assert.equal((await restarted.readyPack(id)).prompts[0].answers.length, 8)

  const rejected = await restarted.submit('nonsense')
  const failed = await restarted.submit('provider outage')
  assert.deepEqual(await Promise.all([run(), run()]), [true, true])
  assert.equal((await restarted.status(rejected.id)).status, 'rejected')
  assert.equal((await restarted.status(failed.id)).status, 'failed')
  assert.deepEqual(await restarted.listReady(), [ready])
})
