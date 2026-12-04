import { defineFamily } from './define.js'

// Today's sovereign states (P31 Q3624078) without a dissolution date (P576).
const sovereign = (item) => `
  ${item} wdt:P31 wd:Q3624078 .
  MINUS { ${item} wdt:P576 ?dissolved }`

// "Shares border with" (P47) also lists maritime neighbours, often without
// saying so (Germany-United Kingdom, Australia-Solomon Islands). Keep a
// neighbour only when the statement names its border item (P805) and that
// item is a land boundary (Q15104814), and the statement isn't marked as a
// maritime boundary (P5102 Q3089219), limited to an overseas part (P518,
// such as France-Brazil via French Guiana) or ended (P582).
const landBorder = (item, subject) => `
  ${subject} p:P47 ?border .
  ?border ps:P47 ${item} ; pq:P805 ?borderItem .
  ?borderItem wdt:P31 wd:Q15104814 .
  MINUS { ?border pq:P5102 wd:Q3089219 }
  MINUS { ?border pq:P518 ?part }
  MINUS { ?border pq:P582 ?ended }`

export default defineFamily({
  id: 'countries-bordering',
  topic: 'geography',
  property: 'P47', // shares border with
  linkPattern: landBorder,
  itemPattern: sovereign,
  subjectPattern: sovereign,
  // Most countries have fewer than 8 land neighbours, so this family allows 4.
  minAnswers: 4,
  maxAnswers: 20,
  text: (subject) => `Name a country that shares a land border with ${subject}`,
  // Wikidata lists ISO and sports codes ("DEU", "de", "GER") as aliases; they
  // shouldn't count as exact answers. Abbreviations players use are kept.
  cleanAlias: (alias) => (alias.length <= 3 && !['UAE', 'DRC', 'CAR', 'PRC', 'ROC', 'USA', 'UK'].includes(alias) ? '' : alias),
  // "People's Republic of China" -> "China" reads as players expect.
  cleanSubject: (label) => ({ "People's Republic of China": 'China', 'United States of America': 'the United States', 'United States': 'the United States', 'United Kingdom': 'the United Kingdom' })[label] ?? label,
})
