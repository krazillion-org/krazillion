import { submissionLabels } from './submission-metadata.js'

const form = document.getElementById('submission-form')
const generate = form.querySelector('button')
const result = document.getElementById('submission-result')
const status = document.getElementById('submission-status')
const question = document.getElementById('submission-question')
const host = document.getElementById('submission-host')
const storageKey = 'krazillion-submission'
let jobId = sessionStorage.getItem(storageKey)
let poll

function show(message, text = '', ready = false) {
  result.hidden = false
  question.textContent = text
  question.hidden = !text
  status.textContent = message
  host.hidden = !ready
  if (ready) host.href = `/room.html?host&prompt=${encodeURIComponent(jobId)}`
}

async function request(path, init) {
  const response = await fetch(`/api/submissions${path}`, { ...init, cache: 'no-store' })
  const value = await response.json()
  if (!response.ok) throw new Error(value.error, { cause: response.status })
  return value
}

async function track(id) {
  try {
    const job = await request(`/${encodeURIComponent(id)}`)
    if (id !== jobId) return
    const waiting = ['pending', 'running'].includes(job.status)
    generate.disabled = waiting
    if (waiting) {
      show(job.text ? 'Building the answer bank…' : 'Preparing your prompt…', job.text)
      poll = setTimeout(() => void track(id), 1_500)
    } else if (job.status === 'ready') {
      show(`${submissionLabels[job.method]} · Ready to play`, job.text, true)
    } else {
      show(job.reason, job.text)
    }
  } catch (error) {
    if (id !== jobId) return
    generate.disabled = false
    if (error.cause === 404) {
      sessionStorage.removeItem(storageKey)
      jobId = null
      show('That submission could not be found. Try submitting a topic.')
      return
    }
    show('Could not check progress. Retrying…', question.textContent)
    poll = setTimeout(() => void track(id), 3_000)
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  const input = new FormData(form).get('idea').trim()
  if (!input) return show('Enter a topic before submitting.')
  clearTimeout(poll)
  jobId = null
  generate.disabled = true
  show('Submitting your topic…')
  try {
    const { id } = await request('', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idea: input }),
    })
    sessionStorage.setItem(storageKey, id)
    jobId = id
    void track(id)
  } catch (error) {
    show(error.cause ? error.message : 'Could not submit your topic. Try again.')
    generate.disabled = false
  }
})

if (jobId) {
  generate.disabled = true
  show('Checking your submission…')
  void track(jobId)
}
