// Fetching for the prompt-bank generator. Every response is cached on disk in
// pipeline/.cache/, keyed by its URL, so a rerun never refetches and produces
// identical files. Delete the cache to pick up newer Wikidata or Wikipedia data.

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// A generic client name with the project's public repository, as Wikimedia's
// User-Agent policy asks. No personal details.
export const USER_AGENT = 'KrazillionBankGenerator/0.1 (https://github.com/krazillion-org/krazillion)'
// QLever answers the aggregate candidate queries in seconds. The Wikidata Query
// Service timed out on them (502 after about 40-60 s) on 2026-12-02.
export const SPARQL_ENDPOINT = process.env.KRAZILLION_SPARQL_ENDPOINT ?? 'https://qlever.cs.uni-freiburg.de/api/wikidata'
const WIKIPEDIA_API = 'https://en.wikipedia.org/w/api.php'
export const cacheDir = fileURLToPath(new URL('./.cache/', import.meta.url))

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export function createFetcher({ offline = false, dir = cacheDir, fetchImpl = fetch } = {}) {
  const stats = { cached: 0, fetched: 0 }

  async function json(url, headers = {}) {
    const file = `${dir}/${createHash('sha256').update(url).digest('hex').slice(0, 40)}.json`
    if (existsSync(file)) {
      stats.cached++
      return JSON.parse(readFileSync(file, 'utf8'))
    }
    if (offline) throw new Error(`Not in the cache (offline): ${url.slice(0, 120)}`)
    for (let attempt = 1; ; attempt++) {
      const response = await fetchImpl(url, { headers: { 'User-Agent': USER_AGENT, ...headers } })
      if (response.ok) {
        const body = await response.json()
        mkdirSync(dir, { recursive: true })
        writeFileSync(file, JSON.stringify(body))
        stats.fetched++
        return body
      }
      // QLever answers a query that ran out of time with 429 and an exception,
      // which a retry won't fix. Other errors (such as a busy server) are retried.
      const detail = (await response.text()).match(/"exception":\s*"([^"]*)"/)?.[1]
      if (attempt >= 4 || /timed out/i.test(detail ?? '') || ![429, 500, 502, 503, 504].includes(response.status)) {
        throw new Error(`HTTP ${response.status}${detail ? ` (${detail})` : ''} for ${url.slice(0, 120)}`)
      }
      await pause(5_000 * attempt)
    }
  }

  // Rows as plain objects of strings, e.g. { film: 'Q25188', label: 'Inception' }.
  async function sparql(query) {
    const body = await json(`${SPARQL_ENDPOINT}?query=${encodeURIComponent(query)}`, { Accept: 'application/sparql-results+json' })
    return body.results.bindings.map((row) => Object.fromEntries(Object.entries(row).map(([key, { value }]) => [
      key, value.startsWith('http://www.wikidata.org/entity/') ? value.slice(31) : value,
    ])))
  }

  // Follows the API's `continue` until done; returns every response page.
  async function wikipedia(params) {
    const pages = []
    let next = {}
    do {
      const query = new URLSearchParams({ format: 'json', formatversion: '2', maxlag: '5', ...params, ...next })
      const body = await json(`${WIKIPEDIA_API}?${query}`)
      if (body.error) throw new Error(`Wikipedia API: ${body.error.info}`)
      pages.push(body)
      next = body.continue ?? null
    } while (next)
    return pages
  }

  return { json, sparql, wikipedia, stats }
}

// Redirects to each article that carry at least one allowed redirect category.
// Returns Map(article title -> [redirect titles]).
export async function allowedRedirects(fetcher, titles, allowedCategories) {
  const byArticle = new Map(titles.map((title) => [title, []]))
  const candidates = []
  for (let i = 0; i < titles.length; i += 50) {
    for (const body of await fetcher.wikipedia({
      action: 'query', prop: 'redirects', rdprop: 'title|fragment', rdnamespace: '0', rdlimit: 'max',
      titles: titles.slice(i, i + 50).join('|'),
    })) {
      for (const page of body.query?.pages ?? []) {
        // Redirects to a section are about part of the article, not its subject.
        for (const redirect of page.redirects ?? []) {
          if (!redirect.fragment && byArticle.has(page.title)) candidates.push([page.title, redirect.title])
        }
      }
    }
  }
  const allowed = new Set()
  const redirectTitles = [...new Set(candidates.map(([, title]) => title))].sort()
  const categories = [...allowedCategories].map((name) => `Category:${name}`).join('|')
  for (let i = 0; i < redirectTitles.length; i += 50) {
    for (const body of await fetcher.wikipedia({
      action: 'query', prop: 'categories', clshow: 'hidden', cllimit: 'max', clcategories: categories,
      titles: redirectTitles.slice(i, i + 50).join('|'),
    })) {
      for (const page of body.query?.pages ?? []) if (page.categories?.length) allowed.add(page.title)
    }
  }
  for (const [article, title] of candidates) if (allowed.has(title)) byArticle.get(article).push(title)
  return byArticle
}
