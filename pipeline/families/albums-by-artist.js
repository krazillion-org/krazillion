import { defineFamily } from './define.js'

export default defineFamily({
  id: 'albums-by-artist',
  topic: 'music',
  property: 'P175', // performer
  // An album (P31 Q482994) whose form of creative work (P7937) is studio album.
  // Only 72 items are typed "studio album" directly; about 81,000 use the form.
  itemPattern: (item) => `\n  ${item} wdt:P31 wd:Q482994 ; wdt:P7937 wd:Q208569 .`,
  released: true,
  text: (subject) => `Name a studio album by ${subject}`,
  cleanAlias: (alias) => (/\b(tour|single|song|soundtrack)\b/i.test(alias)
    ? '' : alias.replace(/\s+(?:\d{4}\s+)?album$/i, '')),
})
