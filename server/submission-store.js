import { randomUUID } from 'node:crypto'
import { validateIdea } from './submission-generator.js'

export async function createSubmissionStore(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS prompt_submissions (
      id uuid PRIMARY KEY,
      idea text NOT NULL,
      status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'running', 'ready', 'rejected', 'failed')),
      text text,
      inclusion_rule text,
      method text,
      tier_method text,
      reason text,
      pack jsonb,
      claim uuid,
      lease_until timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CHECK ((status = 'ready') = (pack IS NOT NULL))
    )
  `)

  async function first(sql, params) {
    const { rows } = await pool.query(sql, params)
    return rows[0] ?? null
  }

  return {
    submit(idea) {
      return first(`INSERT INTO prompt_submissions (id, idea) VALUES ($1, $2)
        RETURNING id, status`, [randomUUID(), validateIdea(idea)])
    },
    status(id) {
      return first('SELECT id, status, text, method, reason FROM prompt_submissions WHERE id = $1', [id])
    },
    async listReady() {
      const { rows } = await pool.query(`SELECT id, text, method FROM prompt_submissions
        WHERE status = 'ready' ORDER BY updated_at DESC, id`)
      return rows
    },
    async readyPack(id) {
      const row = await first("SELECT pack FROM prompt_submissions WHERE id = $1 AND status = 'ready'", [id])
      return row?.pack ?? null
    },
    claim(leaseMs) {
      return first(`
        WITH next AS (
          SELECT id FROM prompt_submissions
          WHERE status = 'pending' OR (status = 'running' AND lease_until <= now())
          ORDER BY created_at, id LIMIT 1 FOR UPDATE SKIP LOCKED
        )
        UPDATE prompt_submissions AS job
        SET status = 'running', claim = $1, lease_until = now() + $2::integer * interval '1 millisecond',
          text = NULL, inclusion_rule = NULL, updated_at = now()
        FROM next WHERE job.id = next.id
        RETURNING job.id, job.idea, job.claim
      `, [randomUUID(), leaseMs])
    },
    async setRefined({ id, claim }, { text, inclusionRule }) {
      const result = await pool.query(`
        UPDATE prompt_submissions SET text = $3, inclusion_rule = $4, updated_at = now()
        WHERE id = $1 AND claim = $2 AND lease_until > now()
      `, [id, claim, text, inclusionRule])
      return result.rowCount === 1
    },
    async finish({ id, claim }, { status, reason, pack, method, tierMethod }) {
      const result = await pool.query(`
        UPDATE prompt_submissions
        SET status = $3, reason = $4, pack = $5, method = $6, tier_method = $7,
          claim = NULL, lease_until = NULL, updated_at = now()
        WHERE id = $1 AND claim = $2 AND lease_until > now()
      `, [id, claim, status, reason, pack, method, tierMethod])
      return result.rowCount === 1
    },
  }
}
