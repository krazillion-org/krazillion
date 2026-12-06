# Close-answer suggestions evidence

## 2026-11-28 · Shared pack and spelling

Jason and Codex prepared a seeded 10,000-answer prompt in about 10 ms with a
6.6 MiB JavaScript heap increase in the Node test. The tests verify that rooms
share the prepared index, score independently and reject ambiguous aliases.

The 30-client WebSocket rehearsal measured 20.0 ms p95 on loopback. One
confirmation scored 100 m and 29 unconfirmed typos scored zero at the buzzer.
The browser walkthrough checks private confirmation with one host and two
independent player sessions.

## 2026-11-28 · Shortlist preparation and evaluation

The pinned MiniLM encoder prepared 10,000 vectors in about eight seconds on
this laptop. A repeat reused all vectors. The evaluation command then queried
the actual worker against the 10,000-entry synthetic bank. The largest of
three smoke-test retrieval times was 17.7 ms. The labeled synthetic examples
exercise the command. Representative quality measurement needs a sourced
bank and held-out guesses.

## 2026-11-28 · Multiplayer and opt-in Jev

All 43 Node tests and four Chrome tests passed. The automated classroom rehearsal scored all 30
players as expected across seven rounds. In Chrome, one host and two player
sessions finished at the expected 1,300 m and 900 m depths. A separate Chrome
check with 30 concurrent sockets measured a 33.3 ms p95 for local spelling
against the synthetic 10,000-answer prompt.

The semantic load test used a fake provider and the same 10,000-answer pack.
It measured 1.6 ms p95 for immediate retry feedback. Of 30 concurrent attempts,
eight reached the provider, 22 skipped at capacity, three timed out and one
returned an error. One player confirmed a suggestion for 600 m and the other
29 scored zero. Network tests verified spelling bypass, private delivery,
suppression after edit, retry, reconnect and the deadline, and zero semantic
calls for both built-in packs. The real worker and synthetic queries were
checked separately from this fake-provider rehearsal.

Live Jev quality, latency and costs are pending a sourced demo bank, labeled
guesses and TypeSafe credentials. The evaluator can sweep thresholds on the
tuning split, check the chosen threshold on held-out guesses and report usage.

## 2026-12-03 · Trivia instructions

Jason and Codex compared the original and timed-trivia instructions on 25
guesses using Jev 1.14.0. Each guess received one call per instruction set
with the same hand-picked candidates and descriptions. At the 0.90 cutoff,
the original suggested 18 of 21 intended answers and gave a suggestion for
one of four ambiguous guesses. The trivia instructions suggested 17 of 21
and withheld all four ambiguous guesses. They withheld both “middle of eye”
(Pupil, 0.86) and “eye color part” (Iris, 0.84). We kept the trivia wording
and 0.90 cutoff to favor fewer misleading suggestions.

The 50 calls took 85–156 ms each and used 28,796 input tokens. This measured
the judge with supplied candidates. Next, evaluate fresh Demo pack guesses
with embedding retrieval included.

## 2026-12-03 · Demo startup and manual check

Jason and Codex ran the five-round Demo build, which prepared 892 answer
vectors. Two players joined a local room with Demo and Pack order selected.
On “Name a programming language.” a player submitted “the one with goroutines”.
With the server key and default settings, the game offered **Use Go**.
Confirming it locked in Go for 30 points. With the same key and `--no-jev`,
the same submission returned ordinary retry feedback without a suggestion.

## 2026-12-04 · Demo, generated topics and Jev in one server

Milan and Claude, on `bank-and-jev`, following [the plan](../plans/bank-and-jev.md).

