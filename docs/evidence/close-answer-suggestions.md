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
