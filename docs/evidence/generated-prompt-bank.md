# Generated prompt bank evidence

Results for the [generated prompt bank plan](../plans/generated-prompt-bank.md).

## 2026-12-02 · A1: the generator for one family

Milan and Claude, on branch `bank-generator`.

**What was built.** `npm run bank:generate -- films-by-director` generates "Name a feature film directed by …" prompts and writes:
- `content/packs/movies.json`: the demo pack;
- `content/reports/movies.json`: rejected candidates and notes;
- `content/labels/movies.json`: labelled test guesses.

The code is in `pipeline/`, and the tests are in `test/bank-generator.test.js`.

**Result**

| Measure | Value |
| --- | --- |
| Prompts kept | 50 of the 53 candidates checked, from 397 directors with 8–100 feature films and at least 40 Wikipedia language editions |
| Answers per prompt | 1,105 in all, 8 to 60 per prompt |
| Aliases | 862 |
| Tiers | 477 Base camp, 342 Ridge, 213 Summit, 73 First ascent. Answers with equal popularity share a tier, which pushes some up |
| Labelled guesses | 150: 50 held-back aliases (32 tuning, 18 held-out) and 100 "same kind, not an answer" guesses (71 tuning, 29 held-out) |
| Pack size | About 300 KB of JSON |
| First full run | 166 s, 275 requests |
| Rerun from the cache | 0.26 s, no requests. The output was byte-identical (`diff -r` against a copy) |

**Problems found and fixed while building**

1. **The Wikidata Query Service couldn't run the candidate query.**
   - Counting films per director returned HTTP 502 after 38–57 s, twice.
   - The QLever Wikidata endpoint ran a similar query in about 2 s.
   - QLever then also timed out (it reports this as HTTP 429 with an "Operation timed out" message) once the count included the release-date filter and grouping by label. Both moved to the per-director answers query.
   - The generator now uses QLever by default. `KRAZILLION_SPARQL_ENDPOINT` overrides it.
   - A timed-out query isn't retried; a busy-server error is retried up to three times.
2. **Many items have no English label.**
   - The first complete run rejected 92 of 143 candidates for "no English label". Steven Spielberg alone had 20 films without one, including *Jurassic Park* and *The Fabelmans*.
   - Cause: Wikidata now often keeps a name only as a multilingual (`mul`) label.
   - Fix: labels fall back from `en` to the English Wikipedia title, then to `mul`. After that, only 3 candidates were rejected: Peter Jackson, Jean-Luc Godard and Leni Riefenstahl, each with films that have none of the three.
3. **Wikipedia redirects are noisy.**
   - Redirects to *The Dark Knight* and *Inception* include quotations ("Why so serious?"), characters ("Dom Cobb") and links to sections ("Production of the Dark Knight").
   - Only redirects in an allowlist of redirect categories now count as aliases: alternative names or titles, short or long names, other languages, modifications, diacritics. The list is in `pipeline/rules.js`.
   - Redirects to sections are skipped.
   - Misspelling redirects are skipped on purpose: a typo should earn a tap-to-use suggestion, not an exact match.
4. **Wikidata aliases add noise.**
   - Examples: "Dunkirk 2017 film", "Jurassic Park film", "Munich soundtrack", and the dot-encoded old redirect "Aliens .28film.29".
   - The family's `cleanAlias` strips a trailing "(year) film/movie" and drops soundtracks, trailers, novels, screenplays and video games. Dot-encoded aliases are dropped.
5. **Same-named answers are merged, not rejected.** Hitchcock's two *The Man Who Knew Too Much* (1934, 1956) became one answer under the more popular item. The report lists 3 merges in 3 prompts.
   - This differs from the plan's A2 rule, which rejects a prompt with colliding names.
   - Merging is better for players: either film makes the same guess correct.

**First look at the labelled guesses.**
- `npm run prepare:suggestions` encoded 1,105 answers in about 6 s.
- `npm run eval:suggestions -- content/packs/movies.json content/labels/movies.json` ran against them:
  - the meaning shortlist contained the intended answer for 22 of 25 held-back aliases in the tuning split, and 13 of 14 held-out;
  - 7 tuning and 4 held-out guesses were already resolved by spelling or exact match;
  - shortlist p95 was under 2 ms on this laptop.
