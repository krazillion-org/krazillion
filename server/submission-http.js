import { validateIdea } from './submission-generator.js'

const ROOT = '/api/submissions'
export const isSubmissionId = (value) => typeof value === 'string'
  && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value)

function json(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(value))
}

async function readIdea(req) {
  let size = 0
  const chunks = []
  // Keep the request stream open long enough to deliver the error response.
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > 4096) return { error: 'The submission is too long.', status: 413 }
    chunks.push(chunk)
  }
  let value
  try {
    value = JSON.parse(Buffer.concat(chunks).toString()).idea
  } catch {
    return { error: 'Enter a topic to submit.', status: 400 }
  }
  try {
    return { idea: validateIdea(value) }
  } catch (error) {
    return { error: error.message, status: 400 }
  }
}

export function handleSubmissionRequest(req, res, store) {
  const pathname = req.url.split('?')[0]
  if (pathname !== ROOT && !pathname.startsWith(`${ROOT}/`)) return false
  void (async () => {
    if (!store) return json(res, 503, { error: 'Prompt submissions are unavailable right now.' })
    if (req.method === 'POST' && pathname === ROOT) {
      if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
        return json(res, 415, { error: 'Send the topic as JSON.' })
      }
      const { idea, error, status } = await readIdea(req)
      if (error) {
        req.resume()
        return json(res, status, { error })
      }
      return json(res, 202, await store.submit(idea))
    }
    if (req.method === 'GET' && pathname === ROOT) return json(res, 200, await store.listReady())
    const id = pathname.slice(ROOT.length + 1)
    if (req.method === 'GET' && isSubmissionId(id)) {
      const status = await store.status(id)
      if (status) return json(res, 200, status)
    }
    return json(res, 404, { error: 'Submission not found.' })
  })().catch(() => {
    if (!res.destroyed) json(res, 503, { error: 'Prompt submissions are temporarily unavailable. Try again.' })
  })
  return true
}
