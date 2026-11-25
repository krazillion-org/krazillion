# Current status and handoff

**Latest checkpoint:** The three-round solo dive on `solo-loop` uses the recording-based layout from Begin Descent through the results recap. Follow the [README](../README.md#play-locally) to run it and the [acceptance transcript](solo-loop.md#acceptance-transcript) to reproduce the expected score.

**Next action:** Review the consolidated [host and player walkthrough](project-brief.md#host-and-player-walkthrough) with Jason before starting the multiplayer build. It incorporates his decisions on retries, answer locking, live depth, automatic submission, shared reveals, and podium ties.

## Work available now

Claim a row with your name and working branch before starting. Give concurrent tasks distinct files or modules. If both depend on the same data shape, agree on a concrete example first.

| Task | Owner / branch | State and next action | Completion check |
| --- | --- | --- | --- |
| Proposal submission | Unclaimed | Draft has team and contact placeholders. Confirm the Canvas deadline and submission status with both partners. | One partner submits the completed PDF and records the date here. |
| Solo visual polish | Jason and Codex / `solo-loop` | The original field-log presentation was completed and has since been superseded by the gameplay visual polish. | The original browser check is recorded below. |
| Main menu visual polish | Jason and Codex / `solo-loop` | Complete in browser. The surface menu offers How to Play and Begin Descent for the three-round dive. | Compared equivalent portrait screenshots and verified the full run at phone, desktop, and short viewport sizes. |
| Gameplay visual polish | Jason and Codex / `solo-loop` | Complete in browser. Prompt, answer, reveal, and results follow the recording’s composition with original scenery. | Compared cropped gameplay and results frames. The full browser fixture passed at four sizes. Physical iPhone keyboard behavior remains for partner verification. |
| Multiplayer flow definition | Jason and Codex / `solo-loop` | Round and ranking decisions recorded. Full walkthrough ready for final read-through. | Jason confirms the written flow covers both roles and the decisions needed to implement the first room. |
| Two-browser game | Unclaimed | After flow sign-off, define what clients receive in each phase and identify which solo rules to reuse on the server. | Two clients finish the same three rounds and see matching standings. Verify answer visibility and the agreed handling of late and duplicate submissions. |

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

### 2026-11-24 · Gameplay and results

- Compared the cropped 402 × 656 portrait frames with equivalent Chromium captures. Matched the readouts, stepped prompt card, bottom answer controls, depth ruler, tier reveal, and results hierarchy. The recap charts plot the current run’s cumulative points and per-round depth gains. See the [reference timestamps and capture workflow](visual-polish.md).
- Playwright exercised the production build at 402 × 656, 390 × 844, 1280 × 800, and 320 × 310 with reduced motion. The fixture finished at **70 points and 700 m** at every size. Checks covered keyboard navigation, answer selection across timer ticks, retries, aliases, the urgent timer, timeout, chart data, replay, and returning to the surface. All six rule tests and the production build passed. The recording provides no desktop reference, and the native iPhone keyboard remains unverified.

### 2026-11-24 · Gameplay refinements

- Replaced the diver light with original pixel-style krill art and rewrote the three prompts as direct “Name…” requests. The tier labels are Plankton, Schooler, Rare, and Deep Cut. Neptune supplies the Deep Cut path at 85 points. The [starter pack](solo-loop.md#content-to-ship) lists the full mapping.
- All seven rule tests and the production build passed. The four browser sizes still finished the fixture at **70 points and 700 m**. Browser checks confirmed the dial and bar both changed between whole-second updates and exercised the Schooler and Deep Cut reveals.

### 2026-11-25 · Multiplayer design priority

- Jason shifted the focus to defining multiplayer. The solo build at `90fdf9d` remains the visual baseline. New screens should feel like Krillion, with room for original layouts and interactions that serve the multiplayer flow. Native iPhone keyboard verification is deferred. [Project brief](project-brief.md#multiplayer-design-priority)