- This is a small sample of one kind of guess. It isn't a measurement of Jev or of the meaning search in play.

**Not done in A1, and why**
- **No LLM step ran.** No LLM API key was set up.
  - Prompt wording comes from the family's fixed template ("Name a feature film directed by …"), so A1 didn't need one.
  - The topic comes from the family's entry, not the LLM fallback.
  - Descriptive test guesses were skipped.
- **Quality problems for A2's checks to handle:**
  - prompts players may find too obscure (Frank Zappa, Andy Warhol, Norodom Sihanouk);
  - re-release items counted as films (*Jurassic Park 3D*);
  - a few character names among Wikidata aliases ("Sam Fabelman" for *The Fabelmans*).

**Checks**
- `npm test`: 72 tests pass, including the 9 new generator tests. One of them checks that every pack in `content/packs/` is valid and every label points at a real answer.
- `npm run test:multiplayer`: 9 browser tests pass. The first attempt failed to build because this checkout's `node_modules` predated `three` (added in PR #15). `npm ci` fixed it.
- `npm run test:classroom`: 30 players and 7 rounds match the fixture.
- `node server/index.js --demo-pack content/packs/movies.json` starts with "the movies pack (50 prompts)".

**Next:** A2, the automatic checks and the LLM judge.

## 2026-12-02 · Families from a few values, and four more

Milan and Claude, on branch `bank-generator`.

**What changed**
- **Families are now short definitions.** A family is a call to `defineFamily` in `pipeline/families/define.js` with:
  - the property linking an answer to the subject;
  - the kinds of item that count;
  - the wording;
  - optional clean-ups.

  `films-by-director` was rewritten this way, and its regenerated pack kept the same prompts.
- **Four new families**, one per topic. `npm run bank:generate -- all` runs every family.

**Result**, all from one run. A rerun from the cache was byte-identical (`diff -r`).

| Topic pack | Family | Prompts | Answers (per prompt) | Aliases | Rejected | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `movies` | films by director | 50 | 1,122 (8–79) | 952 | 0 of 50 checked | 6 unnamed films left out, 3 merges |
| `music` | studio albums by artist | 50 | 927 (8–59) | 316 | 0 of 50 | 13 merges |
| `books` | novels by author | 50 | 1,042 (8–89) | 580 | 11 of 61 | 77 unnamed novels left out |
| `geography` | countries sharing a land border | 50 | 296 (4–14) | 1,732 | 0 of 50 | Allows 4–20 answers |
| `games` | games in a video game series | 50 | 990 (8–44) | 2,481 | 0 of 50 | 37 merges |

The five packs total 250 prompts, 4,377 answers and about 1.3 MB of JSON.

**Problems found and fixed**

1. **Albums and novels found no candidates at first.**
   - Only 72 items are typed "studio album" (Q208569) directly, and only 91 "novel" (Q8261).
   - Wikidata models them as "album" (Q482994) or "literary work" (Q7725634), with "form of creative work" (P7937) set to studio album or novel. That covers about 81,000 albums and 134,000 novels.
   - The generator now stops with a clear error when a family keeps no prompts.
2. **"Shares border with" (P47) includes maritime and overseas borders,** often without saying so.
   - The first geography run gave France 18 neighbours, the United Kingdom 11 and Japan 5.
   - Maritime pairs such as Germany–United Kingdom and Australia–Solomon Islands carry no qualifier on the statement. But their border items (through P805) are typed "maritime boundary".
   - Now a neighbour counts only when:
     - its border item is a "land boundary" (Q15104814);
     - the statement isn't marked maritime (P5102 Q3089219);
     - it isn't limited to an overseas part (P518, such as France–Brazil via French Guiana);
     - it hasn't ended (P582).
   - Results: France 8 (the metropolitan neighbours), Germany 7, China 14. The UK, the US and Spain dropped out, with fewer than 4 land neighbours.
   - Brazil still lists France, through French Guiana, because Brazil's own statement isn't limited to a part.
   - ISO and sports codes ("DEU", "de", "GER") were aliases and would have been exact answers. Aliases of 3 characters or fewer are dropped for countries, except UAE, DRC, CAR, PRC, ROC, USA and UK.
