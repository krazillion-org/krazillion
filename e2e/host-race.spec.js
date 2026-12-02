// The host's 3D race (docs/plans/mountain-theme.md, phase 2): the host page
// mounts a WebGL canvas with a 2D ranking beside it, ?chart=2d and a failed
// WebGL start show the 2D chart, and phones never download `three`.

import { expect, test } from '@playwright/test'

const HOST = { viewport: { width: 1280, height: 800 } }
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true }
const LAZY_CHUNK = /\/assets\/(three|host-scene)-[\w-]+\.js$/

test.setTimeout(90_000)

async function join(page, code, name, creature) {
  await page.goto(`/room.html?join=${code}`)
  await page.getByLabel('Your name').fill(name)
  await page.getByRole('radio', { name: creature }).check()
  await page.getByRole('button', { name: 'Join the climb' }).click()
  await expect(page.getByText('Waiting for the host to start the climb.')).toBeVisible()
}

async function lockIn(page, text) {
  const field = page.getByRole('textbox', { name: 'Your answer' })
  await expect(field).toBeVisible({ timeout: 10_000 })
  await field.fill(text)
  await page.getByRole('button', { name: 'Climb', exact: true }).click()
}

// A host and two phones in a one-round game, with every request and console
// problem recorded. `hostUrl` picks the chart mode.
async function openGame(browser, hostUrl, initHost) {
  const contexts = await Promise.all([HOST, PHONE, PHONE].map((options) => browser.newContext(options)))
  const [host, ada, bo] = await Promise.all(contexts.map((context) => context.newPage()))
  if (initHost) await host.addInitScript(initHost)
  const requests = { host: [], ada: [], bo: [] }
  const problems = { host: [], warnings: [] }
  for (const [name, page] of Object.entries({ host, ada, bo })) page.on('request', (request) => requests[name].push(request.url()))
  host.on('console', (message) => {
    if (message.type() === 'error') problems.host.push(message.text())
    if (message.type() === 'warning') problems.warnings.push(message.text())
  })
  host.on('pageerror', (error) => problems.host.push(String(error)))

  await host.goto(hostUrl)
  await expect(host.locator('#room-code')).toHaveText(/^[A-Z]{6}$/)
  const code = await host.locator('#room-code').textContent()
  await join(ada, code, 'Ada', '🐐')
  await join(bo, code, 'Bo', '🦙')
  await host.getByRole('radio', { name: 'Pack order' }).check()
  await host.getByRole('switch', { name: 'Auto-advance' }).uncheck()
  for (const _ of [1, 2]) await host.getByRole('button', { name: 'Fewer rounds' }).click()
  await expect(host.locator('#setting-rounds')).toHaveText('1')
  await host.getByRole('button', { name: 'Start the climb (2)' }).click()
  return { contexts, host, ada, bo, requests, problems, close: () => Promise.all(contexts.map((context) => context.close())) }
}

const rankingRow = (host, name) => host.getByRole('list', { name: 'Ranking' }).getByRole('listitem').filter({ hasText: name })

test('the host sees the 3D race and the ranking, and phones never load three', async ({ browser }, testInfo) => {
  const game = await openGame(browser, '/room.html?host')
  const { host, ada, bo, requests, problems } = game
  const snap = async (label) => testInfo.attach(label, { body: await host.screenshot(), contentType: 'image/png' })

  // A WebGL canvas mounts on the round screen, and the lane chart is hidden.
  const canvas = host.locator('#stage-slot-round canvas.stage-canvas')
  await expect(canvas).toBeVisible({ timeout: 10_000 })
  await expect(host.locator('#room')).toHaveAttribute('data-chart', '3d')
  expect(await canvas.evaluate((element) => Boolean(element.getContext('webgl2') ?? element.getContext('webgl')))).toBe(true)
  const box = await canvas.boundingBox()
  expect(box.width).toBeGreaterThan(600)
  expect(box.height).toBeGreaterThan(400)
  await expect(host.getByRole('list', { name: 'Altitude chart' })).toHaveCSS('clip-path', 'inset(50%)')

  // The ranking lists everyone, with a lock-in shown at once.
  await lockIn(ada, 'Mars')
  await expect(rankingRow(host, 'Ada').locator('.ranking-depth')).toHaveText('100 m')
  await expect(rankingRow(host, 'Ada').locator('.ranking-rank')).toHaveText('1st')
  await expect(rankingRow(host, 'Ada')).toContainText('✓')
  await expect(rankingRow(host, 'Bo').locator('.ranking-depth')).toHaveText('0 m')
  await expect(host.locator('.ranking-answer')).toHaveCount(0)
  await expect(host.getByText('1 of 2 locked in')).toBeVisible()
  // The hidden chart still renders, for screen readers and the browser proof.
  await expect(host.getByRole('list', { name: 'Altitude chart' }).getByRole('listitem').filter({ hasText: 'Ada' })
    .locator('.lane-name')).toHaveText('Ada · 100 m ✓')
  await snap('answer · 3D race with Ada locked in')

  // At the reveal the ranking re-orders and shows each answer with its tier.
  await lockIn(bo, 'Venus')
  await expect(host.getByRole('button', { name: 'Show results' })).toBeVisible()
  await expect(host.getByRole('list', { name: 'Ranking' }).getByRole('listitem')).toHaveCount(2)
  await expect(host.getByRole('list', { name: 'Ranking' }).locator('.ranking-name')).toHaveText(['Bo', 'Ada'])
  await expect(rankingRow(host, 'Bo').locator('.ranking-depth')).toHaveText('300 m')
  await expect(rankingRow(host, 'Bo').locator('.ranking-answer strong')).toHaveText('Venus')
  await expect(rankingRow(host, 'Bo').locator('.ranking-answer')).toHaveAttribute('data-tier', 'schooler')
  await expect(rankingRow(host, 'Ada').locator('.ranking-answer strong')).toHaveText('Mars')
  await expect(rankingRow(host, 'Ada').locator('.ranking-answer small')).toHaveText('Base camp +10')
  await expect(host.locator('#tier-legend')).toBeVisible()
  await host.waitForTimeout(1_500) // let the climb finish
  await snap('reveal · answers on the ranking and above the climbers')

  // The same canvas follows the game onto the results, beside the podium.
  await host.getByRole('button', { name: 'Show results' }).click()
  await expect(host.locator('#standings li')).toHaveCount(2)
  await expect(host.locator('#stage-slot-results canvas.stage-canvas')).toBeVisible()
  await host.waitForTimeout(3_000) // the camera rises to the summit
  await snap('results · the podium on the summit')

  expect(problems.host, 'no console errors on the host').toEqual([])
  expect(problems.warnings.filter((text) => text.includes('3D race'))).toEqual([])
  expect(requests.host.some((url) => /\/assets\/three-[\w-]+\.js$/.test(url)), 'the host loads the three chunk').toBe(true)
  for (const phone of ['ada', 'bo']) {
    expect(requests[phone].filter((url) => LAZY_CHUNK.test(url)), `${phone}’s phone never requests it`).toEqual([])
  }
  await game.close()
})

