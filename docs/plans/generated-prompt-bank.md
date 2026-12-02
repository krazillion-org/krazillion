# Generated prompt bank

**Status — Planned 2026-12-02, not started. Feature 10 in the [feature overview](feature-overview.md).** Milan and Claude. Stage A (generated packs with spelling suggestions) is for the demo. Stage B (meaning-based suggestions, Postgres, play data) comes after it. It takes over the unclaimed "Select a large demo answer bank" row on the [status page](../status.md), and its labelled guesses feed the [close-answer suggestions](close-answer-suggestions.md) evaluation.

## Why

- **Krazillion has 7 prompts.** The built-in packs in [`src/prompts.js`](../../src/prompts.js) and [`src/packs.js`](../../src/packs.js) are written by hand, so games repeat quickly.
- **We want hundreds of prompts for the demo, and thousands later,** each with as many answers as its subject has: 8 for some, 5,000 for others.
- **No one should write or approve them by hand.** Prompts, answers, aliases and tiers are generated from open data (Wikidata first) and checked automatically.
- **Hosts choose a topic or Random,** never individual prompts.

## Decisions in this plan

| Decision | Choice | Alternatives considered |
| --- | --- | --- |
| Where the bank lives | **Stage A: generated demo-pack JSON files in the repo,** one per topic, loaded when the server starts. **Stage B: Postgres,** once the bank outgrows memory or we want play data | Postgres from the start: weeks more work and a new service to run on demo day, for a bank that fits in memory at demo size |
| Pack format | Jason's demo-pack JSON ([`server/demo-pack.js`](../../server/demo-pack.js)), with optional `topic` and `family` fields. It is also Stage B's import format | A new format |
| Where answers come from | **Open data:** Wikidata first, later WordNet, Wiktionary and specialized datasets | An LLM writing answer lists: it invents some answers and misses others, and a missing answer is the worst bug this game can have |
| What an LLM does | Phrases prompts, judges quality and safety, spot-checks answers, and writes descriptive test guesses. **Never the source of answers.** It runs only in the generator on a laptop, never on the game server | — |
| Who approves | **Nobody, per prompt or per template.** Fixed rules and an LLM judge decide; one audit measures the result | Approving templates (Milan decided against it on 2026-12-02); reviewing prompts |
| Tiers | **Answer popularity within the prompt,** from Wikipedia page views or the number of language editions | Hand-written tiers, as today |
| How a host chooses prompts | **A topic or Random.** In Stage A each topic is one pack, and **Mixed** draws from all of them | Picking prompts one by one: slow, and it spoils the surprise for a host who also plays |
| Where topics come from | **The generator.** Each family maps to one topic in a short fixed list in `pipeline/rules.js` | An LLM tagging every prompt: less predictable; used only for families the map doesn't cover |
| Grading | **Unchanged: exact answers and approved aliases only.** Everything looser is a private **Use [answer]** suggestion the player chooses to tap, as in Krillion's autocorrect preview. The buzzer still grades the last draft exactly | Accepting near-misses automatically: the game would decide for the player, and plurals were ruled out on 2026-11-26 |
| Suggestions in Stage A | **Spelling only,** made smarter | Meaning-based suggestions now: never measured on real data or on Render's CPU |

Record these in the [decision log](../project-brief.md) when building starts.

# Stage A: generated packs with spelling suggestions

## A1. The generator, one family end to end

Prove the pipeline on about 50 prompts from one family before scaling.

1. **Where it lives.** Put the generator in `pipeline/`, run by `npm run bank:generate -- <family>`. It runs on a laptop. The game server never imports it. Cache every fetched response in a gitignored `pipeline/.cache/`, so reruns don't refetch.
2. **Candidates.** Pick one family, for example "Name a film directed by {director}". Query Wikidata for directors with 8–100 films that have English labels.
3. **Answers.**
   - For each candidate, fetch the items: QIDs become answer IDs, plus English labels, Wikidata descriptions, and Wikipedia page views or language-edition counts.
   - **Aliases:** alternative names and Wikipedia redirects.
   - **Names are cleaned:** remove disambiguation in brackets, so "Mercury (planet)" becomes "Mercury".
