import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { assignTiers, buildLabels, buildPrompt, cleanTitle, mergePack } from '../pipeline/build.js'
import { defineFamily } from '../pipeline/families/define.js'
import { families } from '../pipeline/families/index.js'
import { createFetcher } from '../pipeline/sources.js'
import { topics } from '../pipeline/rules.js'
import { prepareRounds, validateDemoPack } from '../server/demo-pack.js'

const limits = { minAnswers: 3, maxAnswers: 10 }
const item = (qid, label, popularity, aliases = [], description) => ({ qid, label, popularity, aliases, description })
const promptOf = (items, extra = {}) => buildPrompt({
  id: 'films-q1', text: 'Name a film', source: 'test', topic: 'movies', family: 'films', items,
}, { ...limits, ...extra })

test('titles lose disambiguation and underscores', () => {
  assert.equal(cleanTitle('Mercury (planet)'), 'Mercury')
  assert.equal(cleanTitle('Inception_(2010_film)'), 'Inception')
  assert.equal(cleanTitle('E.T. the Extra-Terrestrial'), 'E.T. the Extra-Terrestrial')
})

test('tiers follow popularity rank, and equal popularity shares a tier', () => {
  const answers = Array.from({ length: 10 }, (_, i) => ({ id: `a${i}`, popularity: 100 - i }))
  assert.deepEqual(assignTiers(answers).map(({ tier }) => tier), [
    'plankton', 'plankton', 'plankton', 'plankton', 'schooler', 'schooler', 'schooler', 'rare', 'rare', 'deep-cut',
  ])
  // Without the tie rule, the last of the three 1s would rank into Summit (rare).
  const tied = assignTiers([9, 8, 1, 1, 1].map((popularity, i) => ({ id: `t${i}`, popularity })))
  assert.deepEqual(tied.map(({ tier }) => tier), ['plankton', 'plankton', 'schooler', 'schooler', 'schooler'])
})

test('a prompt merges same-named items and resolves alias collisions', () => {
  const { prompt, notes } = promptOf([
    item('Q1', 'The Man Who Knew Too Much', 50, ['Man Who Knew']),
    item('Q2', 'The Man Who Knew Too Much (1934 film)', 20, ['Original Man']),
    item('Q3', 'Rope', 40, ['Shared', 'Vertigo', 'Rope (film)']),
    item('Q4', 'Vertigo', 60, ['Shared', 'V']),
  ])
  assert.deepEqual(notes.merged, ['Q2 into Q1'])
  assert.deepEqual(prompt.answers.map(({ id, name, aliases }) => [id, name, aliases]), [
    ['q4', 'Vertigo', []], // "Shared" is claimed twice, so dropped from both; "V" is too short
    ['q1', 'The Man Who Knew Too Much', ['Man Who Knew', 'Original Man']],
    ['q3', 'Rope', []], // "Vertigo" is another answer's name; "Rope (film)" cleans to its own name
  ])
  validateDemoPack({ id: 'movies', version: 1, prompts: [prompt] })
  assert.equal(prepareRounds([prompt])[0].answers.get('man who knew').name, 'The Man Who Knew Too Much')
})

test('a family can clean its aliases', () => {
  const { prompt } = promptOf([item('Q1', 'Dunkirk', 3, ['Dunkirk 2017 film', 'Dunkerque']), item('Q2', 'Tenet', 2), item('Q3', 'Memento', 1)], {
    cleanAlias: (alias) => alias.replace(/\s+(?:\d{4}\s+)?film$/i, ''),
  })
  assert.deepEqual(prompt.answers[0].aliases, ['Dunkerque'])
})

test('prompts outside the limits, or with unnamed answers, are rejected with a reason', () => {
  assert.match(promptOf([item('Q1', 'A', 1), item('Q2', 'B', 1)]).reject, /2 answers, outside 3-10/)
  assert.match(promptOf([item('Q1', 'A', 1), item('Q2', '', 1), item('Q3', 'C', 1)]).reject, /1 of 3 answers have no English name/)
  // A few unnamed items are left out rather than rejecting the prompt.
  const mostlyNamed = promptOf(['A', 'B', 'C', 'D', ''].map((label, i) => item(`Q${i}`, label, 5 - i)))
  assert.deepEqual([mostlyNamed.prompt.answers.length, mostlyNamed.notes.unnamed], [4, 1])
})

test('labels hold back one alias per prompt and add no-match guesses from sibling prompts', () => {
  const make = (id, names) => promptOf(names.map(([name, aliases], i) => item(`Q${id}${i}`, name, 10 - i, aliases))).prompt
  const a = { ...make(1, [['Alpha', ['Al']], ['Beta', []], ['Gamma', []]]), id: 'p-a' }
  const b = { ...make(2, [['Delta', []], ['Epsilon', []], ['Zeta', []]]), id: 'p-b' }
  const first = buildLabels([a, b])
  assert.deepEqual(first, buildLabels([a, b]), 'deterministic')
  const held = first.labels.find(({ kind }) => kind === 'held-back alias')
  assert.deepEqual([held.prompt, held.guess, held.answer], ['p-a', 'Al', 'q10'])
  assert.deepEqual(first.prompts[0].answers.find(({ id }) => id === 'q10').aliases, [])
  for (const label of first.labels.filter(({ answer }) => answer === null)) {
    const own = (label.prompt === 'p-a' ? a : b).answers.map(({ name }) => name)
    assert.ok(!own.includes(label.guess))
    assert.ok(['tuning', 'held-out'].includes(label.split))
  }
})