test('?chart=2d shows the 2D chart and never loads three', async ({ browser }) => {
  const game = await openGame(browser, '/room.html?host&chart=2d')
  const { host, ada, requests } = game
  await expect(host.getByRole('list', { name: 'Altitude chart' })).toBeVisible({ timeout: 10_000 })
  await expect(host.locator('#room')).toHaveAttribute('data-chart', '2d')
  await lockIn(ada, 'Mars')
  await expect(host.getByRole('list', { name: 'Altitude chart' }).getByRole('listitem').filter({ hasText: 'Ada' })
    .locator('.lane-name')).toHaveText('Ada · 100 m ✓')
  await expect(host.locator('canvas')).toHaveCount(0)
  await expect(host.getByRole('list', { name: 'Ranking' })).toBeHidden()
  expect(requests.host.filter((url) => LAZY_CHUNK.test(url))).toEqual([])
  expect(game.problems.host).toEqual([])
  await game.close()
})

test('the host falls back to the 2D chart when WebGL can’t start', async ({ browser }) => {
  const game = await openGame(browser, '/room.html?host', () => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      return /webgl/.test(type) ? null : getContext.call(this, type, ...rest)
    }
  })
  const { host, ada, problems } = game
  await expect(host.locator('#room')).toHaveAttribute('data-chart', '2d', { timeout: 10_000 })
  await expect(host.getByRole('list', { name: 'Altitude chart' })).toBeVisible()
  await lockIn(ada, 'Mars')
  await expect(host.getByRole('list', { name: 'Altitude chart' }).getByRole('listitem').filter({ hasText: 'Ada' })
    .locator('.lane-name')).toHaveText('Ada · 100 m ✓')
  await expect(host.locator('canvas')).toHaveCount(0)
  expect(problems.warnings.some((text) => text.includes('The 3D race is unavailable'))).toBe(true)
  // three reports the failed context itself before room.js falls back.
  expect(problems.host.filter((text) => !text.startsWith('THREE.WebGLRenderer'))).toEqual([])
  await game.close()
})

test('the host falls back to the 2D chart when the running scene throws', async ({ browser }) => {
  const game = await openGame(browser, '/room.html?host')
  const { host, ada, problems } = game
  await expect(host.locator('#stage canvas')).toBeVisible({ timeout: 10_000 })
  // Break drawing from now on, as a driver bug or lost GPU might.
  await host.evaluate(() => {
    for (const type of [WebGL2RenderingContext, WebGLRenderingContext]) {
      type.prototype.drawArrays = () => { throw new Error('test: drawing failed') }
      type.prototype.drawElements = () => { throw new Error('test: drawing failed') }
    }
  })
  await expect(host.locator('#room')).toHaveAttribute('data-chart', '2d')
  await expect(host.locator('canvas')).toHaveCount(0)
  await lockIn(ada, 'Mars')
  await expect(host.getByRole('list', { name: 'Altitude chart' }).getByRole('listitem').filter({ hasText: 'Ada' })
    .locator('.lane-name')).toHaveText('Ada · 100 m ✓')
  await expect(host.getByRole('list', { name: 'Altitude chart' })).toBeVisible()
  expect(problems.warnings.some((text) => text.includes('The 3D race is unavailable'))).toBe(true)
  expect(problems.host).toEqual([])
  await game.close()
})
