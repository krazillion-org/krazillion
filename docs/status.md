# Current status and handoff

**Latest checkpoint:** The three-round solo dive opens with the recording-inspired surface menu on `solo-loop`, then switches to the field log and depth chart. Follow the [README](../README.md#play-locally) to run it and the [acceptance transcript](solo-loop.md#acceptance-transcript) to reproduce the expected score.

**Next action:** Agree on the two-browser phase payloads described in the [roadmap](roadmap.md). Check the software keyboard on an iPhone during the next partner playthrough. The [visual checks](visual-polish.md) describe how to reproduce the browser review.

## Work available now

Claim a row with your name and working branch before starting. Give concurrent tasks distinct files or modules. If both depend on the same data shape, agree on a concrete example first.

| Task | Owner / branch | State and next action | Completion check |
| --- | --- | --- | --- |
| Proposal submission | Unclaimed | Draft has team and contact placeholders. Confirm the Canvas deadline and submission status with both partners. | One partner submits the completed PDF and records the date here. |
| Solo visual polish | Jason and Codex / `solo-loop` | Complete in browser. The field log shows round progress, live score, depth, time remaining, and the results recap. | Reviewed phone and desktop screenshots and passed the browser checks below. Physical iPhone keyboard behavior remains for partner verification. |
| Main menu visual polish | Jason and Codex / `solo-loop` | Complete in browser. The surface menu offers How to Play and Begin Descent for the three-round dive. | Compared equivalent portrait screenshots and verified the full run at phone, desktop, and short viewport sizes. |
| Two-browser game | Unclaimed | Agree on what each client receives in each phase and reuse the solo rules on the server. | Two clients finish the same three rounds and see matching standings. Verify visibility of answers, late submissions and duplicate submissions. |

## Handoff and evidence

At the end of a task, update its row with the branch or commit, what works, the check performed and its result, and the next action or blocker. When a row is done, move lasting decisions to the brief and keep the next available tasks here.

Keep dated evidence below as work lands. For a decision, link the brief entry, the alternative considered, the agent task or diff, and the check that influenced the team's response. For a bug, record the symptom, cause, fix and reproduction check. Credit the partner and agent involved. Link to a fixture, commit, or existing result whenever possible.

### 2026-11-24 · Solo playable loop

- Jason and Codex completed the loop on `solo-loop`. The [rules](../src/game.js) accept a prompt pack and monotonic timestamps. The [browser entry point](../src/main.js) supplies the clock and renders the current phase.
- Node 24.4.1 and npm 11.4.2 passed `npm ci`, all six `npm test` cases, and `npm run build`.
- Playwright drove headless Chrome against the Vite dev server at 1280 × 800 and with iPhone 13 emulation. Pluto prompted a retry, Mars scored 10, Antarctic Ocean resolved to Southern for 60, and unsubmitted Huron timed out for 0. Both runs finished at **70 points and 700 m**. Replay started at 0 m with an empty field. Reload returned to Ready. The checks also covered keyboard focus, input selection across ticks, and reduced motion.
- A simulated visibility return at the answer deadline produced the expected timeout with timer callbacks withheld. Headless Chrome kept both tabs visible, so a native background-tab check remains for a partner playthrough. A 320 × 310 touch viewport check verified that the input and Submit button were reachable by scrolling. A physical phone keyboard remains unverified.

### 2026-11-24 · Solo visual polish

- Compared the recording’s input-to-reveal sequence at 0:24–0:29 with Krazillion’s submission, focus transfer, depth movement and settled score. The local chart moves for 650 ms, and the next-round action responds during movement.
- Captured eight states from the production build in Playwright with headless Chrome at 390 × 844, 1280 × 800 and 320 × 310. Screenshot review caught the short viewport’s Submit button extending beyond the bottom edge. Tighter spacing brought it into view when the answer field receives focus. Verified retry feedback, urgent countdown, reduced-motion depth updates, and scrolling through results at the short size.
- All three runs passed with Mars for 10, Southern via its Antarctic Ocean alias for 60, and a timeout for 0. Results showed **70 points and 700 m**, and replay reset both totals. All six rule tests and the production build passed. Phone layouts were emulated in Chrome.

### 2026-11-24 · Main menu

- Compared the opening frame cropped to the 402 × 656 web viewport with an equivalent Chromium screenshot. Matched the sky-to-water transition, title treatment and Begin Descent placement using CSS scenery and the bundled VT323 font. The available recording is portrait. The desktop layout adapts the same composition.
- Playwright checked the production build at 390 × 844, 1280 × 800 and 320 × 310. How to Play opened and closed by keyboard, Begin Descent focused the first prompt, and every run finished at **70 points and 700 m** before replay reset the totals. All six rule tests and the production build passed. The phone views used emulated viewports.