test('merging a family into a pack replaces only that family and versions changes', () => {
  const p = (id, family) => ({ id, family, text: id })
  const one = mergePack(undefined, { id: 'movies', name: 'Movies & TV', family: 'f1', prompts: [p('b', 'f1')] })
  assert.equal(one.version, 1)
  const two = mergePack(one, { id: 'movies', name: 'Movies & TV', family: 'f2', prompts: [p('a', 'f2')] })
  assert.deepEqual([two.version, two.prompts.map(({ id }) => id)], [2, ['a', 'b']])
  assert.equal(mergePack(two, { id: 'movies', name: 'Movies & TV', family: 'f2', prompts: [p('a', 'f2')] }).version, 2)
  assert.deepEqual(mergePack(two, { id: 'movies', name: 'Movies & TV', family: 'f1', prompts: [] }).prompts.map(({ id }) => id), ['a'])
})

test('families are defined by a few values, and every registered family has a known topic', () => {
  const family = defineFamily({
    id: 'albums', topic: 'music', property: 'P175', itemTypes: ['Q482994'], excludeTypes: ['Q222910'], released: true,
    text: (subject) => `Name an album by ${subject}`,
  })
  const candidates = family.candidatesQuery()
  assert.match(candidates, /\?item wdt:P175 \?subject \./)
  assert.match(candidates, /VALUES \?type \{ wd:Q482994 \}/)
  assert.match(candidates, /MINUS \{ \?item wdt:P31 wd:Q222910 \}/)
  assert.match(candidates, /HAVING\(\?count >= 8 && \?count <= 100\)/)
  assert.doesNotMatch(candidates, /P577/, 'the slow release filter is left to the answers query')
  assert.match(family.answersQuery(['Q1', 'Q2']), /VALUES \?subject \{ wd:Q1 wd:Q2 \}[\s\S]*wdt:P577/)
  const linked = defineFamily({ ...family, linkPattern: (item, subject) => `\n  ${subject} p:P47 ?s . ?s ps:P47 ${item} .` })
  assert.match(linked.candidatesQuery(), /\?subject p:P47 \?s \. \?s ps:P47 \?item \./)
  assert.ok(Object.keys(families).length >= 5)
  for (const [id, entry] of Object.entries(families)) {
    assert.equal(entry.id, id)
    assert.ok(topics[entry.topic], `${id} has an unknown topic`)
    assert.match(entry.text('X'), /X/)
  }
})

test('the fetcher caches responses, works offline from the cache, and does not retry a timed-out query', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bank-cache-'))
  try {
    let calls = 0
    const fetchImpl = async (url) => {
      calls++
      if (url.includes('slow')) return new Response('{"exception": "Operation timed out"}', { status: 429 })
      return Response.json({ results: { bindings: [{ item: { value: 'http://www.wikidata.org/entity/Q1' } }] } })
    }
    const online = createFetcher({ dir, fetchImpl })
    assert.deepEqual(await online.sparql('SELECT ?item'), [{ item: 'Q1' }])
    assert.deepEqual(await createFetcher({ dir, offline: true, fetchImpl }).sparql('SELECT ?item'), [{ item: 'Q1' }])
    await assert.rejects(createFetcher({ dir, offline: true, fetchImpl }).sparql('SELECT ?other'), /Not in the cache/)
    await assert.rejects(online.sparql('slow'), /timed out/)
    assert.equal(calls, 2)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('every generated pack is valid and its labels point at real answers', () => {
  const root = new URL('../content/', import.meta.url)
  // The hand-curated Demo pack shares the folder but isn't generated.
  const curated = ['professor-demo.json']
  const files = readdirSync(new URL('packs/', root)).filter((file) => file.endsWith('.json') && !curated.includes(file))
  assert.ok(files.length > 0)
  for (const file of curated) validateDemoPack(JSON.parse(readFileSync(new URL(`packs/${file}`, root), 'utf8')))
  for (const file of files) {
    const pack = validateDemoPack(JSON.parse(readFileSync(new URL(`packs/${file}`, root), 'utf8')))
    assert.equal(pack.id, file.replace('.json', ''))
    assert.equal(pack.name, topics[pack.id])
    prepareRounds(pack.prompts) // throws on an ambiguous name or alias
    const answers = new Map(pack.prompts.map((prompt) => {
      assert.equal(prompt.topic, pack.id)
      assert.ok(prompt.family)
      return [prompt.id, new Set(prompt.answers.map(({ id }) => id))]
    }))
    const labels = JSON.parse(readFileSync(new URL(`labels/${file}`, root), 'utf8'))
    for (const { prompt, answer, split } of labels) {
      assert.ok(answers.has(prompt), prompt)
      assert.ok(answer === null || answers.get(prompt).has(answer), `${prompt} ${answer}`)
      assert.ok(['tuning', 'held-out'].includes(split))
    }
  }
})
