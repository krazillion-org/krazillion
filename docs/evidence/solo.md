# Evidence · solo game

Dated results for this workstream, oldest first. Add new entries at the end and don't rewrite old ones. The live task table is in [the status page](../status.md). Plans: [solo loop](../plans/solo-loop.md) and [visual polish](../plans/visual-polish.md).

### 2026-11-24 · Solo playable loop

- Jason and Codex completed the loop on `solo-loop`. The [rules](../../src/game.js) accept a prompt pack and monotonic timestamps. The [browser entry point](../../src/main.js) supplies the clock and renders the current phase.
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

- Compared the cropped 402 × 656 portrait frames with equivalent Chromium captures. Matched the readouts, stepped prompt card, bottom answer controls, depth ruler, tier reveal, and results hierarchy. The recap charts plot the current run’s cumulative points and per-round depth gains. See the [reference timestamps and capture workflow](../plans/visual-polish.md).
- Playwright exercised the production build at 402 × 656, 390 × 844, 1280 × 800, and 320 × 310 with reduced motion. The fixture finished at **70 points and 700 m** at every size. Checks covered keyboard navigation, answer selection across timer ticks, retries, aliases, the urgent timer, timeout, chart data, replay, and returning to the surface. All six rule tests and the production build passed. The recording provides no desktop reference, and the native iPhone keyboard remains unverified.

### 2026-11-24 · Gameplay refinements

- Replaced the diver light with original pixel-style krill art and rewrote the three prompts as direct “Name…” requests. The tier labels are Plankton, Schooler, Rare, and Deep Cut. Neptune supplies the Deep Cut path at 85 points. The [starter pack](../plans/solo-loop.md#content-to-ship) lists the full mapping.
- All seven rule tests and the production build passed. The four browser sizes still finished the fixture at **70 points and 700 m**. Browser checks confirmed the dial and bar both changed between whole-second updates and exercised the Schooler and Deep Cut reveals.
