// Fixed rules for the generated prompt bank. Change them through pull requests;
// see docs/plans/generated-prompt-bank.md.

// The short fixed list of topics. Each generated pack is one topic.
export const topics = {
  movies: 'Movies & TV',
  music: 'Music',
  geography: 'Geography',
  nature: 'Nature',
  science: 'Science',
  sports: 'Sports',
  books: 'Books',
  history: 'History',
  games: 'Games',
  food: 'Food & Drink',
}

// Items with no English name (no "en" label, English Wikipedia article or
// "mul" label) can't be typed by players, so they are left out of a prompt.
// If more than this share of a prompt's items are unnamed, it's rejected.
export const maxUnnamedShare = 0.25

// Tier boundaries by popularity rank within a prompt: the top 40% are Base
// camp (`plankton`), the next 30% Ridge, the next 20% Summit, the rest First ascent.
export const tierCutoffs = [[0.4, 'plankton'], [0.7, 'schooler'], [0.9, 'rare'], [1, 'deep-cut']]

// Wikipedia redirect categories that name the same subject another way. Others
// (characters, quotations, sections, misspellings, related topics) are skipped:
// a misspelling should earn a tap-to-use suggestion, not an exact match.
export const redirectCategories = [
  'Redirects from alternative names',
  'Redirects from alternative titles',
  'Redirects from short names',
  'Redirects from long names',
  'Redirects from alternative languages',
  'Redirects from modifications',
  'Redirects from titles without diacritics',
  'Redirects from titles with diacritics',
]

// Labelled test guesses, written for the later meaning-based evaluation.
export const labelRules = {
  heldBackAliasesPerPrompt: 1, // a different wording of a real answer, removed from the pack
  noMatchPerPrompt: 2, // answers to other prompts in the family that aren't answers here
  tuningShare: 0.7, // the rest are held out
}
