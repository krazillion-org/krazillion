# Build and prove the first multiplayer dive

**Status: Done.** All six stages were merged into `main` on 2026-11-26 ([PR #1](https://github.com/jasonoh11/krazillion/pull/1)). Results are in [multiplayer evidence](../evidence/multiplayer.md). The next work is roadmap stage 5; see [the status page](../status.md).

Build a three-prompt room that one person can demonstrate on a laptop. One desktop browser session hosts. Two isolated phone-sized sessions join through the public UI. All three connect to the same local server. The first milestone ends when a repeatable test can show the host's live chart, both private screens, the shared reveal, and the correct final standings.

Use the [host and player walkthrough](../project-brief.md#host-and-player-walkthrough) for product behavior. Work through the stages in order. At each gate, record the command and observed result in [the handoff](../status.md) so another implementer can pick up the next stage. Commands introduced below are deliverables for their stages.

## Implementation choices

- **Runtime.** Keep the existing Node 24, vanilla JavaScript, CSS, and Vite build. Add one Node HTTP server in `server/index.js`. Use `sirv` to serve `dist/` and `ws` on the same port at `/room`. Browsers use their native WebSocket. Add `npm start` for the server. The local multiplayer workflow is `npm run build && npm start`. Keep the existing Vite workflow for solo development. [WebSocket server library](https://github.com/websockets/ws)
- **Room identity.** Store rooms in memory. Create a unique six-character uppercase room code and show a join link that prefills it. Players choose a display name and a sea-creature emoji. Start requires two players. Close new admissions when the host starts. Issue each host or player a random private resume token and store it in that tab's session storage. Reloading with the token reclaims the same seat and replaces its old connection. A server restart ends the room.
- **Time and drafts.** The server owns the 3-second preview, 25-second answer window, scores and transitions. Send phase deadlines and server time. Clients animate the remaining interval locally and resync on each snapshot. Send the current text on every input change, including clearing the field. Send the complete text again on manual submit. At the deadline the server grades the last draft it received for each unlocked player. This makes the buzzer work even if a phone stops running timers. An edit still in transit when time expires misses the cutoff.
- **Presentation.** Add Host room and Join room to the existing surface, alongside Begin Descent. Give rooms a separate page and entry module so loading a multiplayer screen does not initialize the solo controller. Reuse the underwater palette, font, timer and panel styles. Use readable names alongside emojis, including when two people pick the same creature.

## Stages and validation

### 1. Share the answer lookup

In `src/game.js`, extract the existing normalized alias index and answer lookup into functions both games can call. Preserve the ambiguity check, canonical name, tier, points and `METRES_PER_POINT`. Keep the solo phase transitions in place. In solo, an unsubmitted draft times out for zero. In multiplayer it must be graded.

**Gate.** Run `npm test` and `npm run build`. The existing seven tests still pass, including the 70-point solo run. Exercise the shared lookup with Mars (10), Antarctic Ocean (canonical Southern, 60), and Pluto (unaccepted).

### 2. Implement a room without networking

Create `server/room.js` and `test/room.test.js`. Pass the prompt pack, durations and current time into the rules so a Node test can play a whole game without sleeping. Track a fixed roster at start, one draft and one result per player per round, and cumulative points. Derive depth from points.

| Current phase | What moves it forward |
| --- | --- |
| Lobby | Host starts with at least two players. Open preview for prompt 1. |
| Preview | Preview deadline passes. Open entry for everyone with the same answer deadline. |
| Answer | An invalid manual submit leaves the player free to retry. The first accepted submit awards points once and locks that player. Close immediately when everyone locks, or grade all unlocked drafts at the deadline and close. |
| Reveal | Hold indefinitely. Only the host can advance. Open the next preview, or show results after the final reveal. |
| Results | Rank by total depth. Rank equals one plus the number of players strictly deeper. The podium includes everyone ranked 1 through 3. |

Process elapsed deadlines **before** every command, as well as on a scheduled wake-up. Include the round number on draft, submit and advance commands. Ignore stale rounds, repeated advances and edits from locked seats. Keep disconnected seats in the round and grade their saved draft at the buzzer.

**Gate.** Use `node --test test/room.test.js` to exercise both close paths, unlimited retries, duplicate submits, equal answers, clearing a valid draft, invalid and empty buzzer drafts, and a submit exactly at the deadline. A delayed wake-up must close only once. Check ties with depths `[900, 700, 700, 100]` (ranks 1, 2, 2, 4) and `[900, 700, 600, 600]` (both third-place players on the podium).

### 3. Connect real clients and enforce what each can see

Wire the room into the Node server. Accept `create`, `join(code, name, icon)`, and `resume(code, token)` on fresh connections. Bind the role and seat server-side. A host may `start` or `advance(round)`. A player may `draft(round, text)` or `submit(round, text)`. Send errors and retry feedback only to the sender. Schedule one wake-up for the room's next deadline. Cancel obsolete timers when a round closes early.

Build snapshots from an explicit list of allowed fields for each role. Include code, phase, round, prompt text and applicable deadlines. On join or resume send the current snapshot. Broadcast changes in phase, lock or depth. Keep draft keystrokes private.

| Recipient | While answers are open | After close / at game end |
| --- | --- | --- |
| Host | Roster with name, icon, depth and lock status. Answer text first appears at close. | Chart adds each canonical accepted answer, invalid buzzer text, or “No answer” for a blank. Results include the podium and full standings. |
| Player | Own draft, lock status, private feedback, points and depth. | Own round outcome and depth, then own final rank and depth. |

**Gate.** Add `test/room-network.test.js`. Start the real server on a free port, connect one host and two independent WebSocket clients, and close them after the test. Inspect received messages as well as scores. After one player locks Mars and the other is still typing, assert host depth is 100 m, host messages omit Mars, and the other player receives neither Mars nor the first player's totals. Then assert the host receives Mars at reveal. Verify a player cannot advance, a newcomer cannot join mid-game, and a resumed seat retains its draft, depth and original deadline. Run `npm test`.

### 4. Play the game through the browser

Add `room.html`, register it alongside `index.html` as a Vite build entry, and put the room UI in `src/room.js` and `src/room.css`. Link the surface actions to `/room.html?host` and `/room.html?join`. The host's join link uses `?join=CODE`. Render the lobby first, then the host chart and player entry form, then reveal and results. Render names and guesses as text. Keep the input mounted while the clock animates or another player locks. After a connection loss, show reconnect status, disable submissions and resume from a fresh snapshot. A returning host can advance a waiting reveal.

**Gate.** Add `@playwright/test` as a dev dependency. Set its test directory to `e2e/` and scope the Node test script to `test/*.test.js`. Configure Playwright to start and stop the built app's server. In `e2e/lobby.spec.js`, create a room through the menu, join two isolated browser contexts by code and link, verify the lobby roster, start a preview, and check the same first prompt on all three screens. Check that only the phones get an answer field when entry opens. Run `npm test`, then `npm run build && npx playwright test e2e/lobby.spec.js`.

### 5. Produce the one-laptop proof

Add `npm run test:multiplayer` to build the app and run the Chromium suite. Document the one-time setup (`npm ci` and `npx playwright install chromium`) and the report command in the README. Use one host context at 1280 × 800 and two separate player contexts at 390 × 844. Drive the real forms, sockets, clock and buttons. Keep normal durations for this proof. Observe phase changes and set the buzzer assertion timeout above 25 seconds. [Playwright browser isolation](https://playwright.dev/docs/browser-contexts)

| Round | Ada 🐙 | Bo 🐠 | What the test must see |
| --- | --- | --- | --- |
| 1 · planets | Submit Pluto, see private retry feedback, then submit Mars. | Wait until the host's intermediate state is captured, then submit Venus. | Ada and host show 100 m while Bo can still type. Host has no answer labels. Both locks close early. Host reveals Mars and Venus at 100 m and 300 m. The next prompt waits for the host. |
| 2 · oceans | Type Antarctic Ocean and leave it in the box. | Type Atlantis and leave it in the box. | The shared deadline closes the round without a click. Host reveals Southern and Atlantis. Ada gains 60 points, Bo gains zero. Depths are 700 m and 300 m. |
| 3 · lakes | Submit Huron. | Reload, recover the same seat, then submit Lake Huron. | Both earn 60 points. After the host selects results, the host ranks Ada first at 1,300 m and Bo second at 900 m. Each phone shows its own matching rank and depth. |

**Gate.** Make the test fail on wrong depths, premature answer text, a phone seeing another player's score, or a phase advancing without its trigger. Attach labelled screenshots of the live host chart, both phones at that same point, the buzzer reveal, and the final standings to the HTML report. Add the round inputs and observed UI totals to the report beside the expected values. Keep generated reports under ignored output paths. Record the command, commit and result in the handoff. One person can then run the suite, open `npx playwright show-report`, and inspect the evidence.

### 6. Rehearse the classroom game

Keep the three-round proof as a regression fixture. Add four source-backed prompts to a separate seven-round classroom pack, with tests for aliases and tiers. Make the room server's pack selectable at startup and document the classroom command. Add `npm run test:classroom` to drive one host and 30 scripted player sockets through all seven prompts using the same server and protocol. Give each seat a predetermined script and expected total. Include one disconnect across a deadline and one host reload during reveal.

**Gate.** Assert all 30 seats appear once, every round closes once, and the host standings and all private ranks agree with the fixture. Print the player count, completed rounds, expected and actual totals, and any mismatch. Run the three-browser proof again after expanding the pack. This local rehearsal checks game behavior at classroom size. Venue Wi-Fi and projector legibility remain separate presentation-day checks.
