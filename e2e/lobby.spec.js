import { expect, test } from '@playwright/test'
import { prompts } from '../src/prompts.js'

const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true }
const HOST = { viewport: { width: 1280, height: 800 } }
const FIXTURE_PROMPTS = prompts.map(({ text }) => text)

async function joinRoom(page, { code, name, creature }) {
  if (code) await page.getByRole('textbox', { name: 'Room code' }).fill(code)
  await page.getByLabel('Your name').fill(name)
  await page.getByRole('radio', { name: creature }).check()
  await page.getByRole('button', { name: 'Join the climb' }).click()
  await expect(page.getByText('Waiting for the host to start the climb.')).toBeVisible()
}

test('a host and two phones meet in the lobby and see the same first prompt', async ({ browser }) => {
  const contexts = await Promise.all([HOST, PHONE, PHONE].map((options) => browser.newContext(options)))
  const [host, ada, bo] = await Promise.all(contexts.map((context) => context.newPage()))

  // The host opens a room from the menu.
  await host.goto('/')
  await host.getByRole('link', { name: 'Host room' }).click()
  const codeText = host.locator('#room-code')
  await expect(codeText).toHaveText(/^[A-Z]{6}$/)
  const code = await codeText.textContent()
  await expect(host.getByRole('button', { name: /Waiting for climbers \(0\/2\)/ })).toBeDisabled()

  // Ada types the code from the menu's Join room screen.
  await ada.goto('/')
  await ada.getByRole('link', { name: 'Join room' }).click()
  await joinRoom(ada, { code, name: 'Ada', creature: '🐐' })

  // Bo follows the host's join link, which prefills the code.
  const link = await host.locator('#join-link').getAttribute('href')
  expect(link).toContain(`/room.html?join=${code}`)
  await bo.goto(link)
  await expect(bo.getByRole('textbox', { name: 'Room code' })).toHaveValue(code)
  // Ada's creature is greyed out for Bo, and the server refuses it anyway.
  await expect(bo.getByRole('radio', { name: '🐐' })).toBeDisabled()
  await joinRoom(bo, { name: 'Bo', creature: '🦙' })

  const roster = host.locator('#roster')
  await expect(roster.getByRole('listitem')).toHaveText(['🐐 Ada', '🦙 Bo'])
  for (const phone of [ada, bo]) await expect(phone.locator('#player-room-code')).toHaveText(code)

  // Starting shows the same read-only preview everywhere. The default order is
  // shuffled, so the first prompt is any one of the pack's.
  await host.getByRole('button', { name: 'Start the climb (2)' }).click()
  const prompt = host.locator('#prompt')
  await expect(host.getByText('Prompt 1 of 3')).toBeVisible()
  const first = await prompt.textContent()
  expect(FIXTURE_PROMPTS).toContain(first)
  // The preview lasts 3 s, so check the three pages at once rather than in turn.
  await Promise.all([host, ada, bo].map(async (page) => {
    await expect(page.getByRole('heading', { level: 1, name: first })).toBeVisible()
    await expect(page.getByText('Prompt 1 of 3')).toBeVisible()
    await expect(page.getByLabel('Your answer')).toBeHidden()
  }))

  // When entry opens only the phones get an answer field.
  for (const phone of [ada, bo]) {
    await expect(phone.getByLabel('Your answer')).toBeVisible({ timeout: 6_000 })
    await expect(phone.getByLabel('Your answer')).toBeFocused()
  }
  await expect(host.getByText('0 of 2 locked in')).toBeVisible()
  await expect(host.getByLabel('Your answer')).toBeHidden()
  await expect(host.getByRole('list', { name: 'Altitude chart' }).getByRole('listitem')).toHaveCount(2)

  await Promise.all(contexts.map((context) => context.close()))
})

test('players can leave the lobby and the host can close it back to base camp', async ({ browser }) => {
  const contexts = await Promise.all([HOST, PHONE, PHONE].map((options) => browser.newContext(options)))
  const [host, ada, bo] = await Promise.all(contexts.map((context) => context.newPage()))
  await host.goto('/room.html?host')
  await expect(host.locator('#room-code')).toHaveText(/^[A-Z]{6}$/)
  const code = await host.locator('#room-code').textContent()

  // With nobody in the lobby, closing needs no confirmation.
  await host.getByRole('button', { name: /Close room/ }).click()
  await expect(host).toHaveURL(/\/$/)
  await expect(host.getByRole('link', { name: 'Host room' })).toBeVisible()
  await ada.goto(`/room.html?join=${code}`)
  await expect(ada.getByText('No room has that code. Check it with the host.')).toBeVisible()

  // A new room: Ada joins, then leaves and frees her creature for Bo.
  await host.getByRole('link', { name: 'Host room' }).click()
  await expect(host.locator('#room-code')).toHaveText(/^[A-Z]{6}$/)
  const second = await host.locator('#room-code').textContent()
  expect(second).not.toBe(code)
  await ada.goto(`/room.html?join=${second}`)
  await joinRoom(ada, { name: 'Ada', creature: '🐐' })
  await bo.goto(`/room.html?join=${second}`)
  await expect(bo.getByRole('radio', { name: '🐐' })).toBeDisabled()
  await ada.getByRole('button', { name: 'Leave room' }).click()
  await expect(ada).toHaveURL(/\/$/)
  await expect(host.locator('#roster').getByRole('listitem')).toHaveCount(0)
  await expect(bo.getByRole('radio', { name: '🐐' })).toBeEnabled({ timeout: 5_000 })
  await joinRoom(bo, { name: 'Bo', creature: '🐐' })

  // Closing a lobby with players asks first, then sends everyone back.
  host.once('dialog', (dialog) => dialog.accept())
  await host.getByRole('button', { name: /Close room/ }).click()
  await expect(host).toHaveURL(/\/$/)
  await expect(bo.getByText('The host closed this room.')).toBeVisible()

  await Promise.all(contexts.map((context) => context.close()))
})
