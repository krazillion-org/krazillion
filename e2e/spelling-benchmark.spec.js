import { expect, test } from '@playwright/test'
import { createAppServer } from '../server/index.js'
import { creatures } from '../src/creatures.js'
import { largePack } from '../test/fixtures/large-pack.js'

test('a browser receives 30 simultaneous spelling corrections from a 10,000-answer prompt', async ({ page }) => {
  const demoPack = largePack()
  const app = createAppServer({ demoPack, previewMs: 50 })
  const port = await app.listen(0, '127.0.0.1')
  try {
    await page.goto(`http://127.0.0.1:${port}/room.html`)
    const result = await page.evaluate(async ({ icons, answers }) => {
      async function connect() {
        const socket = new WebSocket(`ws://${location.host}/room`)
        await new Promise((resolve, reject) => {
          socket.addEventListener('open', resolve, { once: true })
          socket.addEventListener('error', reject, { once: true })
        })
        return {
          send: (message) => socket.send(JSON.stringify(message)),
          next: (matches) => new Promise((resolve) => {
            function receive(event) {
              const message = JSON.parse(event.data)
              if (!matches(message)) return
              socket.removeEventListener('message', receive)
              resolve(message)
            }
            socket.addEventListener('message', receive)
          }),
          close: () => socket.close(),
        }
      }

      const host = await connect()
      const welcome = (message) => message.type === 'welcome'
      host.send({ type: 'create' })
      const { code } = await host.next(welcome)
      const players = await Promise.all(icons.map(async (icon, i) => {
        const player = await connect()
        player.send({ type: 'join', code, icon, name: `Player ${i}` })
        await player.next(welcome)
        return player
      }))
      host.send({ type: 'start' })
      await Promise.all(players.map((player) => player.next(({ phase }) => phase === 'answer')))
      const latencies = await Promise.all(players.map(async (player, i) => {
        const started = performance.now()
        player.send({ type: 'submit', round: 0, attempt: 1, text: `X${answers[i].slice(1)}` })
        const { suggestion } = await player.next(({ type }) => type === 'feedback')
        if (suggestion !== answers[i]) throw new Error(`Wrong spelling suggestion for player ${i}`)
        return performance.now() - started
      }))
      for (const client of [host, ...players]) client.close()
      return latencies.sort((a, b) => a - b)[28]
    }, { icons: creatures.slice(0, 30), answers: demoPack.prompts[0].answers.slice(100, 130).map(({ name }) => name) })
    console.log(`10k bank, 30 browser WebSockets: p95 ${result.toFixed(1)} ms`)
    expect(result).toBeLessThan(150)
  } finally {
    await app.close()
  }
})