4. **Tiers.** Rank answers by popularity within the prompt. Starting split, tunable: the top 40% `plankton`, the next 30% `schooler`, the next 20% `rare`, the last 10% `deep-cut`.
5. **Wording.** An LLM turns each candidate into a question ("Name a film directed by Christopher Nolan").
6. **Topic.** The family's entry in `pipeline/rules.js` gives its topic, for example films by director → Movies & TV. A family with no entry gets one from the LLM, chosen from the fixed list only.
7. **Output, all committed:**
   - `content/packs/<topic>.json`: a demo pack per topic (pack ID `movies`, name "Movies & TV"), with `topic` and `family` on each prompt and the source URL as `source`;
   - `content/reports/<topic>.json`: every rejected candidate and why;
   - `content/labels/<topic>.json`: labelled test guesses for Stage B, written now while the data is loaded:
     - **correct guesses phrased differently:** a few aliases or redirects per prompt, held back from the pack with their answer ID;
     - **wrong guesses:** items of the same kind that aren't answers (films by other directors), labelled `no_match`;
     - **descriptive guesses:** an LLM turns an answer's description into how a player might describe it.

     Each is tagged as tuning or held-out.
8. **Service rules.** Respect each service's terms:
   - a descriptive `User-Agent` without personal details;
   - Wikidata Query Service's rate limits and 60-second timeout.

   Wikidata is CC0. Wikipedia text and redirects are CC BY-SA, so credit them on the site.
9. **Secrets.** The LLM's API key stays on the laptop that runs the generator. It is never committed and never needed on Render.

**Done when** one command produces about 50 prompts, a rerun with the same cache produces identical files, every pack passes `validateDemoPack`, and the labels file loads in `npm run eval:suggestions`.

## A2. Automatic checks

Every candidate passes these or goes into the report with its reason. Nothing goes to a person.

**Fixed rules** in `pipeline/rules.js`, changed through pull requests:

- **Properties never used, because they're sensitive:** religion, ethnicity, sexual orientation, medical conditions, cause of death, criminal convictions, and other sensitive facts about living people.
- **Properties never used, because they make boring prompts:** sex or gender, "instance of human" on its own, identifiers, catalogue codes and dates.
- **Limits:**
  - between 8 and 5,000 answers;
  - every answer has an English label;
  - the subject is popular enough to be recognizable.
- **A mix of famous and obscure answers.** If popularity is nearly flat, tiers mean nothing, so reject the prompt.
- **Aliases.** An alias that points to two answers is dropped from both. If two canonical names collide, the prompt is rejected.
- **Cross-check.** Where a matching Wikipedia "List of…" page exists, its count must roughly agree with ours. A large gap means Wikidata is incomplete for that prompt.
- **No near-duplicate prompts** across packs (same family and value, or near-identical wording).

**LLM judge**, with a fixed rubric:

- **It scores each prompt on:**
  - whether it's a closed, checkable set;
  - whether players will know some answers;
  - whether it's fun;
  - whether it's safe.
- **It checks a sample of 10 answers** against their descriptions.
- **It runs twice.** Keep a prompt only when both runs pass.
- **It's cached by prompt content,** so a rerun costs nothing for unchanged prompts.
- **The provider and model** are chosen when building, from current pricing.

**Done when** the 50 prompts from A1 are kept or rejected with reasons, a deliberately bad candidate (sensitive property, flat popularity, too few answers) is rejected for the expected reason, and the judge's cost per 1,000 prompts is recorded in the evidence file.

## A3. The server plays several packs, and Mixed

1. **Load every pack at start-up.**
   - [`server/index.js`](../../server/index.js) loads every file in `content/packs/` at start-up, through `loadDemoPack`.
   - Each file becomes one lobby pack, beside the built-in Starter and Classroom packs. Those stay as regression fixtures.
   - The single `--demo-pack` flag and its meaning-based path keep working as they are until Stage B.
