// The one-laptop proof: one host and two isolated phones play the three-round
// fixture through the real UI, sockets and clock at normal durations. The HTML
// report carries labelled screenshots and an expected-versus-observed table.
// Fixture: docs/plans/multiplayer-implementation.md, stage 5.

import { expect, test } from '@playwright/test'

const HOST = { viewport: { width: 1280, height: 800 } }
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true }
const BUZZER_WAIT = 35_000 // above the 3 s preview plus the 25 s answer window

test.setTimeout(150_000)

// Record every WebSocket frame a page receives, across reloads.
function recordFrames(page) {
  const frames = []
  page.on('websocket', (socket) => socket.on('framereceived', ({ payload }) => frames.push(String(payload))))
  return frames
}

const answerField = (page) => page.getByRole('textbox', { name: 'Your answer' })
const lane = (host, name) => host.getByRole('list', { name: 'Altitude chart' }).getByRole('listitem').filter({ hasText: name })

async function submitAnswer(page, text) {
  await answerField(page).fill(text)
  await page.getByRole('button', { name: 'Climb', exact: true }).click()
}

async function join(page, code, name, creature) {
  await page.goto(`/room.html?join=${code}`)
  await page.getByLabel('Your name').fill(name)
  await page.getByRole('radio', { name: creature }).check()
  await page.getByRole('button', { name: 'Join the climb' }).click()
  await expect(page.getByText('Waiting for the host to start the climb.')).toBeVisible()
}

