// One family = "items of a kind whose property P is subject S", one prompt per
// subject. A family file only describes that shape; the queries are built here.
//
// defineFamily({
//   id, topic,                       // topic is a key of `topics` in ../rules.js
//   property: 'P57',                 // item -> subject property
//   linkPattern,                     // or: a SPARQL snippet (item, subject) => string linking them
//   itemTypes: ['Q11424'],           // item is an instance (P31) of one of these…
//   excludeTypes: ['Q24862'],        // …and of none of these
//   itemPattern,                     // or: a SPARQL snippet (item) => string, instead of the types
//   subjectPattern,                  // optional SPARQL snippet (subject) => string
//   released: true,                  // require a publication date (P577) on or before asOf
//   minSubjectLinks: 40,             // Wikipedia language editions a subject needs
//   minAnswers: 8, maxAnswers: 100, maxPrompts: 50,
//   text: (subject) => '…',          // prompt wording
//   cleanSubject, cleanAlias,        // optional text clean-ups
// })

const prefixes = `PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX p: <http://www.wikidata.org/prop/>
PREFIX ps: <http://www.wikidata.org/prop/statement/>
PREFIX pq: <http://www.wikidata.org/prop/qualifier/>
PREFIX wikibase: <http://wikiba.se/ontology#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
PREFIX schema: <http://schema.org/>
PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>`

const ids = (list) => list.map((id) => `wd:${id}`).join(' ')

export function defineFamily(spec) {
  const family = {
    asOf: '2026-12-01',
    excludeTypes: [],
    released: false,
    minSubjectLinks: 40,
    minAnswers: 8,
    maxAnswers: 100,
    maxPrompts: 50,
    cleanSubject: (label) => label,
    cleanAlias: (alias) => alias,
    subjectPattern: () => '',
    ...spec,
  }
  const link = family.linkPattern ?? ((item, subject) => `\n  ${item} wdt:${family.property} ${subject} .`)
  const items = family.itemPattern ?? ((item) => `
  ${item} wdt:P31 ?type . VALUES ?type { ${ids(family.itemTypes)} }${family.excludeTypes
    .map((type) => `\n  MINUS { ${item} wdt:P31 wd:${type} }`).join('')}`)

  return {
    ...family,

    // Subjects with enough answers. The release-date filter is too slow over
    // every item, so only the per-subject answers query applies it; buildPrompt
    // then checks the answer limits on what's left.
    candidatesQuery() {
      return `${prefixes}
SELECT ?subject ?links (COUNT(DISTINCT ?item) AS ?count) WHERE {${family.subjectPattern('?subject')}
  ?subject wikibase:sitelinks ?links .
  FILTER(?links >= ${family.minSubjectLinks})${link('?item', '?subject')}${items('?item')}
} GROUP BY ?subject ?links
HAVING(?count >= ${family.minAnswers} && ?count <= ${family.maxAnswers})
ORDER BY DESC(?links) ?subject`
    },

    // Many items now keep their English name only as a multilingual ("mul")
    // label, so generate.js names an answer by its "en" label, then its English
    // Wikipedia title, then "mul". A subject is named by its English Wikipedia
    // title first: Wikidata's "en" label for Miley Cyrus is "Miley".
    answersQuery(subjects) {
      const released = family.released
        ? `\n  ?item wdt:P577 ?date . FILTER(?date <= "${family.asOf}T00:00:00Z"^^xsd:dateTime)`
        : ''
      return `${prefixes}
SELECT ?subject ?subjectLabel ?subjectArticle ?item ?label ?mulLabel ?description ?links ?article (GROUP_CONCAT(DISTINCT ?alias; SEPARATOR="|") AS ?aliases) WHERE {
  VALUES ?subject { ${ids(subjects)} }
  OPTIONAL { ?subject rdfs:label ?subjectEn FILTER(lang(?subjectEn) = "en") }
  OPTIONAL { ?subject rdfs:label ?subjectMul FILTER(lang(?subjectMul) = "mul") }
  BIND(COALESCE(?subjectEn, ?subjectMul) AS ?subjectLabel)
  OPTIONAL { ?subjectArticle schema:about ?subject ; schema:isPartOf <https://en.wikipedia.org/> }
  ${link('?item', '?subject').trim()}
  ?item wikibase:sitelinks ?links .${items('?item')}${released}
  OPTIONAL { ?item rdfs:label ?label FILTER(lang(?label) = "en") }
  OPTIONAL { ?item rdfs:label ?mulLabel FILTER(lang(?mulLabel) = "mul") }
  OPTIONAL { ?item schema:description ?description FILTER(lang(?description) = "en") }
  OPTIONAL { ?item skos:altLabel ?alias FILTER(lang(?alias) = "en" || lang(?alias) = "mul") }
  OPTIONAL { ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> }
} GROUP BY ?subject ?subjectLabel ?subjectArticle ?item ?label ?mulLabel ?description ?links ?article
ORDER BY ?subject ?item`
    },
  }
}
