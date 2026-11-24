# Krazillion

A course project exploring a live, multiplayer version of Krillion's Daily Dive. A three-round solo dive is playable locally.

Start with [the project brief](docs/project-brief.md). [The reference-game notes](docs/reference-game.md) separate observed Krillion behavior from our proposed changes. [The proposal draft](docs/proposal-draft.md) is the submission working copy. Course requirements are in `project-guidelines/`.

When a decision changes, update the brief's decision log and the proposal if it is affected. Keep evidence for design choices, tests, and debugging alongside the code as the project develops.

## Developing together

Start with the [current status and available tasks](docs/status.md). The [implementation roadmap](docs/roadmap.md) gives the proposed build order and a completion check for each stage. The [root agent instructions](AGENTS.md) explain how to claim work, improve the development environment, and leave a handoff another partner or agent can use.

## Play locally

Install Node.js 24 and use its bundled npm. From the repository root, run:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite, normally `http://localhost:5173`. Select **Begin Descent**. Each round gives you 3 seconds to read and 25 seconds to submit. You can retry until the answer deadline.

Run `npm test` for the game rules and `npm run build` to produce the static site in `dist/`. The [solo handoff](docs/solo-loop.md#acceptance-transcript) gives a browser walkthrough with expected results.