3. **A prompt was rejected when only a few answers lacked an English name.**
   - The first books run rejected 45 authors because some of their novels have no English name. Those novels are left out now. A prompt is rejected only when more than 25% of its items are unnamed (`maxUnnamedShare` in `pipeline/rules.js`).
   - Still rejected: Homer, Tagore, Anatole France, Flaubert, Gide, George Sand and Pirandello.
4. **Subject names came from Wikidata labels, which can be odd.** Wikidata's English label for Miley Cyrus is "Miley". Subjects are now named by their English Wikipedia title first.

**Quality problems left for A2's checks**
- **Books:** the novels include editions and companion works, such as *Pride and Prejudice and Zombies* and "The Annotated …" editions for Jane Austen, and the six internal "books" of *The Lord of the Rings* for Tolkien.
  - Dropping co-authored items would remove them, but would also reject real answers like *Good Omens*. A missing real answer is the worse error.
- **Music:** some subjects players may find too obscure (Anggun, Lordi, Bing Crosby).
- **Games:** some series are niche (Touhou Project), and several are yearly sports titles (FIFA, eFootball, Football Manager).
- **Geography:** answer names are Wikidata's English labels, so a reveal can show "People's Republic of China" (with "China" accepted as an alias).

**Checks**
- `npm test`: 73 tests pass, run again after the country-code fix. This includes a new test of `defineFamily` and the family list, and the check that every pack and label file is valid.
- `npm run test:multiplayer`: 9 browser tests pass.
- `npm run test:classroom`: 30 players and 7 rounds match the fixture.
- The server starts with each of the five packs ("… pack (50 prompts)").

## 2026-12-02 · A3: every topic pack in the lobby, plus Random

Milan and Claude, on branch `bank-generator`.

**What changed**
- **Starting with the packs.** `npm run start:bank` (`node server/index.js --content`) loads every pack in `content/packs/`.
  - The lobby offers each one as a topic beside Starter and Classroom, plus **Random**, which draws from all of them.
  - Random is the default unless `--pack` names another pack.
  - Startup prints "5 topic packs (Books 50, Games 50, Geography 50, Movies & TV 50, Music 50) and Random".
- **Variety rules for shuffled draws,** in `server/draw.js`:
  - no prompt twice;
  - no family twice until every family in the pool is used;
  - topics spread evenly.

  Built-in prompts have no family or topic, so their draw stays a plain random sample. `prepareRounds` now carries each prompt's `family` and `topic`.
- **Lobby wording:**
  - the "Pack" setting is labelled **Topic**;
  - "Pack order" is now **In order**;
  - the phone summary reads "Starter · 3 rounds · …" rather than "Starter pack · …".

  `e2e/settings.spec.js`, `e2e/multiplayer.spec.js`, `e2e/host-race.spec.js` and `scripts/host-race-shots.js` follow the new labels.
- **Deploying.** `render.yaml` starts with `npm run start:bank`, so the next manual deploy makes Random the live default. Classroom is still in the list.

**Checks**
- `npm test`: 77 tests pass, including:
  - **3 new tests of the draw:** with seeded randomness over 50 seeds, 9 rounds from 3 topics × 2 families use all 6 families first and stay even across topics after every 3 rounds;
  - **a new network test:** the host's choices list the topic packs and Random with their sizes, a 4-round Random game uses 4 families split 2 and 2 across topics, a topic game draws only that topic, and a repeated pack ID is refused.
- `npm run test:multiplayer`: 9 browser tests pass with the new labels.
- `npm run test:classroom`: 30 players and 7 rounds match the fixture.
- **In the browser:** after `npm run build` and `npm run start:bank`, the host lobby showed the Topic label and the options Starter (3), Classroom (7), Books (50), Games (50), Geography (50), Movies & TV (50), Music (50) and Random (250), with Random selected and 10 rounds.

**Next:** A2, the automatic checks and the LLM judge.
