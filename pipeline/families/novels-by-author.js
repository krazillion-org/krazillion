import { defineFamily } from './define.js'

// A literary work (P31 Q7725634) whose form of creative work (P7937) is novel.
// About 134,000 items use this; only 91 are typed "novel" directly. Editions
// and translations are separate items of other types, so they don't appear.
export default defineFamily({
  id: 'novels-by-author',
  topic: 'books',
  property: 'P50', // author
  itemPattern: (item) => `\n  ${item} wdt:P31 wd:Q7725634 ; wdt:P7937 wd:Q8261 .`,
  text: (subject) => `Name a novel by ${subject}`,
  cleanAlias: (alias) => (/\b(film|series|trilogy|audiobook)\b/i.test(alias)
    ? '' : alias.replace(/\s+(?:\d{4}\s+)?(?:novel|book)$/i, '')),
})
