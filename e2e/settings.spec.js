// Room settings and auto-advance through the real UI: the host picks the
// game in the lobby, players see a summary, and reveals move on by
// themselves, with Pause and Next for the host. See docs/plans/room-settings.md.

import { expect, test } from '@playwright/test'

const HOST = { viewport: { width: 1280, height: 800 } }
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true }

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

test('the host chooses the game, and reveals advance unless paused', async ({ browser }) => {
  const contexts = await Promise.all([HOST, PHONE, PHONE].map((options) => browser.newContext(options)))
  const [host, ada, bo] = await Promise.all(contexts.map((context) => context.newPage()))

  await host.goto('/room.html?host')
  await expect(host.locator('#room-code')).toHaveText(/^[A-Z]{6}$/)
  const code = await host.locator('#room-code').textContent()
  await join(ada, code, 'Ada', '🐐')

  // Defaults: the server's pack, shuffled, auto-advancing after 10 s.
  const summary = ada.locator('#settings-summary')
  await expect(summary).toHaveText('Starter pack · 3 rounds, shuffled · 25 s to answer · next prompt after 10 s')

  // Each change reaches the players at once. Rounds is a stepper bounded by
  // the pack's size; the other choices are button rows.
  const rounds = host.locator('#setting-rounds')
  await expect(host.getByRole('button', { name: 'More rounds' })).toBeDisabled()
  await host.getByRole('button', { name: 'Fewer rounds' }).click()
  await expect(rounds).toHaveText('2')
  await host.getByRole('radio', { name: 'Pack order' }).check()
  const group = (name) => host.getByRole('radiogroup', { name })
  await group('Answer time').getByRole('radio', { name: '15 s', exact: true }).check()
  await group('Reveal length').getByRole('radio', { name: '5 s', exact: true }).check()
  await expect(summary).toHaveText('Starter pack · 2 rounds · 15 s to answer · next prompt after 5 s')
  const auto = host.getByRole('switch', { name: 'Auto-advance' })
  await auto.uncheck()
  await expect(group('Reveal length').getByRole('radio', { name: '5 s', exact: true })).toBeDisabled()
  await expect(summary).toHaveText('Starter pack · 2 rounds · 15 s to answer · host moves on')
  await auto.check()

  // The pack list switches packs and resets rounds to the new pack's size.
  await host.getByLabel('Pack', { exact: true }).selectOption('classroom')
  await expect(rounds).toHaveText('7')
  await host.getByLabel('Pack', { exact: true }).selectOption('fixture')
  await host.getByRole('button', { name: 'Fewer rounds' }).click()
  await expect(summary).toHaveText('Starter pack · 2 rounds · 15 s to answer · next prompt after 5 s')

  await join(bo, code, 'Bo', '🦙')
  await host.getByRole('button', { name: 'Start the climb (2)' }).click()
  await expect(ada.getByText('Prompt 1 of 2')).toBeVisible()

  // Round 1 closes early, and the reveal counts down on every screen.
  await lockIn(ada, 'Mars')
  await lockIn(bo, 'Venus')
  await expect(host.locator('#clock-label')).toHaveText('Next prompt in')
  await expect(ada.locator('#clock-label')).toHaveText('Next prompt in')
  await expect(ada.getByText(/Next prompt soon\./)).toBeVisible()

  // Pause holds the reveal past its 5 s; players are told why.
  await host.getByRole('button', { name: 'Pause' }).click()
  await expect(ada.getByText(/Paused by the host\./)).toBeVisible()
  await expect(host.locator('#clock')).toBeHidden()
  await host.waitForTimeout(6_000)
  await expect(ada.getByText('Prompt 1 of 2')).toBeVisible()

  // Resume counts down again, and round 2 opens with no further clicks.
  await host.getByRole('button', { name: 'Resume' }).click()
  await expect(ada.getByText('Prompt 2 of 2')).toBeVisible({ timeout: 8_000 })

  // Next skips the last reveal's countdown straight to results.
  await lockIn(ada, 'Pacific')
  await lockIn(bo, 'Arctic')
  await host.getByRole('button', { name: 'Show results' }).click()
  await expect(ada.locator('#final-rank')).toHaveText(/place/)
  await expect(host.locator('#standings li')).toHaveCount(2)

  await Promise.all(contexts.map((context) => context.close()))
})
