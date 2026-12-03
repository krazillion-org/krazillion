import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { expect, test } from '@playwright/test'
import pg from 'pg'
import { createAppServer } from '../server/index.js'
import { startSubmissionRuntime } from '../server/submission-runtime.js'

const connectionString = process.env.TEST_SUBMISSIONS_DATABASE_URL
const planetQuestion = 'Name a planet in our solar system'
const codingQuestion = 'Name a programming language.'

test('a phone submits and a separate host plays a newly published prompt', async ({ browser }) => {
  test.skip(!connectionString, 'Set TEST_SUBMISSIONS_DATABASE_URL to exercise the browser flow with Postgres.')
  test.setTimeout(60_000)
  const schema = `submission_e2e_${randomUUID().replaceAll('-', '')}`
  const database = new URL(connectionString)
  database.searchParams.set('options', `-c search_path=${schema}`)
  const admin = new pg.Pool({ connectionString })
  let generationCalls = 0
  const model = createServer(async (request, response) => {
    const chunks = []
    for await (const chunk of request) chunks.push(chunk)
    const { messages, response_format: format } = JSON.parse(Buffer.concat(chunks).toString())
    if (format?.type !== 'json_object') return response.writeHead(400).end()
    const { idea, text } = JSON.parse(messages[1].content)
    let result
    if (idea === 'planets') {
      result = { decision: 'playable', text: planetQuestion, inclusionRule: 'Eight planets', source: 'solar-system-planets' }
    } else if (idea === 'coding languages') {
      result = { decision: 'playable', text: codingQuestion, inclusionRule: 'Programming languages', source: null }
    } else if (text === codingQuestion) {
      generationCalls += 1
      result = { answers: [
        { name: 'JavaScript', aliases: ['JS'], tier: 'plankton' },
        { name: 'Rust', aliases: [], tier: 'schooler' },
        { name: 'C', aliases: [], tier: 'rare' },
        { name: 'Erlang', aliases: [], tier: 'deep-cut' },
      ] }
    } else {
      result = { decision: 'reject', reason: 'Try a topic with real, checkable answers.' }
    }
    response.setHeader('Content-Type', 'application/json')
    response.end(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(result) } }] }))
  })
  let app
  let runtime
  const contexts = []
  try {
    await admin.query(`CREATE SCHEMA ${schema}`)
    await new Promise((resolve) => model.listen(0, '127.0.0.1', resolve))
    runtime = await startSubmissionRuntime({
      KRAZILLION_SUBMISSIONS_DATABASE_URL: database.href,
      KRAZILLION_SUBMISSIONS_MODEL_URL: `http://127.0.0.1:${model.address().port}/chat/completions`,
      KRAZILLION_SUBMISSIONS_MODEL_KEY: 'fixture-key',
      KRAZILLION_SUBMISSIONS_MODEL: 'fixture-model',
    })
    app = createAppServer({ submissions: runtime.store, previewMs: 150 })
    const address = `http://127.0.0.1:${await app.listen(0, '127.0.0.1')}`
    contexts.push(await browser.newContext({ baseURL: address }))
    for (let i = 0; i < 2; i += 1) {
      contexts.push(await browser.newContext({ baseURL: address, viewport: { width: 390, height: 844 }, hasTouch: true }))
    }
    const [host, submitter, guest] = await Promise.all(contexts.map((context) => context.newPage()))

    await host.goto('/room.html?host&chart=2d')
    await expect(host.locator('#room-code')).toHaveText(/^[A-Z]{6}$/)
    const code = await host.locator('#room-code').textContent()
    await host.getByText('Player-submitted prompts', { exact: true }).click()
    await expect(host.getByText('No prompts are ready yet.')).toBeVisible()
    await submitter.goto('/')
    await submitter.getByRole('link', { name: 'Submit a prompt' }).click()
    const submitIdea = async (idea) => {
      await submitter.getByLabel('What should players name?').fill(idea)
      const posted = submitter.waitForResponse((response) => response.request().method() === 'POST')
      await submitter.getByRole('button', { name: 'Generate prompt' }).click()
      return (await posted).json()
    }

    const { id } = await submitIdea('planets')
    await expect(submitter.getByText('Preparing your prompt…')).toBeVisible()
    await expect.poll(() => submitter.evaluate(() => sessionStorage.getItem('krazillion-submission'))).toBe(id)
    await submitter.reload()
    await expect(submitter.getByText('Source-backed · Ready to play')).toBeVisible()
    await expect(submitter.getByRole('link', { name: 'Host a room' })).toHaveAttribute('href', `/room.html?host&prompt=${id}`)
    const sourceOption = host.getByRole('option', { name: `${planetQuestion} · Source-backed` })
    await expect(sourceOption).toBeAttached({ timeout: 8_000 })
    await host.getByLabel('Ready prompts').selectOption(id)
    await host.getByRole('button', { name: 'Use this prompt' }).click()
    const selectedPack = host.getByLabel('Pack', { exact: true })
    await expect(selectedPack).toHaveValue(`community-${id}`)
    await expect(host.locator('#setting-rounds')).toHaveText('1')

    await submitIdea('asdf qqq')
    await expect(submitter.getByText('Try a topic with real, checkable answers.')).toBeVisible()
    expect(generationCalls).toBe(0)
    const { id: codingId } = await submitIdea('coding languages')
    await expect(submitter.getByText('AI-generated · Ready to play')).toBeVisible()
    expect(generationCalls).toBe(1)
    await expect(host.getByRole('option', { name: `${codingQuestion} · AI-generated` })).toBeAttached({ timeout: 8_000 })
    const ready = await (await host.request.get('/api/submissions')).json()
    expect(ready).toHaveLength(2)
    expect(ready.every((item) => Object.keys(item).length === 3)).toBe(true)
    await expect(selectedPack).toHaveValue(`community-${id}`)
    await host.getByLabel('Ready prompts').selectOption(codingId)
    await host.getByRole('button', { name: 'Use this prompt' }).click()
    await expect(selectedPack).toHaveValue(`community-${codingId}`)

    const join = async (roomCode, question) => {
      for (const [page, name, creature] of [[submitter, 'Ada', '🐐'], [guest, 'Bo', '🦙']]) {
        await page.goto(`/room.html?join=${roomCode}`)
        await page.getByLabel('Your name').fill(name)
        await page.getByRole('radio', { name: creature }).check()
        await page.getByRole('button', { name: 'Join the climb' }).click()
        await expect(page.locator('#settings-summary')).toContainText(question)
      }
    }
    await join(code, codingQuestion)
    await host.getByRole('switch', { name: 'Auto-advance' }).uncheck()
    await host.getByRole('button', { name: 'Start the climb (2)' }).click()
    const answer = async (page, value) => {
      await page.getByRole('textbox', { name: 'Your answer' }).fill(value)
      await page.getByRole('button', { name: 'Climb', exact: true }).click()
    }
    await expect(submitter.getByRole('heading', { name: codingQuestion })).toBeVisible()
    const queued = await host.request.post('/api/submissions', { data: { idea: 'planets' } })
    expect(queued.status()).toBe(202)
    const { id: concurrentId } = await queued.json()
    await expect.poll(async () => {
      const status = await host.request.get(`/api/submissions/${concurrentId}`)
      return (await status.json()).status
    }).toBe('ready')
    await expect(host.getByRole('heading', { name: codingQuestion })).toBeVisible()
    await answer(submitter, 'Unobtainium')
    await expect(submitter.getByText('“Unobtainium” isn’t on the list. Try another.')).toBeVisible()
    await answer(submitter, 'JS')
    await expect(submitter.getByText('Locked in: JavaScript')).toBeVisible()
    await answer(guest, 'Rust')
    await expect(host.getByText('Answers revealed.')).toBeVisible()
    await expect(submitter.locator('#player-depth')).toHaveText('100 m')
    await expect(guest.locator('#player-depth')).toHaveText('300 m')

    const sourceHost = await contexts[0].newPage()
    await sourceHost.goto(`/room.html?host&chart=2d&prompt=${id}`)
    await expect(sourceHost.locator('#room-code')).toHaveText(/^[A-Z]{6}$/)
    await expect(sourceHost.getByLabel('Ready prompts')).toHaveValue(id)
    await sourceHost.getByRole('button', { name: 'Use this prompt' }).click()
    await expect(sourceHost.getByLabel('Pack', { exact: true })).toHaveValue(`community-${id}`)
    await join(await sourceHost.locator('#room-code').textContent(), planetQuestion)
    await sourceHost.getByRole('switch', { name: 'Auto-advance' }).uncheck()
    await sourceHost.getByRole('button', { name: 'Start the climb (2)' }).click()
    await answer(submitter, 'Neptune')
    await answer(guest, 'Mars')
    await expect(sourceHost.getByText('Answers revealed.')).toBeVisible()
    await expect(submitter.locator('#player-depth')).toHaveText('850 m')
    await expect(guest.locator('#player-depth')).toHaveText('100 m')
  } finally {
    await Promise.all(contexts.map((context) => context.close()))
    await app?.close()
    await runtime?.close()
    await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`)
    await admin.end()
    await new Promise((resolve) => model.close(resolve))
  }
})
