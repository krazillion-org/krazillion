// Measure the answer bank's size on disk and the room server's memory.
//
// Run with `npm run measure:memory` after `npm run build:all`, which prepares
// every pack's `.suggestions.bin`. It reports:
// - the JSON size of each pack in content/packs/ and the number of answers;
// - the size of each pack's prepared vectors;
// - the server's resident memory (RSS) in three configurations, started the
//   same way as `npm run start:all`.
//
// The two Jev configurations need TYPESAFE_API_KEY to be set before the server
// loads MiniLM and the vectors. No guess is sent during the measurement, so Jev
// is never called: if the variable is unset, the script uses a placeholder.
// RSS is read with `ps`, so this runs on macOS and Linux.

import { execFileSync, spawn } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const packsDir = `${root}content/packs/`
const SETTLE_MS = 3_000 // let start-up allocations settle before sampling
const TIMEOUT_MS = 120_000

const mib = (bytes) => (bytes / 1_048_576).toFixed(2)

// ---------- size on disk ----------

const files = readdirSync(packsDir).filter((name) => name.endsWith('.json')).sort()
let jsonBytes = 0
let vectorBytes = 0
let answers = 0
console.log('Pack                         answers  JSON (MiB)  vectors (MiB)')
for (const name of files) {
  const file = `${packsDir}${name}`
  const pack = JSON.parse(readFileSync(file, 'utf8'))
  const count = pack.prompts.reduce((sum, { answers: list }) => sum + list.length, 0)
  const json = statSync(file).size
  const bin = `${file}.suggestions.bin`
  const vectors = existsSync(bin) ? statSync(bin).size : 0
  jsonBytes += json
  vectorBytes += vectors
  answers += count
  console.log(`${name.padEnd(28)} ${String(count).padStart(7)}   ${mib(json).padStart(9)}   ${existsSync(bin) ? mib(vectors).padStart(12) : '     missing'}`)
}
console.log(`${'Total'.padEnd(28)} ${String(answers).padStart(7)}   ${mib(jsonBytes).padStart(9)}   ${mib(vectorBytes).padStart(12)}\n`)

// ---------- server memory ----------

const base = ['server/index.js', '--content', '--demo-pack', 'content/packs/professor-demo.json']
const configs = [
  { label: 'Spelling only (no key)', args: [], key: false, ready: /running at/ },
  { label: 'Jev for Demo', args: [], key: true, ready: /Jev suggestions ready/ },
  { label: 'Jev for Demo and every topic', args: ['--jev-topics'], key: true, ready: /Jev suggestions ready/ },
]

function rssMiB(pid) {
  return Number(execFileSync('ps', ['-o', 'rss=', '-p', String(pid)], { encoding: 'utf8' }).trim()) / 1024
}

function measure({ args, key, ready }) {
  const env = { ...process.env, PORT: '0' }
  if (key) env.TYPESAFE_API_KEY ||= 'measurement-placeholder'
  else delete env.TYPESAFE_API_KEY
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [...base, ...args], { cwd: root, env })
    let output = ''
    const timer = setTimeout(() => {
      child.kill()
      reject(new Error(`Timed out waiting for ${ready}: ${output}`))
    }, TIMEOUT_MS)
    const onData = (chunk) => {
      output += chunk
      if (!ready.test(output)) return
      child.stdout.off('data', onData)
      setTimeout(() => {
        const rss = rssMiB(child.pid)
        clearTimeout(timer)
        child.kill()
        resolve(rss)
      }, SETTLE_MS)
    }
    child.stdout.on('data', onData)
    child.stderr.on('data', (chunk) => { output += chunk })
    child.once('exit', (code) => {
      clearTimeout(timer)
      if (!ready.test(output)) reject(new Error(`Server exited (${code}) before ${ready}: ${output}`))
    })
  })
}

console.log('Server configuration              RSS (MiB)')
for (const config of configs) {
  const rss = await measure(config)
  console.log(`${config.label.padEnd(33)} ${rss.toFixed(0).padStart(9)}`)
}
