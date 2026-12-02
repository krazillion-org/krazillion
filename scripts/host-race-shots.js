// Screenshots and frame rate of the host's 3D race (docs/plans/mountain-theme.md,
// phase 2). Starts the room server on a free port, opens the host page in
// Playwright's Chromium at 1280 × 800, seats scripted players over the real
// WebSocket protocol, and plays the three-round Starter pack: round 1 closes
// on lock-ins, round 2 on the buzzer (some drafts are left in the box), round
// 3 on lock-ins. It saves answer, reveal and results screenshots and prints
// the frame rate measured in the host page.
//
// Build first (`npm run build`), then:
//   node scripts/host-race-shots.js --players 30 --out test-results/host-race
// Options: --players N (2–32), --out DIR, --reduced-motion, --chart 2d,
//          --headed (a visible window, which uses the machine's GPU).

import { spawn } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import WebSocket from 'ws'
import { creatures } from '../src/creatures.js'
import { packs } from '../src/packs.js'

const option = (name, fallback) => {
  const index = process.argv.indexOf(`--${name}`)
  return index === -1 ? fallback : process.argv[index + 1]
}
const PLAYERS = Number(option('players', 12))
const OUT = option('out', 'test-results/host-race')
const REDUCED = process.argv.includes('--reduced-motion')
const HEADED = process.argv.includes('--headed')
const CHART = option('chart', '')
const NAMES = ['Ada', 'Bo', 'Cy', 'Dee', 'Eli', 'Fen', 'Gus', 'Hal', 'Ivy', 'Jo', 'Kai', 'Lu', 'Max', 'Nia', 'Oz', 'Pip',
  'Quin', 'Rae', 'Sol', 'Tam', 'Uma', 'Vic', 'Wren', 'Xan', 'Yui', 'Zed', 'Ari', 'Bea', 'Cal', 'Dru', 'Eve', 'Flo']
if (!(PLAYERS >= 2 && PLAYERS <= creatures.length)) throw new Error(`--players must be 2–${creatures.length}`)

const prompts = new Map(Object.values(packs).flat().map((prompt) => [prompt.text, prompt]))
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

function startServer() {
  return new Promise((resolve, reject) => {
    const serverPath = fileURLToPath(new URL('../server/index.js', import.meta.url))
    const child = spawn(process.execPath, [serverPath], { env: { ...process.env, PORT: '0' } })
    let output = ''
    child.stdout.on('data', (chunk) => {
      output += chunk
      const port = output.match(/running at http:\/\/localhost:(\d+)/)?.[1]
      if (port) resolve({ child, port: Number(port) })
    })
    child.once('exit', (code) => reject(new Error(`Server exited early (${code}): ${output}`)))
  })
}

// A scripted player: joins, then answers each round as `plan(round, prompt)` says.
function seat(port, code, index) {
  const socket = new WebSocket(`ws://127.0.0.1:${port}/room`)
  const player = { socket, view: null, done: new Set() }
  const send = (message) => socket.send(JSON.stringify(message))
  player.send = send
  socket.on('open', () => send({ type: 'join', code, name: NAMES[index], icon: creatures[index] }))
  socket.on('message', (data) => {
    const message = JSON.parse(data)
    if (message.type === 'snapshot') player.view = message
  })
  return player
}

// What seat `index` does in `round`: a valid answer, a miss, or a draft left in the box.
function plan(index, round, prompt) {
  const answers = prompt.answers
  const pick = answers[(index * 2 + round * 3) % answers.length].name
  if (round === 1 && index % 4 === 1) return { draft: index % 8 === 1 ? 'Atlantis' : pick }
  if (index % 9 === 4) return { submit: 'Nothing like it' } // rejected, so the round waits for the buzzer
  return { submit: pick }
}

const { child, port } = await startServer()
const browser = await chromium.launch({ headless: !HEADED })
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: REDUCED ? 'reduce' : 'no-preference' })
const host = await context.newPage()
const errors = []
host.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
host.on('pageerror', (error) => errors.push(String(error)))
await mkdir(OUT, { recursive: true })
const tag = `${PLAYERS}p${REDUCED ? '-reduced' : ''}${CHART ? `-${CHART}` : ''}`
const shot = async (name) => {
  const path = join(OUT, `${tag}-${name}.png`)
  await host.screenshot({ path })
  console.log(`saved ${path}`)
}
const fps = (ms = 4_000) => host.evaluate((duration) => new Promise((done) => {
  let frames = 0
  const start = performance.now()
  const tick = (now) => {
    frames++
    if (now - start < duration) requestAnimationFrame(tick)
    else done(Math.round((frames / ((now - start) / 1_000)) * 10) / 10)
  }
  requestAnimationFrame(tick)
}), ms)
const waitFor = async (test, label, timeout = 40_000) => {
  const end = Date.now() + timeout
  while (!test()) {
    if (Date.now() > end) throw new Error(`Timed out waiting for ${label}`)
    await sleep(100)
  }
}

try {
  await host.goto(`http://127.0.0.1:${port}/room.html?host${CHART ? `&chart=${CHART}` : ''}`)
  await host.locator('#room-code').filter({ hasText: /^[A-Z]{6}$/ }).waitFor()
  const code = await host.locator('#room-code').textContent()
  await host.getByRole('radio', { name: 'Pack order' }).check()
  await host.getByRole('switch', { name: 'Auto-advance' }).uncheck()
  const players = Array.from({ length: PLAYERS }, (_, index) => seat(port, code, index))
  await host.getByRole('button', { name: `Start the climb (${PLAYERS})` }).click({ timeout: 10_000 })
  const renderer = await host.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2')
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl ? 'WebGL (renderer hidden)' : 'no WebGL'
  })
  console.log(`renderer: ${renderer}`)

  const rates = {}
  for (let round = 0; round < 3; round++) {
    await waitFor(() => players.every((player) => player.view?.phase === 'answer' && player.view.round === round), `round ${round + 1}`)
    const prompt = prompts.get(players[0].view.prompt)
    const plays = players.map((_, index) => plan(index, round, prompt))
    // Half lock in, then the answer screenshot, then the rest.
    const half = Math.ceil(PLAYERS / 2)
    for (const [index, play] of plays.entries()) {
      if (index === half) {
        await sleep(1_500)
        if (round === 0) {
          rates.answer = await fps()
          await shot('1-answer')
        }
      }
      const player = players[index]
      if (play.draft) player.send({ type: 'draft', round, text: play.draft })
      else player.send({ type: 'submit', round, text: play.submit, attempt: 1 })
      await sleep(40)
    }
    await host.getByRole('button', { name: /Next prompt|Show results/ }).waitFor({ timeout: 40_000 })
    await sleep(round === 1 ? 4_000 : 2_000) // let the climbs (staggered after a buzzer) finish
    if (round === 1) rates.reveal = await fps()
    await shot(`${round + 2}-reveal-r${round + 1}`)
    await host.getByRole('button', { name: /Next prompt|Show results/ }).click()
  }
  await host.getByRole('heading', { name: 'Summit push complete' }).waitFor()
  await sleep(4_000) // the camera rises to the summit
  rates.results = await fps()
  await shot('5-results')
  console.log(`frame rate (frames/s over 4 s): ${JSON.stringify(rates)}`)
  console.log(errors.length ? `console errors:\n${errors.join('\n')}` : 'no console errors')
  for (const player of players) player.socket.close()
} finally {
  await browser.close()
  child.kill()
}
