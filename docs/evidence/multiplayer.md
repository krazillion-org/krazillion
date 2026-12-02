# Evidence · multiplayer

Dated results for this workstream, oldest first. Add new entries at the end and don't rewrite old ones. The live task table is in [the status page](../status.md). Plan: [multiplayer implementation](../plans/multiplayer-implementation.md).

### 2026-11-25 · Multiplayer design priority

- Jason shifted the focus to defining multiplayer. The solo build at `90fdf9d` remains the visual baseline. New screens should feel like Krillion, with room for original layouts and interactions that serve the multiplayer flow. Native iPhone keyboard verification is deferred. [Project brief](../project-brief.md#multiplayer-design-priority)

### 2026-11-26 · Multiplayer stage 1: shared answer lookup

- Milan and Claude, on `multiplayer-room` (branched from `main` at `ee827d6`). `src/game.js` now exports `buildAnswerIndex(prompt)` (normalized name/alias map, which still rejects ambiguous keys), `gradeAnswer(index, input)` (canonical name, tier and points, or a `blank`/`unknown` rejection) and `depthForPoints(points)`. The solo controller calls these functions, and its phase transitions are unchanged: an unsubmitted solo draft still times out for zero. The room will grade buzzer drafts with `gradeAnswer`.
- Gate: `npm test` passed all 8 tests: the original 7, including the 70-point solo run, plus a new shared-lookup test. That test grades Mars as 10, Antarctic Ocean as canonical Southern for 60, and Pluto as unaccepted, and also checks a blank input, an answer that belongs to a different prompt, and 1,300 m for 130 points. `npm run build` succeeded. Both ran on Node 22.13.1 rather than the documented Node 24. No browser playthrough was run because the solo UI code is unchanged.

### 2026-11-26 · Multiplayer stage 2: room rules without networking

- Milan and Claude, on `multiplayer-room`. [`server/room.js`](../../server/room.js) keeps one mutable room per code. The server passes in the prompt pack, the durations and the current time, so tests never sleep. The exports are `createRoom`, `addPlayer` (lobby only, names trimmed, duplicate names and creatures allowed), `start` (requires at least two players), `draft`, `submit`, `advance`, `reconcile`, `nextDeadline`, `standings` and `rank`. Every command runs `reconcile` first. `round` is the 0-based prompt index, and commands that carry any other round get `stale`. Each command returns `{ ok }` or `{ ok: false, error }`, and a submit also returns the private `grade`. Each round result is `accepted`, `invalid` or `blank`, and records whether it came from a manual `submit` or from the `buzzer`. Stage 3 can show buzzer text, or "No answer" for a blank, straight from these results.
- Gate: `node --test test/room.test.js` passed all 11 tests, and `npm test` passed 19 (8 solo plus 11 room). The fixture test plays the stage 5 inputs and ends with Ada at 1,300 m (rank 1) and Bo at 900 m (rank 2). Round 1 closes early when both players lock in, round 2 closes at the buzzer, and round 3 closes early again. Other tests cover unlimited retries, duplicate submits, identical answers, a cleared draft and an idle (disconnected) seat, invalid buzzer text, a submit exactly at the deadline (the buzzer wins and the last received draft `Mar` scores zero), a delayed wake-up that closes only once, stale rounds and repeated advances, and both tie cases: `[900, 700, 700, 100]` ranks 1, 2, 2, 4, and with `[900, 700, 600, 600]` both third-place players are on the podium. `npm run build` passed. Both ran on Node 22.13.1.
- Mutation check: I planted five bugs one at a time. A submit at the deadline being accepted, ties being counted as deeper, the round closing on the first lock, and locked seats being able to edit were all caught. Regrading locked seats at the buzzer was missed at first, so I added a test where one seat is locked and the other is graded at the buzzer. After that, all five were caught.

### 2026-11-26 · Multiplayer stage 3: real clients and role-scoped snapshots

- Milan and Claude, on `multiplayer-room`. [`server/index.js`](../../server/index.js) runs one Node HTTP server. It uses `sirv` 3.0.2 to serve `dist/` and `ws` 8.23.0 to handle `/room` on the same port, and the message protocol is documented at the top of the file. `npm start` runs it on `PORT`, or 3000 by default. If `dist/` is missing, it returns a 503 that says to run `npm run build`. Room codes are six uppercase letters without I or O, and joining accepts lowercase codes. Seats get random resume tokens, and resuming closes the replaced connection with code 4000. Creature choices come from [`src/creatures.js`](../../src/creatures.js), and names are capped at 24 characters. Each room keeps one wake-up timer aimed at its next deadline, and the timer is cancelled when a round closes early. The host's snapshot lists name, icon, depth, lock status and connection for every player, and shows answers only in `reveal`. A player's snapshot has only their own draft, lock, result, points, depth and final rank. Drafts and rejected submits never broadcast. Retry feedback goes only to the sender.
- Gate: `node --test test/room-network.test.js` passed 4 tests on three consecutive runs, and `npm test` passed 23. The tests start the real server on a free port with a 50 ms preview. With one host and two independent `ws` clients, they check that after Ada locks Mars while Bo is typing, the host shows her at 100 m with no answer text in any host message, and nothing Bo receives mentions Mars or Ada. The host then receives Mars and Venus at reveal. They also check that a player cannot start or advance, a newcomer gets `closed` after the start, a resumed seat keeps its draft (`Atl`), its depth (300 m) and the original answer deadline, and a reloaded host can still advance. The final standings match each phone's rank and depth. Separate tests cover a buzzer close that grades accepted, invalid and disconnected-blank drafts, an early close that leaves no timer and sends no later broadcast, and error replies for malformed or unauthorised requests. I also smoke-tested `npm run build && PORT=3917 npm start`: `GET /` returned 200, and a WebSocket `create` returned a welcome and a snapshot. Everything ran on Node 22.13.1.
- Bug the tests caught: a non-join command on a fresh connection returned `no-such-room` instead of `not-joined`, because the room lookup ran before the command type was checked. The type check now runs first.
- Mutation check: leaking answers to the host during play and giving players the full roster were both caught. Broadcasting drafts and keeping a leftover timer were not caught, but neither shows anything new to anyone. Snapshots carry no one else's drafts, and grading an already-closed round does nothing. Rooms are never removed from memory until the server restarts, which is fine for a class session.

### 2026-11-26 · Multiplayer stage 4: play the game through the browser

- Milan and Claude, on `multiplayer-room`. The surface menu now has **Host room** and **Join room** links below Begin Descent. They open [`room.html`](../../room.html), a second Vite build entry (see [`vite.config.js`](../../vite.config.js)) with its own [`src/room.js`](../../src/room.js) and [`src/room.css`](../../src/room.css), so the solo controller never loads on that page.
- Both screens render the latest server snapshot as text. The clock animates locally from the server's deadlines, using the offset from `serverNow`.
  - **Host screens.** The lobby shows a large room code, a join link and the roster, and Start is disabled below two players. During a round there is a prompt card and a depth chart with one lane per diver. Creatures slide to their new depth, lock-in shows a ✓, and labels appear only at the reveal: the canonical name with tier and points, quoted invalid text, or "No answer". The host then sees a Next prompt or Show results button. The results screen has a podium and full standings.
  - **Player screens.** The join form takes the code, a name and a creature from [`src/creatures.js`](../../src/creatures.js), preselecting a random one. The lobby card says who you are and that you're waiting. During a round the phone shows depth and score, an answer form with private retry feedback, and a Locked-in or round-outcome panel. The results screen shows the player's final rank and depth.
  - **Seats and reconnecting.** Each tab keeps its seat token in `sessionStorage`. A reload resumes the seat and restores the server-side draft into the input. A dropped socket shows a "Reconnecting…" banner, disables Dive, retries with backoff, and resends whatever was typed while offline. If another tab takes the seat (close code 4000), the page says so and stops reconnecting.
  - **Room links.** The host lobby warns when it was opened on `localhost`, because phones can't follow that join link. `npm start` now also prints the laptop's network URLs.
  - **Dev proxy.** `npm run dev` forwards `^/room$` to port 3000, so a UI change can be checked without rebuilding.
- Gate: `npm test` (now scoped to `test/*.test.js`) passed all 23 tests. `npm run build` produced `dist/index.html` and `dist/room.html`. `npx playwright test e2e/lobby.spec.js` passed with `@playwright/test` 1.65.1, both on Playwright's Chromium 159.0.8154.6 (installed with `npx playwright install chromium`) and on the installed Google Chrome through `PLAYWRIGHT_CHANNEL=chrome`. The test creates a room through the menu at 1280 × 800, joins one 390 × 844 context by typed code and another by the join link (checking that the code is prefilled), and verifies the roster. After the host starts, it checks that all three screens show "Name a planet in our solar system" with no answer field. When entry opens, only the phones show a focused answer field, and the host shows "0 of 2 locked in" and two chart lanes.
- Browser check beyond the gate: a throwaway Chrome script played all three rounds with a 6 s answer window and saved screenshots of the menu, join, both lobbies, preview, retry, live chart, locked and typing phones, reveal, and results. The review led to centring the chart lanes, keeping the sky background only on the host lobby so the join heading stays readable, and adding the `localhost` warning. A second script terminated Ada's socket mid-answer: the banner appeared, Dive was disabled, and text typed offline ("Sat" + "urn") reached the server as `Saturn` after reconnecting. Bo reloaded mid-answer and kept his seat and `Jupi` draft. The host reveal then showed `Saturn` and `“Jupi”`. All of this ran in Chrome with emulated phone viewports, so there is no real-phone or keyboard check yet.
- Bug the test caught: the lobby section took its accessible name from the room-code heading, so "Room code" matched both the join field and the lobby. I removed that label.

### 2026-11-26 · Multiplayer stage 5: one-laptop proof

- Milan and Claude, on `multiplayer-room`. `npm run test:multiplayer` builds the site and runs the Chromium suite. [`e2e/multiplayer.spec.js`](../../e2e/multiplayer.spec.js) uses one 1280 × 800 host and two separate 390 × 844 phone contexts. It drives the real forms, sockets, clock and buttons at normal durations (3 s preview, 25 s answer). It records every WebSocket frame each page receives, so privacy is checked at the protocol level as well as on screen.
  - Round 1. Ada's Pluto gets private retry feedback, then Mars locks her in while Bo is still typing `Ven`. The host shows "Ada · 100 m ✓", "Bo · 0 m" and "1 of 2 locked in", with no visible or stored answer labels. No host frame contains Mars, Pluto or Ven. The test screenshots the host and both phones at this point. Bo's Venus closes the round early, and the host reveals Mars at 100 m and Venus at 300 m. After 2 s the reveal is still waiting for the host.
  - Round 2. Both drafts stay in the box. The buzzer closed the round 24.9 s after entry opened with no click (the test requires more than 22 s). The host shows Southern and “Atlantis” (not on the list). The phones show 700 m and 300 m.
  - Round 3. Ada submits Huron. Bo reloads, keeps his seat at 300 m with two chart lanes, then submits Lake Huron. Results appear only after the host clicks. The host standings read "1st 🐙 Ada 1,300 m | 2nd 🐠 Bo 900 m", and the phones show "1st place · 1,300 m" and "2nd place · 900 m". Throughout the game, Ada's frames never contain "Bo" and Bo's frames never contain "Ada".
- Gate: `npm run test:multiplayer` passed both browser tests on Playwright's Chromium (lobby 4.4 s, proof 39.9 s). A second run of the proof also passed (40.7 s). `npm test` still passes all 23 tests. `npx playwright show-report` opens the test with nine labelled screenshots and a markdown table of expected and observed totals, with a ✓ on every row. I checked that in the browser pane.
- Mutation check: I planted four bugs in the server one at a time, and the proof failed on each with the intended message. Revealing answers to the host during play failed with "host has not received “Mars”". Sending the roster to phones failed with "Ada’s phone never hears about Bo". Using 11 m per point failed on the lane depth text. Closing the round on the first lock-in failed because Bo's answer field had disappeared.
- Fix made for the proof: the host chart now clears hidden answer labels between rounds, so no earlier answer stays in the DOM during play.

### 2026-11-26 · Multiplayer stage 6: classroom pack and 30-player rehearsal

- Milan and Claude, on `multiplayer-room`. [`src/packs.js`](../../src/packs.js) holds two packs. `fixture` is the existing three prompts, unchanged, and is still used by the solo game and the browser proof. `classroom` keeps those three and adds four proposed prompts: continents (National Geographic), chess pieces (FIDE Laws of Chess), noble gases (group 18, Wikipedia) and US states bordering Canada (Canada–US border, Wikipedia). On 2026-11-26 I fetched each source and confirmed it lists the full set. The [decision log](../project-brief.md#decision-log) records these prompts as proposed, with the tier and alias judgement calls that still need approval.
- The server takes `--pack fixture|classroom` and defaults to the fixture. An unknown pack exits with a list of valid ones. `npm run start:classroom` is the class-demo command. The startup line names the pack and its prompt count.
- [`test/packs.test.js`](../../test/packs.test.js) checks that the classroom pack starts with the fixture, that every prompt has a source and known tiers, that there are no ambiguous keys, and that the set sizes are 7, 6, 7 and 13. It also checks each alias (Oceania, Australia/Oceania, Castle, Horse, Washington State, New York State), sample points for every tier, and rejections such as Pangaea, Jester, Hydrogen, Texas, Lake Erie and Mars.
- [`scripts/classroom-rehearsal.js`](../../scripts/classroom-rehearsal.js) (`npm run test:classroom`) starts `node server/index.js --pack classroom` as a separate process and connects one host and 30 `ws` players. Each player has a fixed seven-round script with hand-written expected points, so the expected totals are not computed by the game code. Every round except the sixth closes early when all players lock in. The sixth (noble gases) is closed by the buzzer with valid, invalid and blank drafts left in the box. Diver 07 drafts Krypton, disconnects, is graded while offline, and on resuming sees its buzzer result. The host reloads during the third reveal and returns to the same reveal before advancing. The script checks that the lobby and final standings list each seat once, that each prompt's text is right, that every round closes exactly once (seen from a seat that never disconnects), and that each seat's host rank and depth and private phone rank and depth match the script.
- Gate: `npm run test:classroom` passed in 46.3 s and exited 0. All 30 players matched, 7 of 7 rounds closed once, and there were three-way ties at ranks 10, 21 and 25. The podium was Diver 10 at 4,150 m, Diver 19 at 3,250 m and Diver 26 at 3,000 m. `npm test` passed 28 tests (23 plus 5 pack tests). After expanding the pack, `npm run test:multiplayer` passed both browser tests again (proof 40.0 s, still 1,300 m and 900 m).
- Mutation check: demoting Rook to Schooler in the pack produced 22 mismatches and exit code 1. Regrading locked seats at the buzzer produced 25 mismatches and exit code 1.
- Limits: this checks game behaviour at class size on one machine over loopback. Venue Wi-Fi, real phones and their keyboards, and readability on the actual projector have not been checked. Those belong to the presentation-day rehearsal in [roadmap](../roadmap.md) stage 5.
- 30-lane host chart: a Chromium screenshot at 1280 × 800 with 30 socket players showed that the chart overflowed (1,516 px of content in 1,168 px), so the last six lanes were off screen. Names were cut to fragments like "Alexa…" and reveal labels overlapped. Rooms with more than 12 divers now use a dense chart: lanes shrink to fit, names and answer labels run vertically under each creature, and a tier colour legend replaces the points text at the reveal. After the change the chart content is exactly 1,168 px wide, all 30 names are readable, and no labels overlap. The 30-player lobby roster also fits. Rooms of 12 or fewer keep the original layout, and the two-player browser proof still passes.

### 2026-11-28 · Lobby fixes: unique creatures, leaving the lobby

- Milan and Claude, on `lobby-fixes`. Milan reported two problems while testing: players could pick the same creature, and the host page had no way back to the surface. The [decision log](../project-brief.md#decision-log) records the rule change.
- **Unique creatures.** `addPlayer` in [`server/room.js`](../../server/room.js) refuses a creature another seat holds (`icon-taken`), so two simultaneous joins can't both get one. [`src/creatures.js`](../../src/creatures.js) grows from 14 to 32 water creatures, because uniqueness with 14 would have capped rooms below the 30-player demo. A `peek` message lets the join screen see which creatures a room has taken before joining. The picker greys them out, refreshes every 3 s, and moves your selection if someone takes it first. A full room reports `room-full`. The 30-player rehearsal now gives every seat its own creature.
- **Leaving.** A `leave` command removes a player from the lobby and frees their creature, and is refused once the dive starts. A `close` command lets the host end the room from the lobby or results, but not mid-game. Everyone is sent `closed`, and the room is deleted. Sockets end with close code 4001 so pages don't try to reconnect. The host lobby has "Close room · back to the surface" (confirming first if players are waiting), the player lobby has "Leave room", and the host's results link also closes the room. Players already on the results screen keep their final rank when the host leaves.
- Gate: `npm test` passed 32 tests (adding a creature/leave rules test and three network tests for peek, leave and close). `npm run test:multiplayer` passed 3 browser tests, including a new lobby test: an empty room closes straight to the surface, 🐙 is disabled for Bo while Ada holds it, Ada leaving frees it, and closing with Bo waiting asks for confirmation and shows Bo "The host closed this room." `npm run test:classroom` passed with 30 players and 7 of 7 rounds (46.3 s). Screenshots at 390 × 844 and 1280 × 800 showed the greyed picker and the new lobby buttons.
- Bug found while testing: the first full run hung. The new network tests started listening for the server's socket close only after receiving `left`/`closed`, and the close had sometimes already happened, so the test waited forever. They now listen before sending, and passed 8 runs in a row. `npm test` now uses `--test-timeout=60000`, so a stuck test fails instead of hanging.

### 2026-11-28 · Bug: browsers kept showing an old build

- **Symptom.** After rebuilding and restarting `npm start` on `lobby-fixes`, Milan's host page had no close button, though the terminal showed the new build. The server's `room.html` did include it, and its assets loaded with status 200.
- **Cause.** `sirv` sent `Last-Modified` and `ETag` but no `Cache-Control`. Without that header, browsers may reuse a cached page without asking the server, so the tab kept the earlier `room.html` and its old script.
- **Fix.** [`server/index.js`](../../server/index.js) now sends `Cache-Control: no-cache` for pages, so the browser revalidates with the ETag on every load. Files under `/assets/` get `public, max-age=31536000, immutable`, which is safe because Vite puts a content hash in their names. A hard reload (Cmd+Shift+R) cleared the stale copy.
- **Check.** A new network test serves a temporary `dist/` and asserts both headers. It fails when the headers are removed. `npm test` passed 33 tests and `npm run test:multiplayer` passed 3. The classroom rehearsal wasn't rerun because it only uses WebSockets.


### 2026-12-01 · Room limits for public hosting

- Milan and Claude, on `room-limits`. Milan is hosting the app while Jason works on suggestions. Before deploying, Milan asked whether rooms that are never closed leak memory.
- **Measurement.** A script against `main` created rooms over real WebSockets, then dropped every connection without closing them. An abandoned host-only room held about 1.5 KiB of heap, and a 30-player lobby about 18 KiB. The process sat at 108 MiB RSS holding 2,100 such rooms, and abandoned rooms use no CPU. Ordinary use is harmless, and a restart frees everything. The risk is that nothing limited `create`: the script made 2,000 rooms in a few seconds, so a loop against a public URL could exhaust a small instance and end every live game.
- **Change.** [`server/index.js`](../../server/index.js) keeps at most 200 rooms open. Past the limit, `create` returns `server-busy`, and the host page says "Too many rooms are open right now. Try again in a few minutes." Rooms close through the existing `closeRoom` after 30 minutes with nobody connected, or after 2 hours with no commands. A sweep checks every minute, and a full server sweeps before refusing so abandoned rooms are reclaimed at once. Anyone still connected to an expiring room receives `closed`.
- Gate: `npm test` passed 46 tests, with three new network tests: the cap and on-demand reclaim, the empty limit (a connected player keeps a room, and a reconnect restarts the clock), and the idle limit (any command counts as activity). `npm run test:multiplayer` passed 4 browser tests. `npm run test:classroom` passed with 30 players and 7 of 7 rounds. A browser check against a server with the limit at 0 showed the "try again" screen.
- Mutation check: removing command activity, the sweep before refusing, the connected-room refresh, or the cap itself each failed one of the new tests.
- Limits: this doesn't stop one client from opening many connections or holding 200 rooms open while connected. That would need per-address limits or the hosting platform's protection, which is more than a class demo needs.

### 2026-12-01 · First public deploy on Render

- Milan and Claude. PR #6 (`57bbbe9`) added [`render.yaml`](../../render.yaml): one free Render web service that builds with `npm ci && npm run build`, starts the classroom pack and redeploys on each commit to `main`. Before merging, a clean clone of `main` ran those commands in 4 s, served both pages on port 10000, ran a two-player room and used 69 MiB.
- **Access.** The repository moved from Jason's account to the `krazillion-org` organization, where Milan is a member with admin access to the repository. Milan connected it to Render as a Blueprint from `main`.
- **Live.** The service is at <https://krazillion.onrender.com>. Milan reported that a game worked as expected. The devices, networks and player count weren't recorded, so the real-phone playtest is still open.
- **Probe from a laptop.** `GET /` returned 200 after 32.4 s, because the free instance was asleep and had to start. Afterwards, `GET /room.html` returned 200 in 0.16 s, and both pages sent `Cache-Control: no-cache`. A `wss://krazillion.onrender.com/room` connection answered a `peek` for an unknown code with `no-such-room` in 376 ms, which confirms secure WebSockets work through Render's proxy.
- Limits: the free plan sleeps after 15 minutes without incoming traffic, takes about a minute to wake, and may restart at any time. A sleep or restart ends any open rooms. Phones waiting in a lobby send no messages, so a long, quiet lobby could let the server sleep. A keepalive is listed on the status page.

### 2026-12-01 · Keepalive for quiet lobbies

- Milan and Claude, on `keepalive`, following the [keepalive plan](../plans/keepalive.md). Render's free plan sleeps after 15 minutes without incoming traffic, and a lobby where nobody types sends nothing, so a long, quiet lobby could let the server sleep and end its room.
- **Change.**
  - Every page sends `{ type: 'ping' }` every 25 s. The server replies `{ type: 'pong' }` before any room code runs, so pings never count as room activity and never return `not-joined` on an unseated socket.
  - If a pong doesn't arrive within 10 s, the page gives up on that connection and reconnects through the existing resume path, without waiting for a dead socket to close. This covers phones that change network.
  - The server sends a WebSocket protocol ping every 30 s and terminates any connection that didn't answer the previous one. Normal close handling then marks that player disconnected.
- Gate:
  - `npm test` passed 48 tests, with two new network tests: an unseated ping gets a pong and no error, and pings every 50 ms still let a room expire at its idle limit; and a client that never answers protocol pings is dropped and shown disconnected, while a normal client stays connected.
  - `npm run test:multiplayer` passed 4 browser tests, and `npm run test:classroom` passed with 30 players and 7 of 7 rounds (46.4 s).
  - In Chromium, a host page sent its first ping at 25.1 s and got the pong straight away.
- Mutation check: not handling pings, and counting pings as room activity, each failed the ping test. Not terminating dead connections made the heartbeat test time out.
- Not yet checked: a lobby left quiet for 20 minutes on the live site, which needs this merged and deployed.

### 2026-12-01 · Room settings and auto-advance

- Milan and Claude, on `room-settings`, following the [room settings plan](../plans/room-settings.md). Every room had played the server's startup pack in a fixed order at a fixed 25 s, and the host had to click through every reveal, so whoever ran the game couldn't play it.
- **Settings.** In the lobby the host chooses:
  - the pack (every built-in pack, plus a `--demo-pack`);
  - the number of rounds (default: the pack's size, at most 10);
  - shuffled or pack order (default shuffled);
  - the answer time (15, 25 or 40 s);
  - auto-advance (default on) and the reveal length (5–20 s, default 10 s).
  
  The server checks every value and refuses the whole change with `bad-settings` if any value is invalid. Every pack is prepared once at startup. A shuffled game draws its prompts without repeats when Start is pressed. Players see a one-line summary in their lobby.
- **Auto-advance.** Closing a round sets a reveal deadline, and the room's existing timer opens the next round or the results when it passes.
  - The countdown starts at the buzzer or the last lock-in, and each step is timed from the deadline it replaces, so a late wake-up doesn't stretch the game.
  - **Pause** holds the game at reveals without touching the answer clock, and **Resume** gives a full countdown. **Next** is the existing `advance`.
  - The host's resume command is `unpause`, because `resume` already means reconnecting to a seat.
  - Snapshots carry the settings, `paused`, and the reveal deadline, so phones show "Next prompt in N" or "Paused by the host."
  - A host whose tab closes no longer stalls the game.
- Gate:
  - `npm test` passed 60 tests: 8 new room-rule tests and 4 new network tests (settings, a hostless shuffled game, shuffle variety, and Pause/Resume/Next).
  - `npm run test:multiplayer` passed 5 browser tests. A new settings spec changes every setting, checks the players' summary, and plays two rounds through the countdown, Pause, Resume and Next. The 1,300 m / 900 m proof now picks pack order and turns auto-advance off through the form.
  - `npm run test:classroom` passed with 30 players and 7 of 7 rounds (46.4 s). With `--auto-advance` and 5 s reveals, all 30 players matched again with no host advances (81.4 s).
  - In the browser pane at 1280 × 800, a paused reveal held 6 s past its 5 s length, Resume opened round 2 on its own, and the game reached results with no further clicks.
- Mutation check: each planted bug failed at least one test. The bugs were: reveal deadlines ignored, Pause keeping the countdown, Start never shuffling, settings not validated, and the next round timed from the late wake-up instead of the deadline.
- **Themed controls.** Milan asked for settings that fit the theme instead of plain dropdowns.
  - Prompt order, answer time and reveal length are now rows of pixel buttons (radio groups underneath, so keyboard and screen readers still work). Rounds is a − / + stepper limited by the pack's size, and auto-advance is a switch.
  - The pack stays a list with a themed box. Its open list is themed too in Chrome and Edge 135 and later (`appearance: base-select`), and other browsers show their usual list.
  - At 390 px each label sits above its control, with no sideways scrolling.
  - The browser tests now click these controls.
  - A typo in the lobby test's copy of the fixture prompts made it fail whenever the shuffle drew the Great Lakes first. It now reads the prompts from `src/prompts.js`, and it passed 18 repeated runs.
  - The new settings network test compared a 15 s answer window exactly, but clock times are fractional milliseconds (14,999.999… ms), so it failed in roughly half of full runs. It now rounds, and `npm test` passed 12 runs in a row.

### 2026-12-01 · Mountain theme, phase 1

- Milan and Claude, on `mountain-theme` from `main` at `10e88f8`, following [phase 1 of the mountain theme plan](../plans/mountain-theme.md#phase-1-2d-re-theme-solo-and-rooms). Krazillion still copied Krillion's underwater dive. Milan chose a mountain expedition, recorded in the [decision log](../project-brief.md) on 2026-12-01.
- **Only what players see changed.** Tier ids, the snapshot field `depth`, `depthForPoints` and scoring are as before, so the 1,300 m / 900 m proof and the classroom totals hold without changes.
- **Words.**
  - The plan's table is applied: Climb, Begin Ascent, Back to base camp, Climbers, Join the climb, Summit push complete and Altitude chart.
  - Altitude is a positive "1,300 m". The solo ruler and climb log dropped the "−" sign and now count up.
  - `leaveForSurface` is `leaveForBaseCamp`.
  - Copy around those words follows: "rarer answers climb higher", "Start the climb", "That climb has already started", the solo reveal notes, "Keep climbing" and "Climb log · Higher = rarer".
- **Tiers.** Labels only: Base camp, Ridge, Summit and First ascent, in `src/prompts.js` and the host's tier legend.
- **Creatures.** `src/creatures.js` has 32 mountain animals and climbers.
  - A Node check found 32 entries, 32 distinct, each a single codepoint with no joiner or variation selector.
  - ⛷️ was left out because it needs a variation selector to show as an emoji.
  - 🦬, 🦣 and 🦫 come from Emoji 13, so very old phones may show a box, as 🪼 and 🪸 could before.
- **Palette.** Pine green (`--pine`) and sunset orange (`--sunset`) replace cyan and pink. Text is snow white, panels are slate, and backgrounds are an alpine dusk sky. Tier colours: Base camp slate-white, Ridge pine, Summit sunset, First ascent alpenglow violet.
- **Solo scenery.**
  - The zones are `forest`, `alpine` and `summit`, at the old 500 m and 900 m thresholds. The sky darkens, and stars and snow appear, as the climb goes up.
  - Base camp, with a ⛺ and pixel pines, slides down as altitude rises, so the camera scrolls up. Far peaks drift at 0.3× speed, and a cloud layer passes at about 700 m.
  - The krill is now a CSS pixel climber on a rope, and the reveal emblem is a flagged peak.
  - The menu shows a dusk sky over snow-capped peaks and pines.
- **Rooms.**
  - Every screen has an alpine dusk background with a range of peaks, and the host lobby gets the full sunset.
  - On the host chart, altitude runs up the track, with 0 m at the bottom. Answer tags sit above a climber, or below one in the top half of the scale, so the leader's tag stays inside the chart.
  - The room settings controls, the reveal countdown, Pause and Next take the new tokens: pine button rows, stepper, switch and pack list, and sunset Start, Next and Show results buttons.
- **Tests.** In `test/` and `e2e/`, the emoji 🐙 🐠 🦀 🐟 are now 🐐 🦙 🦊 🦉, and the button, heading and chart names follow the new words. The classroom rehearsal names its players "Climber 01" to "Climber 30".
- Gate:
  - `npm test` passed 60 tests.
  - `npm run test:multiplayer` passed 5 browser tests. The 1,300 m / 900 m proof took 40.0 s.
  - `npm run test:classroom` passed with 30 players and 7 of 7 rounds.
- **Screenshots.** A throwaway Playwright script ran against the built site and saved 34 screenshots at 390 × 844 and 1280 × 800. It covered:
  - the solo menu, preview, answer, a reveal in each zone, and results;
  - the join screen, and the host and phone lobbies;
  - the host chart while answering and at two reveals, and a phone at the reveal;
  - host and phone results;
  - a 16-player dense reveal.
  
  The review caught the climber's rope running down through the solo results page, and bubble rings left around the tier emblem. The rope is now hidden on results, and the rings are snowflakes. Not checked: real phones, Safari and Firefox.

### 2026-12-01 · Hosted games only: solo removed, climbing scene on phones

- Milan and Claude, on `mountain-theme`, after phase 1 above. Milan: the application exists to run hosted games, so solo play goes, and its climbing animation should play on players' phones instead. Recorded in the [decision log](../project-brief.md) and as step 7 of the [plan](../plans/mountain-theme.md#phase-1-2d-re-theme-solo-and-rooms).
- **Removed.** `src/main.js`, `src/style.css`, and the solo phase machine in `src/game.js` (`createGame`, `updateGame`, `phaseDeadline`, `totals`). The server still uses the grading code, timings and `depthForPoints`, which stay. `test/game.test.js` now covers answer grading only; round timing and retries were already covered by `test/room.test.js`. `npm test` went from 60 to 56 tests.
- **Menu.** `/` keeps the mountain scenery and offers **Join room** (the large button, since most people opening the site are players) and **Host room**. "How to play" describes a hosted game. The page needs no script.
- **Phone scene.** The solo scene moved into `src/scene.css` and sits behind the player's screens in `room.html`. `src/room.js` sets the zone, the climbing flag and the camera offset on the room element from `you.depth`, and adds ruler ticks as the player climbs.
  - As in solo, the climb happens at the reveal: while answering, a locked-in answer's metres are held back from the scene, though the altitude readout and the "Locked in" panel show them at once, as before.
  - The lobby shows the climber at base camp, and results show the scene dimmed with the climber at the top.
- **Phone reveal.** The solo reveal replaces the old outcome panel at the reveal: the flagged-peak emblem, the tier name, the answer, "+60 pts · climb 600 m" and the tier note, on a translucent panel. A wrong answer shows "No foothold" and "“Atlantis” isn’t on the list". The waiting line follows it: "Next prompt soon." ("Results soon." before the last reveal), "Paused by the host." or "Waiting for the host…".
- **Tests.** The browser proof now checks the phone reveal (`Summit`, `“Southern”`, `+60 pts` for Ada, `No foothold` and `“Atlantis” isn’t on the list` for Bo), and the lobby test checks that closing an empty room returns to a menu with **Host room**.
- Gate:
  - `npm test` passed 56 tests.
  - `npm run test:multiplayer` passed 5 browser tests (proof 40.5 s).
  - `npm run test:classroom` passed with 30 players and 7 of 7 rounds.
- **Screenshots.** A throwaway Playwright script saved 32 screenshots at 390 × 844 and 1280 × 800, plus a 375 × 600 phone. They cover the menu, join, both lobbies, a phone in preview, typing, locked in, the "Use Mars" suggestion, a retry, each reveal and results, the host chart and results, and a 16-player dense reveal.
  - The review caught a grey "No foothold" over a snow cap, so the reveal now sits on a translucent panel. It also caught the room's own background peaks showing through the dimmed results scene, so players no longer get them.
  - On the 375 × 600 phone the answer box, the Climb button and "Use Mars" all fit below the scene's ground line.
  - Not checked: real phones, Safari and Firefox.

### 2026-12-01 · A grounded climber: meadow, rock, snow and summit

- Milan and Claude, on `mountain-theme`, after `4e5c3e6` was pushed. Milan found that the climber looked as if he were floating on a rope. Once base camp slid below the screen, the climber hung in empty sky. Milan suggested showing height through the mountain's climate instead, from grassy and sunny to winter.
- **Change.** Everything is in `src/scene.css`, the scene markup in `room.html` and `renderScene()` in `src/room.js`.
  - The rope is gone. A ridge stays at the ground line, so the climber always stands on it, and its ground texture scrolls down as the player climbs. Base camp (tent and two pines) still falls away below, and the cloud layer and far peaks still pass at their own speeds.
  - There are four bands instead of three, with new thresholds to suit real games (a three-round game reaches about 2,500 m, and the class rehearsal reached 4,150 m): meadow below 500 m, rock to 1,200 m, snow to 2,000 m, then the summit.
  - The ground, the objects on the crest (pines, boulders, a snowy pine and drifts, a summit flag), the sky, the sun, the stars and falling snow all change with the band.
  - The colours are registered custom properties (`@property`), so the sky and ground blend from one band to the next during the 1.2 s climb instead of switching.
  - The climber takes two-frame steps while the scene climbs. Reduced motion turns off the steps, the blending and the falling snow.
  - The base of the mountain is now a sunny day. The menu and the host screen keep the dusk sky.
- Gate:
  - `npm test` passed 56 tests.
  - `npm run test:multiplayer` passed 5 browser tests (proof 40.3 s).
  - `npm run test:classroom` passed with 30 players and 7 of 7 rounds.
- **Screenshots.** A throwaway Playwright script took Ada's phone at 390 × 844 through 850 m (rock), 1,450 m (snow) and 2,050 m (summit), with one frame mid-climb at each reveal and the snow and summit reveals at 1,280 × 800. Bo, on a 375 × 600 phone, stayed in the meadow and missed round 2.
  - The review moved the sun, which had been hidden behind the prompt card on phones, down to sit partly behind the far peaks.
  - Not checked: real phones, Safari and Firefox. Safari before 16.4 and Firefox before 128 don't support `@property`, so the colours switch at once instead of blending.

### 2026-12-01 · Mountain theme, phase 2: the 3D host race

- Milan and Claude, on `claude/3d-host-409cb9` from `main` at `6fedcc2`, following [phase 2 of the mountain theme plan](../plans/mountain-theme.md#phase-2-3d-host-race-host-screen-only). Only the host screen changed: phones, the server, the protocol and scoring are untouched.
- **Loading.** `three` 0.187.0 is pinned exactly in `package.json`. `src/room.js` imports `src/host-scene.js`, which imports `three`, only when the role is host and the room has left the lobby. `vite.config.js` puts `three` in its own chunk:
  - `three-*.js`: 550.6 kB minified, **136.3 kB gzipped** (Vite's report). `host-scene-*.js`: 15.3 kB, 6.8 kB gzipped. The room page's own script is 23.3 kB, 8.9 kB gzipped.
  - `room.html` has no preload link for either chunk, and the new e2e spec checks that neither phone requests them.
  - `chunkSizeWarningLimit` is raised to 600 kB, because the `three` chunk is expected to be that size and only the host loads it.
- **Shared bands.** `src/altitude.js` holds the four bands (meadow 0, rock 500, snow 1,200, summit 2,000 m) with their ground colours from `scene.css`, and `bandFor()`. The phone's `renderScene()` now uses it instead of `zoneFor()`, and the 3D mountain paints its faces with it.
- **Layout.** `src/mountain-layout.js` is pure and unit-tested in `test/mountain-layout.test.js` (7 tests): the scale `max(2500, ceil(top / 500) * 500)`, heights and band edges, start angles spread evenly in join order (and unchanged when a player disconnects), a quarter-turn spiral up the slope that stays on the same surface function the mesh is built from, and ranks with ties checked against the server's `rank()`.
- **Scene** (`src/host-scene.js`, `createHostScene(container)` → `{ update, resize, dispose }`):
  - A flat-shaded mountain of 28 rings by 60 segments (3,420 triangles), painted by band and repainted when the scale grows, with a flat top for the podium and a flag. 280 instanced pines (130 on the meadow band, 150 round the base) and 70 instanced boulders on the rock band. About 8,200 triangles in the mountain, trees and boulders, plus a sky dome, ground and 16 far hills. No model files.
  - A dusk sky dome and fog. The sun sinks and warms each round, to golden hour on the last round and the results. Clouds drift beyond the camera's orbit so they never cover a climber.
  - Climbers are emoji sprites with name tags drawn on canvases, at a fixed size on screen. The climber sprite is depth-tested, so the peak hides it. Its labels are drawn on top and fade out when a ray from the camera hits the mountain first (checked every 4 frames), so the slope never cuts a label in half. A gold flag marks a lock-in while answering, and a disconnected climber is greyed out.
  - A lock-in moves the climber at once (0.9 s ease). Climbs that first appear with the reveal, which are the buzzer-graded drafts, start one after another, all within 3.2 s.
  - Answer tags appear above each climber at the reveal, bordered in the CSS tier colour, which the scene reads from the page. In rooms of more than 12, the tag shows the answer in its tier colour without points, as the dense 2D chart does.
  - Camera: a 75 s orbit with gentle height drift while the prompt is up; at the reveal a lower, closer sweep that makes a full turn in the reveal's length, held between 14 and 40 s (40 s when the host advances by hand), because a 5 or 10 s turn was too fast to read on a big screen; at the results it rises to the summit and orbits slowly. The podium (everyone with `podium` in `standings`) stands in a row on the summit facing the camera, first place in front, with their places above them.
  - Pixel ratio capped at 2. The loop pauses while the tab is hidden, and `dispose()` frees geometries, materials, textures and the WebGL context when the host leaves, closes the room, hits an error screen or falls back.
- **Nothing hidden.**
  - A ranking panel beside the canvas lists everyone by altitude, with rank, creature, name, altitude, a ✓ for a lock-in, and at the reveal each answer with its tier colour and points. Above 12 players it uses two narrower columns, decided by the room's size so the canvas never changes width mid-game; the tier legend shows at every 3D reveal.
  - Status, the legend, Pause/Resume and Next moved out of `renderChart()` into `renderHostControls()`, which runs in both modes.
  - `#chart` keeps rendering in 3D mode, visually hidden with `clip-path`, so the Ada and Bo proof still reads its lanes.
  - The same canvas moves onto the results screen beside the podium and standings.
- **Fallback to the 2D chart** for `?chart=2d`, when the renderer can't be created, or when the scene throws while running. The page logs a warning, frees the scene and stays on the 2D chart. **Reduced motion:** a fixed three-quarter view (a still summit view at the results), climbers jump to their altitude, and the clouds stay still.
- **Tests.**
  - `npm test` passed 63 tests (56 plus the 7 layout tests).
  - `npm run test:multiplayer` passed 9 browser tests. The 1,300 m / 900 m proof (47.1 s) passed unchanged against the hidden chart in 3D mode. The new `e2e/host-race.spec.js` has four tests: the host mounts a WebGL canvas with no console errors, the ranking lists both players with the right altitudes, ranks, lock-in and reveal answers, the canvas moves onto the results, and only the host requests the `three` chunk; `?chart=2d` shows the lane chart and loads no chunk; a page where WebGL can't start falls back; and a scene whose drawing starts throwing mid-round falls back. It attaches answer, reveal and results screenshots.
  - `npm run test:classroom` passed with 30 players and 7 of 7 rounds.
  - **Flaky check found and fixed.** In one of five full browser runs, `e2e/lobby.spec.js` failed: it checked the host and both phones one after another during the 3 s preview, and with the host now drawing WebGL on the CPU beside three other test workers, the answer box had opened on Bo's phone before his turn came. The three pages are now checked at once, with the same assertions. Three full runs since then passed 9 of 9, the proof taking 44.5–46.3 s.
- **Screenshots and frame rate.** `scripts/host-race-shots.js` (new, documented in the README) seats scripted players over WebSockets and plays the three-round Starter pack at 1280 × 800 in Playwright's Chromium, with round 2 closed by the buzzer. Headless Chromium draws WebGL with SwiftShader, a software renderer on the CPU, so these rates are a floor for a laptop with a GPU. Frames per second over 4 s:

  | Players | Answer | Reveal (after the buzzer round) | Results | Console errors |
  | --- | --- | --- | --- | --- |
  | 3 | 60.2 | 58.0 | 60.2 | none |
  | 12 | 59.7 | 59.7 | 59.7 | none |
  | 30 | 60.2 | 60.2 | 60.3 | none |
  | 30, reduced motion | 60.2 | 60.0 | 59.7 | none |

  The rate is held at the display's 60 Hz in every case, so the scene isn't the limit even on the CPU renderer. Each run saved answer, three reveals and results; they're kept outside the repo with the session notes, and `scripts/host-race-shots.js` reproduces them.

  - The review of earlier passes moved the clouds out beyond the camera (they had drifted across climbers), replaced a screen-space sky gradient with a dome (its horizon didn't meet the ground when the camera looked down at the summit), put the podium in a row facing the camera with places above (their tags had overlapped), and tightened the ranking's rows so a 12-player reveal fits one column (it had overflowed). Two columns from 9 players were tried and dropped: at 12 they left the panel mostly empty while answering and narrowed the canvas.
  - At 30 players the reveal's answer tags still overlap where climbers bunch together; the ranking panel is the readable record, as the plan intends.
  - At 1280 × 800 the ranking shows every row without scrolling at 3, 12 and 30 players, at the reveal too. With 30 players the results' full standings scroll inside their panel beside the summit view.
  - Reduced motion holds the three-quarter view through the round and cuts to a still summit view at the results.
- **Not checked:** a real projector or laptop GPU (only SwiftShader), Safari and Firefox, a laptop without WebGL outside the simulated test, and a host on a phone-sized screen beyond the narrow-layout CSS.

### 2026-12-02 · Splash page polish

Milan and Claude, on `splash-polish`. Milan chose layout fixes, gentle motion, how-to-play steps, a game preview, a favicon and link-preview tags; no footer.

- **Before** (390 × 844 and 1280 × 800): clouds sat on the title and summary, How to play floated over the mountains, a dark empty band sat under the buttons, the sun was hidden behind the peaks, and the text stayed small on a wide screen.
- **Layout.** `index.html` and `src/menu.css` only. The scene fills the first screen (`100svh`) and the buttons sit at its foot, just below the pines. Clouds keep to the top corners and low over the range on phones, and move into the margins on wide screens. The sun sets between peaks. Above 48 rem wide and 600 px tall the title, subtitle and summary grow for a projector.
- **Game preview, then removed.** A first draft put a small reveal card under the summary ("Name a planet" with three answers in tier colours). Milan removed it because it cluttered the page. What stays is three creatures (🦙 🦊 🐐) standing on the near slope as scenery, hidden from screen readers.
- **How to play** became four numbered steps (Host, Join, Answer, Climb). It first sat under Host room and opened below the first screen, but then the page had to scroll. At Milan's request it now sits under the summary, in the open sky, and its steps open as a panel over the scenery. Nothing moves and the page never scrolls: with the panel open, the page stays one screen tall at 375 × 667, 390 × 844 and 1280 × 800, and the panel ends above Join room at each size.
- **Motion,** CSS only and only under `prefers-reduced-motion: no-preference`: clouds drift a few vw over 30–52 s, the sun's glow breathes, the climbers step in place. A staggered fade-in of the draft card was dropped first, because a paused or throttled page left its text invisible.
- **Extras.** `public/favicon.svg` (a 16 × 16 pixel peak at dusk), a description, Open Graph title, description and URL, and a `summary` Twitter card. No preview image yet. `room.html` has no favicon link, since another branch is editing it.
- The page is still script-free. Join room and Host room keep their wording, so `e2e/lobby.spec.js` is unchanged.
- **Screenshots** at both sizes, before and after, plus How to play open at all three sizes, are kept outside the repo with the session notes.
- **Tests on the final page,** run on `splash-polish`: `npm test` passed 63 of 63. `npm run test:multiplayer` passed 9 of 9 in 45.3 s. `npm run test:classroom` passed with all seats, rounds, standings and private ranks matching the fixture. On an earlier draft, with the machine under load, two tests that don't touch the menu timed out once: `host-race` and the 1,300 m / 900 m proof. Both passed when re-run.
- **Not checked:** Safari, Firefox and a real phone; a reduced-motion browser (the motion is gated only by the `@media` rule); how the link preview looks when shared in a chat app.