2. **Add a Mixed pack** that draws from every generated pack. Make it the live default.
3. **Variety rules when a game starts:**
   - no prompt twice in one game;
   - at most one prompt per family (so not two "films by director" prompts), unless the pack has too few families to fill the game;
   - Mixed spreads across topics before repeating one.
4. **Lobby wording.** Relabel the lobby's Pack setting as **Topic**, with Mixed shown as "Random". The phone summary reads like "Movies & TV · 7 rounds · 25 s answers".
5. **The live site.** Change `startCommand` in [`render.yaml`](../../render.yaml) to load the content. It takes effect at Milan's next manual deploy. Don't change `autoDeployTrigger`.

**Done when:**
- a game on one topic draws only that topic's prompts;
- Mixed never repeats a prompt, or a family when it doesn't have to;
- the lobby and phone summary show the topic, checked in a browser after `npm run build` and a restart;
- `npm test`, `npm run test:multiplayer` and `npm run test:classroom` pass;
- start-up time and heap with all packs loaded are recorded.

## A4. Smarter spelling suggestions

Grading doesn't change. Only [`server/suggestions.js`](../../server/suggestions.js) does: it proposes an answer in more cases, and the player still taps **Use [answer]** to take it.

1. **Loose matching.** At load time, also index every name and alias under a loose form. The loose form:
   - removes accents ("Pokémon" → "pokemon");
   - drops punctuation and hyphens ("Spider-Man: No Way Home" → "spiderman no way home");
   - drops a leading "the";
   - reduces a simple plural to its singular ("gases" → "gas", "cities" → "city").

   A guess whose loose form equals exactly one answer's loose form gets that suggestion: "beatles" → **Use The Beatles**.
2. **Typo tolerance.** Typos are counted on the loose form:
   - one edit for guesses of 4–9 characters, as today;
   - up to two edits for guesses of 10 or more.
3. **Ambiguity.** If more than one answer qualifies at any step, suggest nothing, as today.

**Done when:**
- tests cover:
  - accents, punctuation, a leading "the" and plurals;
  - two typos in a long answer, and two typos in a short one (no suggestion);
  - two answers sharing a loose form (no suggestion);
  - an exact answer (scores at once, no suggestion);
  - the buzzer still scoring an untapped "beatles" as zero;
- the 30-player benchmark against the 10,000-answer pack keeps 95% of suggestions under 150 ms, as the [suggestions plan](close-answer-suggestions.md) requires.

## A5. Scale to a few hundred prompts

1. **Find more families automatically.**
   - For common Wikidata classes (film, city, band, species, book, sports team, and so on), and each property linking them to another item, count the items per value.
   - Combinations inside the limits become candidates.
   - The same rules and judge from A2 decide which are kept.
2. **Target for the demo:** a few hundred prompts across 5–8 topics.
3. **Memory and start-up.** Jason's loader used about 6.6 MiB of heap per 10,000 answers, so 100,000 answers is roughly 70 MB. Measure start-up time and heap on the deployed server, and keep the total well below Render's 512 MB.

**Done when** the packs hold at least 300 prompts across at least 5 topics, and start-up time and memory on Render are recorded in the evidence file.

## A6. One quality audit

This is a measurement, not an approval step.
1. Draw 100 random prompts.
2. One partner marks each good or bad, with a reason.
3. Record the share that are good in `docs/evidence/generated-prompt-bank.md`, as a quality number for the course.

If it's low, tighten the rules or the judge, regenerate, and audit again.

# Stage B: later

Start each part only when Stage A is merged and the need is real.

## B1. Meaning-based suggestions for generated packs

1. **Several packs.** Let the shortlist worker hold vectors for several packs, not one. Build `.suggestions.bin` per pack at Render build time (this downloads MiniLM; record the build time) or upload them.
2. **Measure with the labelled guesses from A1.** Run `npm run eval:suggestions` on the tuning split:
   - how often the right answer is in the shortlist;
   - how often a suggestion is wrong on `no_match` guesses.

   Then check the chosen cutoff once on the held-out split.
