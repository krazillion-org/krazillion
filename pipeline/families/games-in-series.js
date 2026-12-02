import { defineFamily } from './define.js'

export default defineFamily({
  id: 'games-in-series',
  topic: 'games',
  property: 'P179', // part of the series
  itemTypes: ['Q7889'], // video game
  subjectPattern: (subject) => `\n  ${subject} wdt:P31 wd:Q7058673 .`, // video game series
  minSubjectLinks: 25,
  released: true,
  // "The Legend of Zelda" reads better without a second "the".
  text: (subject) => `Name a game in ${/^the /i.test(subject) ? '' : 'the '}${subject} series`,
  cleanSubject: (label) => label.replace(/\s+(?:video game\s+)?(?:series|franchise)$/i, ''),
  cleanAlias: (alias) => (/\b(soundtrack|film|series)\b/i.test(alias)
    ? '' : alias.replace(/\s+(?:\d{4}\s+)?(?:video\s+)?game$/i, '')),
})
