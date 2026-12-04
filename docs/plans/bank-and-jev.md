# Demo pack, generated topics and Jev in one server

**Status — Planned 2026-12-04, not started. Feature 11 in the [feature overview](feature-overview.md).** Milan and Claude. It merges the unmerged `bank-generator` branch ([generated prompt bank](generated-prompt-bank.md), steps A1 and A3) into today's `main`, and extends Jason's Jev suggestions from the Demo pack to every generated topic. Tell Jason before starting, because it changes the suggestion path he built and tuned.

## Why

- **`main` and `bank-generator` have gone separate ways.**
  - `main` serves Jason's hand-picked **Demo** pack: five rounds and 892 answers, in `content/packs/professor-demo.json` ([PR #18](https://github.com/krazillion-org/krazillion/pull/18)). Jev suggestions are on by default for it ([#19](https://github.com/krazillion-org/krazillion/pull/19), [#20](https://github.com/krazillion-org/krazillion/pull/20)).
  - `bank-generator` (`79682cc`) adds the Wikidata generator and five topic packs: Books, Games, Geography, Movies and Music, 250 prompts and about 4,400 answers, plus a **Random** pack. Its server refuses `--demo-pack` together with `--content`.
- **A trial merge on 2026-12-04 conflicted in only three files:** `render.yaml`, `server/index.js` and `README.md`. The real decision is how the two kinds of pack live together.
- **The bank suits Jev.** Nearly every generated answer has a Wikidata description, such as "1926 film directed by Clyde Bruckman and Buster Keaton", which is what Jev needs to match a descriptive guess. The generator also wrote labelled tuning and held-out guesses per topic in `content/labels/`. Those make the first real measurement of the shortlist and Jev possible.

## Decisions

| Decision | Choice | Alternative considered |
| --- | --- | --- |
| What the live server offers | **Demo with Jev, plus every topic and Random, in one server.** Demo stays the default for the class | Keep Demo only on the live site and run topics locally. Less work, but players never see the bank |
| Where Jev runs | **Any prompt with prepared vectors:** Demo, the topics and Random's mix. The built-in Starter and Classroom packs stay spelling-only | Jev for Demo only, as today |
| Is Demo in Random? | **No.** Random draws only from generated topic packs | Include Demo, which would spend the five curated demo rounds in casual games |
| Grading | **Unchanged:** exact answers and aliases only. Jev and spelling only offer a private **Use [answer]** button | — |
| When to trust Jev on topics | **After measuring it on the topic labels** (step 4). Until then the flag defaults on only for Demo | Turning it on everywhere straight away |

Record the first three in the [decision log](../project-brief.md) when building starts.

## Steps

### 1. Merge `bank-generator` into a branch from `main`

1. Branch `bank-and-jev` from the latest `main`, and merge `origin/bank-generator` into it. Don't merge on the old branch.
2. **Resolve the conflicts:**
   - **`server/index.js`:** keep `main`'s Jev startup (on by default, `--no-jev` to turn it off), written with the branch's `argv` variable. Remove the rule that rejects `--demo-pack` with `--content`.
   - **`render.yaml`:** keep `main`'s environment variables (`TYPESAFE_API_KEY`, `KRAZILLION_MODEL_CACHE`). The build and start commands are settled in step 3.
   - **`README.md`:** one Deploy paragraph that describes Demo, the topics and Jev.
3. **When loading `content/packs/`,** skip the file that is also passed as `--demo-pack`, so Demo isn't loaded twice. Leave it out of Random.
4. **Prompt ids must be unique across all loaded packs,** because the shortlist and Jev look prompts up by id. Refuse to start on a duplicate.

**Done when** `npm run start:bank -- --demo-pack content/packs/professor-demo.json` offers Demo (the default), Books, Games, Geography, Movies, Music and Random. Also, the tests from both branches pass: `npm test`, including `test/bank-generator.test.js` and `test/draw.test.js`, plus `npm run test:multiplayer` and `npm run test:classroom`.

### 2. Meaning search for many packs

Today the meaning search takes one pack: `createSemanticSuggestions(demoPack, …)` in [`server/semantic-suggestions.js`](../../server/semantic-suggestions.js), `startShortlist(pack, vectors)` in [`server/shortlist-client.js`](../../server/shortlist-client.js), and one `.suggestions.bin` from `loadVectors`.

