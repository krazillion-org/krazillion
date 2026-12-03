import { buildSubmissionPack, refineSubmission } from './submission-generator.js'

// One worker owns a claim for longer than the model's request deadline.
const REQUEST_TIMEOUT = 75_000
const CLAIM_DURATION = 120_000

export async function processNextSubmission({ store, model, reportError = console.warn }) {
  const job = await store.claim(CLAIM_DURATION)
  if (!job) return false
  const signal = AbortSignal.timeout(REQUEST_TIMEOUT)
  let result
  try {
    const refined = await refineSubmission(job.idea, model, signal)
    signal.throwIfAborted()
    if (refined.decision === 'reject') {
      result = { status: 'rejected', reason: refined.reason }
    } else {
      if (!await store.setRefined(job, refined)) return true
      const publication = await buildSubmissionPack(job.id, refined, model, signal)
      signal.throwIfAborted()
      result = { status: 'ready', ...publication }
    }
  } catch (error) {
    reportError('Prompt submission generation failed', { id: job.id, errorType: error?.name })
    result = { status: 'failed', reason: 'Could not generate this round. Try submitting the topic again.' }
  }
  await store.finish(job, result)
  return true
}

export function startSubmissionWorker({ store, model, reportError = console.warn, pollMs = 1_000 }) {
  let stopped = false
  let timer
  let inFlight

  function tick() {
    inFlight = processNextSubmission({ store, model, reportError })
      .catch((error) => {
        reportError('Prompt submission worker could not reach its queue', { errorType: error?.name })
        return false
      })
      .then((worked) => {
        if (!stopped) {
          timer = setTimeout(tick, worked ? 0 : pollMs)
          timer.unref()
        }
      })
  }

  tick()
  return async function stop() {
    stopped = true
    clearTimeout(timer)
    await inFlight
  }
}
