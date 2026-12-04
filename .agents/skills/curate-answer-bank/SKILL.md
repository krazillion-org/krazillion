---
name: curate-answer-bank
description: Build or audit a playable Krazillion trivia answer bank for a new prompt. Use when collecting eligible answers, choosing aliases and rarity tiers, or verifying the resulting pack against the game grader.
---

# Curate an answer bank

Produce playable pack JSON and a short record of coverage, scoring decisions and grader results. Use the [Demo pack](../../../content/packs/professor-demo.json) for the data shape and [curation evidence](../../../docs/evidence/demo-sets.md) for worked examples. For a repeatable family of prompts, inspect the existing [generator](../../../pipeline/generate.js) and its family definitions before duplicating extraction logic.

## Define what earns credit

- Turn the idea into a single question with an answerable membership rule. Set the entity type, place, time or version where it affects ordinary guesses. Record a reasonable assumption when it is easy to reverse. Ask for clarification when choosing a meaning would materially change the set and the requester’s intent is unclear. For an automated submission with no coherent, verifiable interpretation, return a short rejection before collecting candidates.
- Before opening the source list, write a few independent guesses with expected outcomes. Include an obvious answer, a legitimate obscure one, an alternate spelling and a plausible miss. Use these later to detect holes the source itself cannot reveal.

## Collect and reconcile

- **Closed roster.** Start with the authoritative enumeration for the scope, such as an award roll, a versioned command reference or an official directory. Capture its date or version. Use stable source identifiers to check joins, duplicates and omissions. Account for all rows, including co-winners, documented synonyms and exclusions. A campus directory, for example, may also list satellite properties. Cross-check scope against the map.
- **Open category.** Combine sources with complementary coverage, then audit against answers likely to come up in the room. For tech companies, a public index gave a measurable base, and industry rosters and private-company lists filled gaps. Verify disputed candidates using a primary source. Report what the bank covers and likely gaps. Treat the source count as a reconciliation target only for the slice it actually enumerates.
- Use an LLM to suggest missing candidates, spelling variants or rarity judgments. Verify suggested candidates where sources are available. If usable sources are limited and fallback is in scope, a plausible, internally consistent draft can still be useful. Record which entries relied on fallback and keep the confidence claim proportional to the checks. A published trivia archive can help calibrate membership and scoring conventions. Its past tiers reflect a different audience.

## Assign aliases and tiers

- Store one record per scored answer with a stable ID, canonical name, explicit aliases, and tier. Merge forms that deserve the same score. Keep distinct entities separate when players can reasonably identify either one. Award short names, initials, codes and alternate spellings only when their intended match is defensible and unique across the round. A documented alias such as `git stage` can map to `add`. An ambiguous guess such as `Moody` can stay outside the bank.
- The [grader](../../../src/game.js) normalizes Unicode with NFKC, lowercases and collapses whitespace. It preserves meaningful punctuation and accents, so add defensible variants explicitly and keep distinctions such as `C`, `C#` and `C++`. Spelling and semantic suggestions are separate from the exact answer key.
- Score recall under the answer clock for the intended players. Prefer a signal that matches the prompt, such as survey usage for programming languages, campus familiarity for buildings, or everyday versus specialist commands. Pick a few anchors spanning the four tiers before scoring the rest. Record any proxy, cutoff or judgment call that affects a visible cluster. Use the game’s existing tiers from [src/prompts.js](../../../src/prompts.js): `plankton` (10), `schooler` (30), `rare` (60), `deep-cut` (85). Tier sizes can vary with the set. Label estimates as estimates.

## Verify and hand off

- Store the primary source on the prompt and put additional sources, retrieval date, scope, reconciled counts and meaningful exclusions in the evidence. For a hand-curated pack intended for review, keep one answer per line and group by tier, alphabetizing within each tier where practical. Share a direct link to the prompt in the JSON, the answer and tier counts, and the few borderline choices that matter.
- Load and prepare the actual pack to validate schema and catch normalized alias collisions. Grade every stored name and alias, then run the independent guesses through the same index. Assert acceptance, canonical name and points on positives, and rejection on negatives. A correctly parsed JSON file can still miss common guesses or assign a disputed alias to the wrong record. If time permits, collect first guesses from someone who has yet to see the bank to check classroom recall.
- Use a host-room smoke test when the request includes playability or pack integration. Check selection, reveal and scoring. Follow the repository’s PR checks when publishing a change.

From the repository root, pass the pack path to this check. Extend the probe list with the independently chosen guesses for the new round.

```sh
node --input-type=module - content/packs/professor-demo.json <<'JS'
import assert from 'node:assert/strict'
import { loadDemoPack, prepareRounds } from './server/demo-pack.js'
import { gradeAnswer } from './src/game.js'
import { tiers } from './src/prompts.js'

const pack = loadDemoPack(process.argv[2])
const rounds = prepareRounds(pack.prompts)
for (const [i, prompt] of pack.prompts.entries()) {
  for (const answer of prompt.answers) {
    for (const guess of [answer.name, ...answer.aliases]) {
      assert.deepEqual(gradeAnswer(rounds[i].answers, guess), {
        accepted: true,
        name: answer.name,
        tier: answer.tier,
        points: tiers[answer.tier].points,
      }, `${prompt.id}: ${guess}`)
    }
  }
  console.log(prompt.id, prompt.answers.length)
}

// Each probe is [prompt ID, guess, expected canonical name or null, points].
const probes = []
for (const [id, guess, name, points] of probes) {
  const round = rounds.find(candidate => candidate.id === id)
  assert.ok(round, id)
  const result = gradeAnswer(round.answers, guess)
  assert.equal(result.accepted, name !== null, guess)
  if (name !== null) {
    assert.equal(result.name, name, guess)
    assert.equal(result.points, points, guess)
  }
}
JS
```
