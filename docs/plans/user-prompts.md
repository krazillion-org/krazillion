# Player-submitted prompts

**Status — Implemented locally on `player-submissions` from `main` at `0ed8ef3`. A real provider run is pending. Jason owns this showcase.**

Anyone can submit a short idea and track it until a host can select the resulting question for one scored round. Submitters can play their own prompt. The host can also use the existing pack controls to choose a prepared game.

## Submission and play

1. Add “Submit a prompt” to the public entry page. `POST /api/submissions` accepts an idea and returns a job ID. `GET /api/submissions/:id` returns its status, refined wording when available, and a brief reason on rejection or failure. Keep the ID in the browser so a reload can resume tracking.
2. A background runner uses a structured model response to refine the idea and decide whether it defines a playable, checkable set. Reject nonsense and impossible ideas before asking for answers. Record the refined question and inclusion rule before staging the answer bank.
3. Use a supported source when it covers the question. The first adapter uses the existing NASA-backed Solar System planet fixture in [`src/prompts.js`](../../src/prompts.js), including its fixed tiers. Check that the request fits the full set. For other viable ideas, ask the model for answers, aliases and estimated tiers. Publish the matching “Source-backed” or “AI-generated” label. Save the source and tier method.
4. Validate the one-prompt pack with `validateDemoPack` and `prepareRounds`. Publish the immutable pack and ready status together. The public list and status endpoint expose metadata only.
5. Add an opt-in community picker to the host lobby. Fetch ready prompts on demand so a new submission appears without a restart. On selection, copy the prepared prompt into that room and set its round count to one. Use the existing room timing and exact-match scoring.

## Storage and integration

Use Postgres for job state and published packs. An expiring claim lets a restarted service reclaim running jobs. A worker can only publish against its current claim. Use the submission ID as the pack ID so a retry cannot create duplicate entries. Distinguish rejected ideas from failed service requests. Keep the worker separate from the room socket handler. Claims use PostgreSQL's row locking for competing workers. [PostgreSQL locking clause](https://www.postgresql.org/docs/current/sql-select.html#SQL-FOR-UPDATE-SHARE)

The base branch supplies the pack validator, grading and room settings. Jason chose the submission flow as the source of truth for host selection, including where it overlaps Milan’s `bank-generator` branch at `79682cc`. The implementation branches from `main` and ships independently. Any later reuse of generated content follows the host selection flow here.

The server accepts a Chat Completions JSON-mode endpoint and a Postgres connection string. Choose the live provider and managed Postgres instance with Jason for the first real run. Local verification uses a temporary database and deterministic HTTP model fixtures. Keep real credentials server-side through the repository’s secrets workflow. [Configuration](../../README.md#player-submitted-prompts)

## Checks

| Exercise | Expected result |
| --- | --- |
| Source and AI generation | A second browser finds the ready prompt, shows the correct label, and plays a scored round. Check a valid answer, an alias and an unknown guess. |
| Nonsensical or impossible idea | Status becomes rejected with a reason before any answer generation. The prompt stays out of the host picker. |
| Reload and interrupted work | A page reload restores tracking. Restarting a worker recovers an expired claim without publishing twice. Ready prompts survive service restarts. |
| Existing games | Publish during play and verify the room keeps its chosen prompt. Run the unit, multiplayer and classroom checks. |

Record fixture results and one real provider run separately in [`docs/evidence/player-submissions.md`](../evidence/player-submissions.md). For the real run, record the idea, refined wording, source or fallback, elapsed time and observed score.
