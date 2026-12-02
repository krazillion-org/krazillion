// npm run bank:generate -- <family…|all> [--offline]
//
// Generates each named family of prompts from Wikidata and Wikipedia, and writes:
//   content/packs/<topic>.json    the demo pack for that topic (all families)
//   content/reports/<topic>.json  every rejected candidate and why
//   content/labels/<topic>.json   labelled test guesses for the evaluation
// See docs/plans/generated-prompt-bank.md, step A1.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { validateDemoPack } from '../server/demo-pack.js'
import { buildLabels, buildPrompt, cleanTitle, mergeLabels, mergePack, mergeReport } from './build.js'
import { allowedRedirects, createFetcher, SPARQL_ENDPOINT } from './sources.js'
import { redirectCategories, topics } from './rules.js'

import { families } from './families/index.js'

const args = process.argv.slice(2)
const names = args.filter((arg) => !arg.startsWith('--'))
const chosen = names.includes('all') ? Object.values(families) : names.map((name) => families[name])
if (!chosen.length || chosen.some((family) => !family)) {
  throw new Error(`Usage: npm run bank:generate -- <family…|all> [--offline]. Families: ${Object.keys(families).join(', ')}`)
}
const fetcher = createFetcher({ offline: args.includes('--offline') })
for (const family of chosen) await generate(family)

function articleTitle(url) {
  return url ? decodeURIComponent(url.replace('https://en.wikipedia.org/wiki/', '')).replace(/_/g, ' ') : undefined
}

async function generate(family) {
  if (!topics[family.topic]) throw new Error(`Unknown topic ${family.topic}`)
  const started = performance.now()
  const before = { ...fetcher.stats }

  const candidates = (await fetcher.sparql(family.candidatesQuery())).map((row) => ({
    qid: row.subject, links: Number(row.links), count: Number(row.count),
  }))

  const prompts = []
  const rejected = []
  const notes = []
  for (let i = 0; i < candidates.length && prompts.length < family.maxPrompts; i += 10) {
    const batch = candidates.slice(i, i + 10)
    const rows = await fetcher.sparql(family.answersQuery(batch.map(({ qid }) => qid)))
    const items = new Map()
    for (const row of rows) {
      const key = `${row.subject}:${row.item}`
      if (items.has(key)) continue // a second description or article for the same item
      const article = articleTitle(row.article)
      items.set(key, {
        subject: row.subject, qid: row.item, label: row.label ?? article ?? row.mulLabel, description: row.description,
        popularity: Number(row.links), aliases: [...(row.aliases ? row.aliases.split('|') : []), ...(row.mulLabel ? [row.mulLabel] : [])],
        article,
      })
    }
    const articles = [...new Set([...items.values()].map(({ article }) => article).filter(Boolean))].sort()
    const redirects = await allowedRedirects(fetcher, articles, redirectCategories)
    for (const item of items.values()) if (item.article) item.aliases.push(item.article, ...redirects.get(item.article))

    for (const candidate of batch) {
      if (prompts.length >= family.maxPrompts) break
      const subjectRow = rows.find((row) => row.subject === candidate.qid)
    candidate.label = subjectRow && (articleTitle(subjectRow.subjectArticle) ?? subjectRow.subjectLabel)
      if (!candidate.label) {
        rejected.push({ subject: candidate.qid, reason: 'no English label, or no released films' })
        continue
      }
      const id = `${family.id}-${candidate.qid.toLowerCase()}`
      const result = buildPrompt({
        id, text: family.text(family.cleanSubject(cleanTitle(candidate.label))), topic: family.topic, family: family.id,
        source: `https://www.wikidata.org/wiki/${candidate.qid} (Wikidata, CC0; aliases from English Wikipedia redirects, CC BY-SA; as of ${family.asOf})`,
        items: [...items.values()].filter((item) => item.subject === candidate.qid),
      }, family)
      if (result.reject) rejected.push({ subject: candidate.qid, label: candidate.label, reason: result.reject })
      else {
        prompts.push(result.prompt)
        if (result.notes.merged.length || result.notes.droppedAliases || result.notes.unnamed) notes.push({ prompt: id, ...result.notes })
      }
    }
  }

  if (!prompts.length) throw new Error(`${family.id}: no prompts kept from ${candidates.length} candidates. Check the family's queries.`)
  const { prompts: packPrompts, labels } = buildLabels(prompts)
  const root = fileURLToPath(new URL('../content/', import.meta.url))
  const read = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : undefined)
  const write = (file, value) => {
    mkdirSync(file.slice(0, file.lastIndexOf('/')), { recursive: true })
    writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`)
  }
  const packFile = `${root}packs/${family.topic}.json`
  const pack = validateDemoPack(mergePack(read(packFile), { id: family.topic, name: topics[family.topic], family: family.id, prompts: packPrompts }))
  write(packFile, pack)
  const labelsFile = `${root}labels/${family.topic}.json`
  write(labelsFile, mergeLabels(read(labelsFile), family.id, labels))
  const reportFile = `${root}reports/${family.topic}.json`
  write(reportFile, mergeReport(read(reportFile), family.id, {
    asOf: family.asOf, endpoint: SPARQL_ENDPOINT, candidates: candidates.length,
    kept: prompts.length, rejected, notes,
  }))

  const answers = packPrompts.reduce((sum, prompt) => sum + prompt.answers.length, 0)
  console.log(`${family.id}: kept ${prompts.length} of ${prompts.length + rejected.length} candidates checked (${candidates.length} found), ${answers} answers, ${labels.length} labelled guesses.`)
  console.log(`Wrote content/packs/${family.topic}.json (version ${pack.version}), labels and report. ${fetcher.stats.fetched - before.fetched} fetched, ${fetcher.stats.cached - before.cached} cached, ${Math.round(performance.now() - started)} ms.`)
}
