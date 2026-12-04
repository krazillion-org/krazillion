import { defineFamily } from './define.js'

// Feature films, including animated ones, released by `asOf`. Short films
// (Q24862) and TV films (Q506240) are excluded.
export default defineFamily({
  id: 'films-by-director',
  topic: 'movies',
  property: 'P57', // director
  itemTypes: ['Q11424', 'Q24869', 'Q29168811', 'Q202866'],
  excludeTypes: ['Q24862', 'Q506240'],
  subjectPattern: (subject) => `\n  ${subject} wdt:P106 wd:Q2526255 .`, // occupation: film director
  released: true,
  text: (subject) => `Name a feature film directed by ${subject}`,
  // Wikidata aliases often add the medium or year ("Dunkirk 2017 film") or name
  // a related work ("Munich soundtrack"). Strip the first; drop the second.
  cleanAlias: (alias) => (/\b(soundtrack|trailer|novel|screenplay|video game)\b/i.test(alias)
    ? '' : alias.replace(/\s+(?:\d{4}\s+)?(?:film|movie)$/i, '')),
})
