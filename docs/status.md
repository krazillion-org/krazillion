# Current status and handoff

**Latest checkpoint:** The three-round solo dive on `solo-loop` uses the recording-based layout from Begin Descent through the results recap. Follow the [README](../README.md#play-locally) to run it and the [acceptance transcript](solo-loop.md#acceptance-transcript) to reproduce the expected score.

**Next action:** Start stage 1 of the [multiplayer implementation plan](multiplayer-implementation.md). Extract the shared answer lookup and run the solo regression tests before adding room state.

## Work available now

Claim a row with your name and working branch before starting. Give concurrent tasks distinct files or modules. If both depend on the same data shape, agree on a concrete example first.

| Task | Owner / branch | State and next action | Completion check |
| --- | --- | --- | --- |
| Proposal submission | Unclaimed | Draft has team and contact placeholders. Confirm the Canvas deadline and submission status with both partners. | One partner submits the completed PDF and records the date here. |
| Solo visual polish | Jason and Codex / `solo-loop` | The original field-log presentation was completed and has since been superseded by the gameplay visual polish. | The original browser check is recorded below. |
| Main menu visual polish | Jason and Codex / `solo-loop` | Complete in browser. The surface menu offers How to Play and Begin Descent for the three-round dive. | Compared equivalent portrait screenshots and verified the full run at phone, desktop, and short viewport sizes. |
| Gameplay visual polish | Jason and Codex / `solo-loop` | Complete in browser. Prompt, answer, reveal, and results follow the recording’s composition with original scenery. | Compared cropped gameplay and results frames. The full browser fixture passed at four sizes. Physical iPhone keyboard behavior remains for partner verification. |
| Multiplayer flow definition | Jason and Codex / `solo-loop` | The [walkthrough](project-brief.md#host-and-player-walkthrough) supplies the rules for implementation planning. | Covers both roles, answer visibility, buzzer handling, reveal and final ranks. |
| Multiplayer implementation plan | Jason and Codex / `solo-loop` | Six stages documented. The browser proof uses one host and two independent players on one laptop. | Checked fixture scores against the current scorer and pack. Ada earns 10 + 60 + 60 points (1,300 m). Bo earns 30 + 0 + 60 (900 m). Room and browser checks are specified for implementation. |
| First multiplayer room | Milan and Claude / `multiplayer-room` | Stages 1–3 done: shared answer lookup, room rules and a WebSocket server (`npm start`) that sends each role only what it may see. Next: stage 4, the browser screens in `room.html`, `src/room.js` and `src/room.css`, plus the Playwright lobby test. | Complete stages 1–5 of the plan and inspect the browser report. |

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

### 2026-11-26 · Multiplayer stage 1: shared answer lookup

- Milan and Claude, on `multiplayer-room` (branched from `main` at `ee827d6`). `src/game.js` now exports `buildAnswerIndex(prompt)` (normalized name/alias map, which still rejects ambiguous keys), `gradeAnswer(index, input)` (canonical name, tier and points, or a `blank`/`unknown` rejection) and `depthForPoints(points)`. The solo controller calls these functions, and its phase transitions are unchanged: an unsubmitted solo draft still times out for zero. The room will grade buzzer drafts with `gradeAnswer`.
- Gate: `npm test` passed all 8 tests: the original 7, including the 70-point solo run, plus a new shared-lookup test. That test grades Mars as 10, Antarctic Ocean as canonical Southern for 60, and Pluto as unaccepted, and also checks a blank input, an answer that belongs to a different prompt, and 1,300 m for 130 points. `npm run build` succeeded. Both ran on Node 22.13.1 rather than the documented Node 24. No browser playthrough was run because the solo UI code is unchanged.

### 2026-11-26 · Multiplayer stage 2: room rules without networking

- Milan and Claude, on `multiplayer-room`. [`server/room.js`](../server/room.js) keeps one mutable room per code. The server passes in the prompt pack, the durations and the current time, so tests never sleep. The exports are `createRoom`, `addPlayer` (lobby only, names trimmed, duplicate names and creatures allowed), `start` (requires at least two players), `draft`, `submit`, `advance`, `reconcile`, `nextDeadline`, `standings` and `rank`. Every command runs `reconcile` first. `round` is the 0-based prompt index, and commands that carry any other round get `stale`. Each command returns `{ ok }` or `{ ok: false, error }`, and a submit also returns the private `grade`. Each round result is `accepted`, `invalid` or `blank`, and records whether it came from a manual `submit` or from the `buzzer`. Stage 3 can show buzzer text, or "No answer" for a blank, straight from these results.
- Gate: `node --test test/room.test.js` passed all 11 tests, and `npm test` passed 19 (8 solo plus 11 room). The fixture test plays the stage 5 inputs and ends with Ada at 1,300 m (rank 1) and Bo at 900 m (rank 2). Round 1 closes early when both players lock in, round 2 closes at the buzzer, and round 3 closes early again. Other tests cover unlimited retries, duplicate submits, identical answers, a cleared draft and an idle (disconnected) seat, invalid buzzer text, a submit exactly at the deadline (the buzzer wins and the last received draft `Mar` scores zero), a delayed wake-up that closes only once, stale rounds and repeated advances, and both tie cases: `[900, 700, 700, 100]` ranks 1, 2, 2, 4, and with `[900, 700, 600, 600]` both third-place players are on the podium. `npm run build` passed. Both ran on Node 22.13.1.
- Mutation check: I planted five bugs one at a time. A submit at the deadline being accepted, ties being counted as deeper, the round closing on the first lock, and locked seats being able to edit were all caught. Regrading locked seats at the buzzer was missed at first, so I added a test where one seat is locked and the other is graded at the buzzer. After that, all five were caught.

### 2026-11-26 · Multiplayer stage 3: real clients and role-scoped snapshots

- Milan and Claude, on `multiplayer-room`. [`server/index.js`](../server/index.js) runs one Node HTTP server. It uses `sirv` 3.0.2 to serve `dist/` and `ws` 8.23.0 to handle `/room` on the same port, and the message protocol is documented at the top of the file. `npm start` runs it on `PORT`, or 3000 by default. If `dist/` is missing, it returns a 503 that says to run `npm run build`. Room codes are six uppercase letters without I or O, and joining accepts lowercase codes. Seats get random resume tokens, and resuming closes the replaced connection with code 4000. Creature choices come from [`src/creatures.js`](../src/creatures.js), and names are capped at 24 characters. Each room keeps one wake-up timer aimed at its next deadline, and the timer is cancelled when a round closes early. The host's snapshot lists name, icon, depth, lock status and connection for every player, and shows answers only in `reveal`. A player's snapshot has only their own draft, lock, result, points, depth and final rank. Drafts and rejected submits never broadcast. Retry feedback goes only to the sender.
- Gate: `node --test test/room-network.test.js` passed 4 tests on three consecutive runs, and `npm test` passed 23. The tests start the real server on a free port with a 50 ms preview. With one host and two independent `ws` clients, they check that after Ada locks Mars while Bo is typing, the host shows her at 100 m with no answer text in any host message, and nothing Bo receives mentions Mars or Ada. The host then receives Mars and Venus at reveal. They also check that a player cannot start or advance, a newcomer gets `closed` after the start, a resumed seat keeps its draft (`Atl`), its depth (300 m) and the original answer deadline, and a reloaded host can still advance. The final standings match each phone's rank and depth. Separate tests cover a buzzer close that grades accepted, invalid and disconnected-blank drafts, an early close that leaves no timer and sends no later broadcast, and error replies for malformed or unauthorised requests. I also smoke-tested `npm run build && PORT=3917 npm start`: `GET /` returned 200, and a WebSocket `create` returned a welcome and a snapshot. Everything ran on Node 22.13.1.
- Bug the tests caught: a non-join command on a fresh connection returned `no-such-room` instead of `not-joined`, because the room lookup ran before the command type was checked. The type check now runs first.
- Mutation check: leaking answers to the host during play and giving players the full roster were both caught. Broadcasting drafts and keeping a leftover timer were not caught, but neither shows anything new to anyone. Snapshots carry no one else's drafts, and grading an already-closed round does nothing. Rooms are never removed from memory until the server restarts, which is fine for a class session.