3. **Choose between:**
   - **meaning only,** with a strict similarity cutoff: free per guess, more risk of wrong suggestions;
   - **meaning plus Jev:** a paid call per unresolved guess.
4. **Measure on the live server.** Encoding each unresolved guess is the one CPU cost during play, and Render's free instance has a small fraction of a CPU.
   - Script 30 players sending unresolved guesses at once.
   - Record p50 and p95 time to suggestion, attempts skipped because the queue was full, and memory.
   - If it's too slow: cache encodings of common guesses, or use a paid instance on demo day.

## B2. Postgres, when the bank outgrows memory

**Trigger:** start-up time or memory on Render becomes a problem, or we want play data (B3).

1. **Stack.** Postgres with `pgvector` and `pg_trgm`. Hosted on Neon (free plan, doesn't expire, pauses when idle); check current limits first. Tests use [PGlite](https://pglite.dev/) in-process, so `npm test` needs no Docker or network.
2. **Tables:**
   - `sources`;
   - `topics`;
   - `prompts`, with family, topic, status (`published` or `retired`) and quality scores;
   - `answers`, with QID, tier, description, popularity and `embedding halfvec(384)`;
   - `aliases`, with **normalized text unique per prompt**, the demo-pack collision rule as a database constraint;
   - `bank_versions`.

   `normalizeAnswer` writes the normalized columns.
3. **Migration.** `npm run db:import` loads the `content/packs/` files unchanged. The generator then writes to the database directly.
4. **Rooms stay in memory.** At Start, a room loads only its own prompts' answers, aliases and vectors, then uses `prepareRounds` as now. It can load the next prompt's vectors during its preview. All search during play stays in memory on the current prompt; there's no database query per guess.
5. **`pgvector` and `pg_trgm` serve the offline generator:** finding near-duplicate prompts, matching "List of…" entries to Wikidata items, and linking unmatched guesses to items (B3).
6. **Deploying.** Add `DATABASE_URL` to `render.yaml` as a secret, and run migrations before start. Without `DATABASE_URL`, the server falls back to the JSON packs.

## B3. Play data retires bad prompts

1. **Record** each round's answer counts and each submitted guess: normalized text, matched answer or none, and whether it was a suggestion. No player names. Mention this on the site.
2. **Retire prompts automatically** after enough plays:
   - **too hard:** almost nobody scores;
   - **too easy:** everyone gives the same answer;
   - **missing answers:** many players type the same unmatched guess.
3. **Feed back.** Frequent unmatched guesses that resolve to a Wikidata item of the right kind become new answers or aliases. They also become real labelled guesses for B1.
4. **Later:** tiers can come from how often players give each answer, as the [user-submitted prompts design](feature-overview.md#rarity-from-play) describes.

## B4. Thousands of prompts

- **Bulk data.** Use Wikidata dumps or the QLever query service instead of the public endpoint.
- **More sources:** WordNet ("Name a type of {thing}"), Wiktionary (word prompts) and specialized datasets where the licence allows. Tag prompts that only these looser sources produce as lower confidence.
- **Vector storage.** Store vectors at half precision: a million answers is about 0.8 GB. Compute vectors only for prompts that get played if the database plan is too small.

## Risks and limits

- **Coverage is uneven.** People, places, creative works, species and organizations generate well. Vaguer topics ("Name something in a kitchen") are noisier.
- **Wikidata is incomplete in places.** The cross-check catches large gaps, and players will find the rest. B3 turns that into fixes.
- **Unsafe or tasteless prompts** are the main risk without approval. The property lists and the judge reduce it, and the audit measures it.
- **Looser spelling suggestions can occasionally point at the wrong answer.** The player still chooses whether to tap, and grading stays exact.
- **Repo size.** A few hundred prompts is a few megabytes of JSON. Thousands belong in Stage B's database.

## Checks before each pull request

Run `npm test`, `npm run test:multiplayer` and `npm run test:classroom`, and say in the pull request which ones ran. Put dated results in `docs/evidence/generated-prompt-bank.md`.