1. **Load the vectors for every pack that has a matching `.suggestions.bin`,** and start **one** shortlist worker with all their prompts. One worker means one copy of MiniLM. About 5,300 answers is roughly 8 MB of vectors.
2. **`createSemanticSuggestions` takes all those packs.** It keys prompts by their id, which step 1 made unique, and keeps the existing limits: at most 8 requests in flight, a 1 s timeout, a cache of 512 entries, and coalescing of identical requests.
3. **A pack without vectors**, or with stale ones, is logged once and stays spelling-only. The server still starts.
4. **In `server/index.js`,** replace the check `entry.settings.pack === demoPack.id` with a check that the round's prompt has vectors. That covers topic rooms and Random's mixed rounds.
5. **Add a flag** for which packs use Jev. Jev stays on for Demo by default. **`--jev-topics`** turns it on for the generated topics after step 4's measurement, and `--no-jev` still turns it off everywhere.

**Done when** network tests with a fake Jev, in the style of the existing semantic tests, show:
- a topic room and a Random room get private suggestions for prompts with vectors;
- Starter and Classroom make zero Jev calls;
- a pack without vectors falls back to spelling;
- the existing Demo tests still pass.

### 3. Build every pack's vectors

**Today no generated pack has embeddings.** `.suggestions.bin` files are gitignored, and `build:demo` only prepares the Demo pack. Without them a topic has no shortlist, so Jev is never asked and the topic stays spelling-only.
- Each file holds one MiniLM vector per answer, built from its name, aliases and Wikidata description.
- At guess time the shortlist compares the guess's vector against them: the top 12 by meaning, plus the top 8 by spelling.
- Jev only chooses from that shortlist.

This step makes those files part of every build and every local run.

1. **Replace `build:demo`** with a build that runs `prepare:suggestions` for every file in `content/packs/`. For example, add a `prepare:suggestions -- --all` mode, or a small script that loops over the folder. It reuses unchanged vectors as it does now.
2. **Point `render.yaml` at it,** and start with `--content` plus `--demo-pack content/packs/professor-demo.json`. The Demo pack and Jev stay as `main` has them.
3. **Record** the local build time and the vectors' total size.

4. **Local testing uses the same command,** so a local server has every pack's vectors too. The README says to run it after `npm ci` and again whenever a pack changes.

**Done when:**
- a clean clone builds with the new command;
- every file in `content/packs/` has a matching `.suggestions.bin`;
- the server starts with every pack and logs "Jev suggestions ready" for the packs that use it;
- a descriptive guess on a topic prompt reaches Jev in a local game, such as "that Buster Keaton train movie" for *The General*.

### 4. Measure before trusting it

This is the first real measurement of the meaning search. It runs locally with `TYPESAFE_API_KEY` from the environment, never committed.

1. **Shortlist coverage:** for each topic, run `npm run eval:suggestions -- content/packs/<topic>.json content/labels/<topic>.json` and record how often the intended answer reaches the shortlist, with misses listed.
2. **Jev on the tuning split:** use `--jev-tuning` with Jason's timed-trivia instructions. Record:
   - correct suggestions;
   - wrong suggestions on `no_match` guesses;
   - valid guesses that got no suggestion;
   - cost per 1,000 guesses.
3. **Check the chosen cutoff once on the held-out split** (`--jev-held-out`), keeping 0.90 unless the tuning split clearly favours another value.
4. **Decide.** Turn on `--jev-topics` in `render.yaml` only if wrong suggestions on `no_match` guesses stay rare (aim for under 5%) and the cost is acceptable. Otherwise the topics stay spelling-only, and the findings go to the [generated prompt bank](generated-prompt-bank.md) plan.

**Done when** the numbers above are in `docs/evidence/close-answer-suggestions.md`, and the decision is in the decision log.

### 5. Ready to deploy

- **Before the next manual deploy:** set `TYPESAFE_API_KEY` on the Render service, and run `npm test`, `npm run test:multiplayer` and `npm run test:classroom`.
- **After deploying:**
  - record the build time on Render;
  - record the start-up time and memory with every pack, the vectors and MiniLM loaded, against the free plan's 512 MB;
  - check time-to-suggestion for a few unresolved guesses on the live site.
- **If memory is too tight:** keep only Demo's vectors live, or use a paid instance for demo week.

## Risks

- **Memory on the free plan.** MiniLM and its runtime now load at start-up on Render, which hasn't been measured. Step 5 measures it, and the fallback is spelling-only topics.
- **Wrong suggestions.** Wikidata descriptions are short. Jev may confuse similar items, such as films with the same name. The cutoff, the `no_match` labels and the player's tap are the safeguards.
- **Cost.** It's one paid call per unresolved, uncached guess. Step 4 measures it before topics go live.
- **Two owners.** Jason tuned the Jev path, and this changes how it's wired. Share the plan with him first.
