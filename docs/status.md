# Current status and handoff

**Latest checkpoint:** The three-round solo dive is playable on the `solo-loop` branch. Follow the [README](../README.md#play-locally) to run it and the [acceptance transcript](solo-loop.md#acceptance-transcript) to reproduce the expected score.

**Next action:** Follow the [solo visual polish plan](visual-polish.md). The [roadmap](roadmap.md) lists the checks for the two-browser game.

## Work available now

Claim a row with your name and working branch before starting. Give concurrent tasks distinct files or modules. If both depend on the same data shape, agree on a concrete example first.

| Task | Owner / branch | State and next action | Completion check |
| --- | --- | --- | --- |
| Proposal submission | Unclaimed | Draft has team and contact placeholders. Confirm the Canvas deadline and submission status with both partners. | One partner submits the completed PDF and records the date here. |
| Solo visual polish | Unclaimed | Follow the [plan](visual-polish.md). The local phone recording is verified and indexed in the plan. The next implementing agent starts with one phone round and a side-by-side comparison of answer entry and reveal. | Review Krazillion screenshots and run the local keyboard, responsive layout, reveal motion and replay checks. |
| Two-browser game | Unclaimed | Agree on what each client receives in each phase and reuse the solo rules on the server. | Two clients finish the same three rounds and see matching standings. Verify visibility of answers, late submissions and duplicate submissions. |

## Handoff and evidence

At the end of a task, update its row with the branch or commit, what works, the check performed and its result, and the next action or blocker. When a row is done, move lasting decisions to the brief and keep the next available tasks here.

Keep dated evidence below as work lands. For a decision, link the brief entry, the alternative considered, the agent task or diff, and the check that influenced the team's response. For a bug, record the symptom, cause, fix and reproduction check. Credit the partner and agent involved. Link to a fixture, commit, or existing result whenever possible.

### 2026-11-24 · Solo playable loop

- Jason and Codex completed the loop on `solo-loop`. The [rules](../src/game.js) accept a prompt pack and monotonic timestamps. The [browser entry point](../src/main.js) supplies the clock and renders the current phase.
- Node 24.4.1 and npm 11.4.2 passed `npm ci`, all six `npm test` cases, and `npm run build`.
- Playwright drove headless Chrome against the Vite dev server at 1280 × 800 and with iPhone 13 emulation. Pluto prompted a retry, Mars scored 10, Antarctic Ocean resolved to Southern for 60, and unsubmitted Huron timed out for 0. Both runs finished at **70 points and 700 m**. Replay started at 0 m with an empty field. Reload returned to Ready. The checks also covered keyboard focus, input selection across ticks, and reduced motion.
- A simulated visibility return at the answer deadline produced the expected timeout with timer callbacks withheld. Headless Chrome kept both tabs visible, so a native background-tab check remains for a partner playthrough. A 320 × 310 touch viewport check verified that the input and Submit button were reachable by scrolling. A physical phone keyboard remains unverified.