test('one host and two phones play the fixture to 1,300 m and 900 m', async ({ browser }, testInfo) => {
  const contexts = await Promise.all([HOST, PHONE, PHONE].map((options) => browser.newContext(options)))
  const [host, ada, bo] = await Promise.all(contexts.map((context) => context.newPage()))
  const frames = { host: recordFrames(host), ada: recordFrames(ada), bo: recordFrames(bo) }
  const rows = []

  const snap = async (label, page) => testInfo.attach(label, { body: await page.screenshot(), contentType: 'image/png' })
  const record = (round, who, input, expected, observed) => {
    rows.push({ round, who, input, expected, observed })
    expect(observed, `${who} after round ${round}`).toBe(expected)
  }
  const phoneDepth = (page) => page.locator('#player-depth').textContent()
  const laneText = async (name) => (await lane(host, name).locator('.lane-name').textContent()).trim()
  // Fail if a phone ever receives the other player's name, or the host
  // receives answer text before the round has closed.
  const assertPrivate = (forbiddenOnHost = []) => {
    expect(frames.ada.join('\n'), 'Ada’s phone never hears about Bo').not.toContain('"Bo"')
    expect(frames.bo.join('\n'), 'Bo’s phone never hears about Ada').not.toContain('"Ada"')
    for (const text of forbiddenOnHost) {
      expect(frames.host.join('\n'), `host has not received “${text}”`).not.toContain(text)
    }
  }

  try {
    // ---------- lobby ----------
    await host.goto('/')
    await host.getByRole('link', { name: 'Host room' }).click()
    await expect(host.locator('#room-code')).toHaveText(/^[A-Z]{6}$/)
    const code = await host.locator('#room-code').textContent()
    await join(ada, code, 'Ada', '🐐')
    await join(bo, code, 'Bo', '🦙')
    await expect(host.locator('#roster').getByRole('listitem')).toHaveText(['🐐 Ada', '🦙 Bo'])
    // The fixture's expected depths need its prompts in order, and this proof
    // checks that a reveal holds for the host, so it turns auto-advance off.
    await host.getByRole('radio', { name: 'Pack order' }).check()
    await host.getByRole('switch', { name: 'Auto-advance' }).uncheck()
    await expect(ada.locator('#settings-summary')).toHaveText('Starter pack · 3 rounds · 25 s to answer · host moves on')
    await host.getByRole('button', { name: 'Start the climb (2)' }).click()

    // ---------- round 1: early close after two lock-ins ----------
    for (const phone of [ada, bo]) await expect(answerField(phone)).toBeVisible({ timeout: 6_000 })
    await submitAnswer(ada, 'Pluto')
    await expect(ada.getByText('“Pluto” isn’t on the list. Try another.')).toBeVisible()
    await submitAnswer(ada, 'Mras')
    const correction = ada.getByRole('button', { name: 'Use Mars', exact: true })
    await expect(correction).toBeVisible()
    await expect(answerField(ada)).toHaveValue('Mras')
    assertPrivate(['Mras', 'Mars'])
    expect(frames.bo.join('')).not.toContain('Mars')
    await correction.click()
    await expect(ada.getByText('Locked in: Mars')).toBeVisible()
    await answerField(bo).fill('Ven') // Bo is still typing

    await expect(lane(host, 'Ada').locator('.lane-name')).toHaveText('Ada · 100 m ✓')
    await expect(lane(host, 'Bo').locator('.lane-name')).toHaveText('Bo · 0 m')
    await expect(host.getByText('1 of 2 locked in')).toBeVisible()
    await expect(answerField(bo)).toBeEditable()
    await expect(phoneDepth(ada)).resolves.toBe('100 m')
    await expect(phoneDepth(bo)).resolves.toBe('0 m')
    await expect(host.locator('.diver-answer:visible')).toHaveCount(0)
    await expect(host.locator('#chart')).not.toContainText(/Mars|Pluto|Ven/)
    assertPrivate(['Mars', 'Pluto', 'Ven'])
    await snap('1 · live host chart: Ada locked at 100 m, Bo still typing, no answers shown', host)
    await snap('1 · Ada’s phone at the same moment', ada)
    await snap('1 · Bo’s phone at the same moment', bo)

    await submitAnswer(bo, 'Venus')
    await expect(host.getByRole('button', { name: 'Next prompt' })).toBeVisible()
    await expect(lane(host, 'Ada').locator('.diver-answer strong')).toHaveText('Mars')
    await expect(lane(host, 'Bo').locator('.diver-answer strong')).toHaveText('Venus')
    record(1, 'Ada', 'Pluto, then Mars', 'Ada · 100 m', await laneText('Ada'))
    record(1, 'Bo', 'Venus', 'Bo · 300 m', await laneText('Bo'))
    await snap('1 · host reveal after both locked in early', host)

    // The reveal holds until the host advances.
    await host.waitForTimeout(2_000)
    await expect(host.getByRole('button', { name: 'Next prompt' })).toBeVisible()
    await expect(answerField(ada)).toBeHidden()
    await host.getByRole('button', { name: 'Next prompt' }).click()

    // ---------- round 2: the buzzer grades drafts left in the box ----------
    await expect(ada.getByRole('heading', { name: 'Name one of Earth’s five oceans' })).toBeVisible()
    for (const phone of [ada, bo]) await expect(answerField(phone)).toBeVisible({ timeout: 6_000 })
    const answersOpened = Date.now()
    await answerField(ada).fill('Antarctic Ocean')
    await answerField(bo).fill('Atlantis')
    await expect(host.getByText('0 of 2 locked in')).toBeVisible()
    await expect(host.getByText('Answers revealed.')).toBeVisible({ timeout: BUZZER_WAIT })
    const closedAfter = Date.now() - answersOpened
    expect(closedAfter, 'round 2 closed by the 25 s buzzer, not earlier').toBeGreaterThan(22_000)
    await expect(lane(host, 'Ada').locator('.diver-answer strong')).toHaveText('Southern')
    await expect(lane(host, 'Bo').locator('.diver-answer strong')).toHaveText('“Atlantis”')
    await expect(lane(host, 'Bo').locator('.diver-answer small')).toHaveText('not on the list')
    await expect(ada.locator('#reveal-title')).toHaveText('Summit')
    await expect(ada.locator('#reveal-answer')).toHaveText('“Southern”')
    await expect(ada.locator('#reveal-points')).toHaveText('+60 pts')
    await expect(bo.locator('#reveal-title')).toHaveText('No foothold')
    await expect(bo.locator('#reveal-answer')).toHaveText('“Atlantis” isn’t on the list')
    record(2, 'Ada', 'Antarctic Ocean (left in box)', 'Ada · 700 m', await laneText('Ada'))
    record(2, 'Bo', 'Atlantis (left in box)', 'Bo · 300 m', await laneText('Bo'))
    record(2, 'Ada phone', '—', '700 m', await phoneDepth(ada))
    record(2, 'Bo phone', '—', '300 m', await phoneDepth(bo))
    await snap(`2 · buzzer reveal, closed ${Math.round(closedAfter / 1_000)} s after entry opened`, host)
    await snap('2 · Bo’s phone after the buzzer', bo)
    assertPrivate()

    // ---------- round 3: Bo reloads and reclaims his seat ----------
    await host.getByRole('button', { name: 'Next prompt' }).click()
    for (const phone of [ada, bo]) await expect(answerField(phone)).toBeVisible({ timeout: 6_000 })
    await submitAnswer(ada, 'Huron')
    await expect(ada.getByText('Locked in: Huron')).toBeVisible()
    await bo.reload()
    await expect(answerField(bo)).toBeVisible()
    await expect(phoneDepth(bo)).resolves.toBe('300 m')
    await expect(host.getByRole('list', { name: 'Altitude chart' }).getByRole('listitem')).toHaveCount(2)
    await submitAnswer(bo, 'Lake Huron')
    await expect(host.getByRole('button', { name: 'Show results' })).toBeVisible()
    await expect(lane(host, 'Bo').locator('.diver-answer strong')).toHaveText('Huron')
    record(3, 'Ada', 'Huron', 'Ada · 1,300 m', await laneText('Ada'))
    record(3, 'Bo', 'reload, then Lake Huron', 'Bo · 900 m', await laneText('Bo'))

    // Results wait for the host too.
    await host.waitForTimeout(1_000)
    await expect(host.getByRole('heading', { name: 'Summit push complete' })).toBeHidden()
    await host.getByRole('button', { name: 'Show results' }).click()

    // ---------- results ----------
    const standings = host.locator('#standings li')
    await expect(standings).toHaveCount(2)
    record('final', 'host standings', '—', '1st 🐐 Ada 1,300 m | 2nd 🦙 Bo 900 m',
      (await standings.allInnerTexts()).map((text) => text.replace(/\s+/g, ' ').trim()).join(' | '))
    record('final', 'Ada phone', '—', '1st place · 1,300 m',
      `${await ada.locator('#final-rank').textContent()} · ${await ada.locator('#final-depth').textContent()}`)
    record('final', 'Bo phone', '—', '2nd place · 900 m',
      `${await bo.locator('#final-rank').textContent()} · ${await bo.locator('#final-depth').textContent()}`)
    await snap('final · host podium and standings', host)
    await snap('final · Ada’s phone', ada)
    await snap('final · Bo’s phone', bo)
    assertPrivate()
  } finally {
    const table = [
      '| Round | Who | Input | Expected | Observed | |',
      '| --- | --- | --- | --- | --- | --- |',
      ...rows.map(({ round, who, input, expected, observed }) =>
        `| ${round} | ${who} | ${input} | ${expected} | ${observed} | ${expected === observed ? '✓' : '✗'} |`),
    ].join('\n')
    await testInfo.attach('fixture: expected vs observed', { body: table, contentType: 'text/markdown' })
    await Promise.all(contexts.map((context) => context.close()))
  }
})