- **Merge.** `bank-generator` (generated topic packs and Random) merged into `main` (Jason's Demo pack with Jev). Only `render.yaml`, `server/index.js`, `README.md`, `docs/README.md` and `docs/status.md` conflicted.
  - The generated-pack test assumed every file in `content/packs/` was generated, so it now skips the curated `professor-demo.json`.
- **One server for everything.**
  - `--demo-pack` now works with `--content`. The Demo file is skipped in the topic folder, and Random draws only from the topics.
  - Prompt ids must be unique across all loaded packs.
  - The meaning search covers any prompt whose pack has prepared vectors, through one shortlist worker, so MiniLM loads once.
  - Jev is on for Demo by default. `--jev-topics` adds the topics, and `--no-jev` turns it off.
  - A pack without vectors stays spelling-only.
- **Vectors for every pack.**
  - `npm run prepare:suggestions -- --all` prepared all six packs (5,269 answers, 8.4 MB, gitignored) in 9.6 s on Milan's laptop, including the model's first load.
  - A rerun reused every vector in 0.2 s.
  - `render.yaml` now builds with `build:all` and starts with `start:all`.
- **Memory (RSS, local):**

  | Server configuration | RSS |
  |---|---|
  | Spelling only (no key) | 84 MiB |
  | Jev for Demo | 240 MiB |
  | Jev for Demo and every topic | 281 MiB |

  Render's free plan allows 512 MB, so measure there after the next deploy.
- **Shortlist coverage on the generated labels.** This measures how often the intended answer reaches the 20-answer shortlist, with no Jev call:

  | Topic | Tuning | Held-out |
  |---|---|---|
  | Books | 25/26 | 9/11 |
  | Games | 24/25 | 6/6 |
  | Geography | 23/23 | 11/11 |
  | Movies & TV | 20/23 | 13/14 |
  | Music | 24/26 | 12/14 |
  | **Total** | **116/123 (94%)** | **51/56 (91%)** |

  - Retrieval took about 2 ms at p95.
  - The misses are mostly foreign-language or alternate titles held back as aliases ("Den siste glæde", "L'assedio", "Obtener Un Si"), which neither meaning nor spelling links to the English name.
  - This is just under the [suggestions plan](../plans/close-answer-suggestions.md)'s 95% target.
- Gate:
  - `npm test` passed 79 tests, adding a network test with a fake Jev. It checks that Demo, a topic with vectors and Random's rounds get suggestions, while a topic without vectors and the built-in packs don't, and that Demo is the default and isn't in Random. It also adds a duplicate-prompt-id test.
  - Planted bugs each failed a test: Jev for the Demo pack only, no duplicate-id check, and Jev for packs without vectors.
  - `npm run test:multiplayer` passed 9 tests, and `npm run test:classroom` passed with 30 players and 7 of 7 rounds.
- **Not yet measured:** Jev itself on the topic labels (`--jev-tuning`, then `--jev-held-out`): correct and wrong suggestions, and cost per 1,000 guesses. That needs `TYPESAFE_API_KEY`, which isn't in this shell. Until then the topics stay spelling-only in `render.yaml`.
- **Turned on for topics.** Milan tested Jev on the generated topics locally with his key, and it worked. `render.yaml` now starts with `--jev-topics`. The eval measurement above (wrong suggestions and cost per 1,000 guesses) is still to run.

## 2026-12-06 · Committed size and memory measurement

Milan and Claude. The sizes and memory figures from 2026-12-04 were read by hand with `ls` and `ps`. The course rubric asks for the script behind every cited number, so [`scripts/measure-memory.js`](../../scripts/measure-memory.js) (`npm run measure:memory`) now produces them.
- **Command:** `npm ci`, `npm run prepare:suggestions -- --all`, then `npm run measure:memory`, on Milan's laptop with Node 22.
- **Size on disk:**

  | Pack | Answers | JSON (MiB) | Vectors (MiB) |
  |---|---|---|---|
  | books | 1,042 | 0.27 | 1.65 |
  | games | 990 | 0.32 | 1.57 |
  | geography | 296 | 0.13 | 0.47 |
  | movies | 1,122 | 0.30 | 1.78 |
  | music | 927 | 0.23 | 1.47 |
  | professor-demo | 892 | 0.09 | 1.41 |
  | **Total** | **5,269** | **1.35** | **8.35** |

- **Memory (RSS, MiB),** starting the server as `npm run start:all` does and sampling 3 s after it's ready:

  | Server configuration | Run 1 | Run 2 |
  |---|---|---|
  | Spelling only (no key) | 84 | 84 |
  | Jev for Demo | 250 | 240 |
  | Jev for Demo and every topic | 284 | 281 |

  The two Jev configurations vary by about 10 MiB between runs; the second run matches the 2026-12-04 figures. Render's free plan allows 512 MB.
- **Not measured:** the same numbers on Render itself.
