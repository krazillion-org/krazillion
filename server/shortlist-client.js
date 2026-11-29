import { Worker } from 'node:worker_threads'

export function startShortlist(pack, vectors) {
  const worker = new Worker(new URL('./shortlist-worker.js', import.meta.url), {
    workerData: { prompts: pack.prompts, vectors },
  })
  worker.unref()
  let pending
  let tail = Promise.resolve()
  let queued = 0
  let stopped = false
  let readyResolve
  let readyReject
  const ready = new Promise((resolve, reject) => {
    readyResolve = resolve
    readyReject = reject
  })
  ready.catch(() => {}) // The app can fall back even if nobody asked for a shortlist.
  worker.on('message', (message) => {
    if (message.ready) return readyResolve()
    const job = pending
    pending = undefined
    if (message.error) job?.reject(new Error(message.error))
    else job?.resolve(message.ids)
  })
  const fail = (error) => {
    stopped = true
    readyReject(error)
    pending?.reject(error)
    pending = undefined
  }
  worker.on('error', fail)
  worker.on('exit', (code) => fail(new Error(`Shortlist worker exited (${code})`)))
  return {
    ready,
    retrieve(promptId, guess, signal) {
      if (queued >= 8) return Promise.resolve([])
      queued++
      const result = tail.then(async () => {
        await ready
        signal?.throwIfAborted()
        if (stopped) return []
        return new Promise((resolve, reject) => {
          pending = { resolve, reject }
          worker.postMessage({ promptId, guess })
        })
      })
      tail = result.catch(() => {}).finally(() => { queued-- })
      return result
    },
    close: () => worker.terminate(),
  }
}
