# Player-submitted prompts evidence

## 2026-12-02 · Generation backend and queue

Jason scoped the showcase. Codex added the generation and queue modules on `player-submissions` from `main` at `0ed8ef3`.

- **Source-backed fixture.** The model stub mapped “solar system planets” to the checked-in NASA-backed set. The published pack labels it source-backed and retains its fixed tiers. Neptune earned 85 points and Pluto was rejected.
- **Fallback fixture.** The model stub refined “coding languages” to “Name a programming language.” Its AI-generated bank accepted “JS” as JavaScript and retained “C” as a valid answer. An alias claimed by two answers was omitted.
- **Rejection and failure.** An impossible idea was rejected before answer generation. The Postgres test also distinguished a nonsensical idea from a provider outage and kept both out of the ready list.
- **Recovery.** Local Postgres rejected a second claim before expiry. A fresh pool recovered the expired claim, published one pack, and refused a write from the old worker. The status and list queries returned metadata alone.

`npm test` passed 68 checks with `TEST_SUBMISSIONS_DATABASE_URL` pointed at a temporary local Postgres instance. To reproduce the database check, set that variable to a test database with schema creation privileges and run `node --test test/submission-store.test.js`. The test uses its own disposable schema.

`npm run test:multiplayer` passed all nine browser regressions after installing Chromium into a temporary Playwright cache. `npm run test:classroom` passed with 30 scripted players and seven rounds.

## 2026-12-02 · Submit and play in separate browsers

Jason gave this branch precedence for the host selection flow. Codex integrated the submission page and host picker from `main` and tested them with a temporary Postgres database and local HTTP model stub.

- A phone submitted “planets”, reloaded during tracking, and saw “Name a planet in our solar system” marked Source-backed. A host already in a lobby saw it appear and was able to select it. Neptune and Mars earned 850 m and 100 m.
- “asdf qqq” returned a rejection reason and did not call answer generation. “coding languages” returned “Name a programming language.” marked AI-generated. In the hosted round, “Unobtainium” earned the normal retry, “JS” scored as JavaScript for 100 m, and Rust earned 300 m.
- A new prompt reached ready while the coding round was active. That room retained its pinned prompt and scores. The public ready list carried only IDs, question wording and the generation method.

`npm test` passed all 68 checks and the rebuilt multiplayer suite passed all 10 browser tests with `TEST_SUBMISSIONS_DATABASE_URL` set. The expanded submission browser fixture, including the scored source-backed round and concurrent publication, passed in 9.2 s for the full scenario. The classroom rehearsal passed with 30 players and seven rounds.

The real-provider rehearsal remains pending. Record its idea, refined wording, source or fallback, generation time and observed score once the live model and database are configured.
