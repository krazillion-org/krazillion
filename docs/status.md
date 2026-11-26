# Current status and handoff

**Latest checkpoint:** Live multiplayer is merged into `main` ([PR #1](https://github.com/jasonoh11/krazillion/pull/1), `b860b4f`). A host and phones can play three-prompt or seven-prompt rooms in the browser, and `npm run test:multiplayer` and `npm run test:classroom` prove the two-player fixture and a 30-player rehearsal. Start with the newest handoff, [Jason’s (2026-11-26)](handoffs/2026-11-26-to-jason.md), for the current state, checks and priorities. [docs/README.md](README.md) explains where everything lives.

**Next action:** Approve or change the four proposed classroom prompts (priority 1 in the handoff), then play on real phones and rehearse on the presentation network (roadmap stage 5).

## Work available now

Claim a row with your name and working branch before starting. Give concurrent tasks distinct files or modules. If both depend on the same data shape, agree on a concrete example first.

| Task | Owner / branch | State and next action | Completion check |
| --- | --- | --- | --- |
| Proposal submission | Unclaimed | Draft has team and contact placeholders. Confirm the Canvas deadline and submission status with both partners. | One partner submits the completed PDF and records the date here. |
| Solo visual polish | Jason and Codex / `solo-loop` | The original field-log presentation was completed and has since been superseded by the gameplay visual polish. | The original browser check is in [`evidence/solo.md`](evidence/solo.md). |
| Main menu visual polish | Jason and Codex / `solo-loop` | Complete in browser. The surface menu offers How to Play and Begin Descent for the three-round dive. | Compared equivalent portrait screenshots and verified the full run at phone, desktop, and short viewport sizes. |
| Gameplay visual polish | Jason and Codex / `solo-loop` | Complete in browser. Prompt, answer, reveal, and results follow the recording’s composition with original scenery. | Compared cropped gameplay and results frames. The full browser fixture passed at four sizes. Physical iPhone keyboard behavior remains for partner verification. |
| Multiplayer flow definition | Jason and Codex / `solo-loop` | The [walkthrough](project-brief.md#host-and-player-walkthrough) supplies the rules for implementation planning. | Covers both roles, answer visibility, buzzer handling, reveal and final ranks. |
| Multiplayer implementation plan | Jason and Codex / `solo-loop` | Six stages documented. The browser proof uses one host and two independent players on one laptop. | Checked fixture scores against the current scorer and pack. Ada earns 10 + 60 + 60 points (1,300 m). Bo earns 30 + 0 + 60 (900 m). Room and browser checks are specified for implementation. |
| First multiplayer room | Milan and Claude / merged in `b860b4f` | Done. Stages 1–6 of the plan are merged into `main` via PR #1. Milan paused development on 2026-11-26. | Met: stages 1–5 browser proof (1,300 m / 900 m) and stage 6 rehearsal (30 players, 7 rounds). Evidence in [`evidence/multiplayer.md`](evidence/multiplayer.md). |
| Approve classroom prompts | Unclaimed (needs Jason and Milan) | Four proposed prompts in `src/packs.js`. Confirm or change the tiers and aliases listed in the [decision log](project-brief.md#decision-log). If tiers change, also update the hand-written points in `scripts/classroom-rehearsal.js`. | Decision log row marked Confirmed, and `npm test` and `npm run test:classroom` pass. |
| Real-phone playtest | Unclaimed | Not started. Follow priority 2 in [Jason’s handoff](handoffs/2026-11-26-to-jason.md): keyboards, app switching, reload, duplicate creatures, chart readability. | Device models and results recorded in [`evidence/multiplayer.md`](evidence/multiplayer.md). |
| Presentation-network rehearsal | Unclaimed | Not started. Check first that phones can reach the laptop on the classroom Wi-Fi, and choose a fallback network if not. | Roadmap stage 5: client count, procedure, expected and observed results, and limitations recorded. Both partners have run the two-player fallback. |
| Final slide deck | Unclaimed | Not started. The evidence for contributions, decisions, debugging stories and limitations is collected in the handoff (priority 5) and in [`evidence/`](evidence/). | The deck covers every item the course guide asks for. |

## Recording results

At the end of a task, update its row with the branch or commit, what works, the check performed and its result, and the next action or blocker. When a row is done, move lasting decisions to the brief and keep the next available tasks here.

Add dated evidence to the workstream's file in [`evidence/`](evidence/) as work lands. Start a new file when a new workstream begins. For a decision, link the brief entry, the alternative considered, the agent task or diff, and the check that influenced the team's response. For a bug, record the symptom, cause, fix and reproduction check. Credit the partner and agent involved. Link to a fixture, commit, or existing result whenever possible.

- [Solo game evidence](evidence/solo.md): solo loop, menu and gameplay polish (2026-11-24).
- [Multiplayer evidence](evidence/multiplayer.md): design priority and implementation stages 1–6 (2026-11-25 to 2026-11-26).
