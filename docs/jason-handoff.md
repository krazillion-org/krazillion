# Jason’s handoff · November 26

Jason, live multiplayer works and is merged into `main` ([PR #1](https://github.com/jasonoh11/krazillion/pull/1), merge commit `b860b4f`). A host laptop and phones can play a full room in the browser. Automated tests cover the two-player fixture and a 30-player classroom rehearsal. Milan is pausing development here. This page tells you what's done, how to check it in a few minutes, and what to do next, in order. The dated evidence for every step is in [the status page](status.md).

## Where the project stands

| Roadmap stage | State |
| --- | --- |
| 1–2. Agree on a round and play solo | Done earlier (your `solo-loop` work). |
| 3a. Define the multiplayer flow | Done. See the [host and player walkthrough](project-brief.md#host-and-player-walkthrough). |
| 3b. Play a three-round room | **Done.** Stages 1–5 of the [implementation plan](multiplayer-implementation.md). |
| 4. Prepare the classroom experience | **Done in code.** Stage 6 of the plan. The four new prompts still need your approval (see priority 1 below). |
| 5. Rehearse and deliver | **Next.** Nothing has been tried on real phones, the presentation network or the projector yet. |

### What you can do with `main` now

- **Host:** choose **Host room** on the menu. The lobby shows a six-letter code, a join link and the player list. During a round there's a live depth chart where creatures sink as players lock in. Answers stay hidden until the round closes, and the host advances each reveal. The game ends with a podium and full standings. Rooms of more than 12 players switch to a compact chart so 30 people fit on a 1280 × 800 screen.
- **Phones:** choose **Join room**, or open the host's link, then pick a name and creature. Each round shows a private "isn't on the list, try another" message for wrong guesses. Your first accepted answer locks you in. At the buzzer, anything left in the box is graded. Phones only ever see their own depth and rank. A reload keeps your seat and draft. If the connection drops, a "Reconnecting…" banner appears and text typed meanwhile is sent once it reconnects.
- **Packs:** `npm start` runs the three-prompt fixture. `npm run start:classroom` runs the seven-prompt class pack.

## Check it yourself (about 5 minutes)

Use Node 24 with its bundled npm. Milan's runs used Node 22.13.1, which also worked.

```sh
git switch main && git pull
npm ci
npx playwright install chromium   # one-time browser download
npm test                          # 28 Node tests: solo rules, room rules, protocol, packs
npm run test:multiplayer          # builds, then runs both browser tests (about 45 s)
npx playwright show-report        # screenshots plus the expected-vs-observed table
npm run test:classroom            # one host and 30 scripted players, seven prompts (about 46 s)
```

Expected results:
- `npm run test:multiplayer`: Ada finishes 1st at **1,300 m** and Bo 2nd at **900 m**.
- `npm run test:classroom`: "All seats, rounds, standings and private ranks match the fixture."

To play by hand, run `npm run build && npm start`. Open the **"Host for phones at http://…"** address it prints, not `localhost`, because phones can't reach `localhost`. Then join from phones on the same Wi-Fi.

## Where things live

| Path | What it is |
| --- | --- |
| [`src/game.js`](../src/game.js) | Solo rules plus the shared answer lookup (`buildAnswerIndex`, `gradeAnswer`, `depthForPoints`). |
| [`src/prompts.js`](../src/prompts.js), [`src/packs.js`](../src/packs.js) | The three-prompt fixture, and the `fixture` and `classroom` packs. |
| [`server/room.js`](../server/room.js) | Room rules with no networking: phases, deadlines, retries, lock-in, buzzer grading, ranks. Time is passed in, so the tests never sleep. |
| [`server/index.js`](../server/index.js) | HTTP and WebSocket server (`sirv` + `ws` on one port, `/room`). The message protocol is documented at the top. Snapshots are filtered by role, which is what keeps answers and other players' scores private. |
| [`room.html`](../room.html), [`src/room.js`](../src/room.js), [`src/room.css`](../src/room.css) | Host and player screens. The solo game is untouched in `index.html` and `src/main.js`. |
| [`test/`](../test), [`e2e/`](../e2e), [`scripts/classroom-rehearsal.js`](../scripts/classroom-rehearsal.js) | Node tests, Playwright browser tests, and the 30-player rehearsal. |

The server owns all game state, including the clock, grading and scores. Browsers only render the latest snapshot and animate the countdown locally. `npm start` serves the built `dist/`, so **rebuild after editing anything in `src/` or the HTML pages**. For fast UI work, keep `npm start` running and use `npm run dev` in a second terminal, which forwards `/room` to port 3000.

## Next priorities, in order

### 1. Approve or change the four classroom prompts (decision, about 20 minutes)

The classroom pack appends continents, chess pieces, noble gases and US states bordering Canada to the three fixture prompts. Milan and Claude drafted them from sources that list each complete set. They're logged as **proposed** in the [decision log](project-brief.md#decision-log). The judgement calls are:
- the tier for each answer;
- the aliases Oceania and Australia/Oceania → Australia, Horse → Knight, and Castle → Rook;
- oganesson as a Deep Cut, though its source calls it a noble gas only "in some cases";
- Ohio and Pennsylvania as Deep Cuts, though they border Canada only through Lake Erie.

**To change them:** edit `src/packs.js` and update `test/packs.test.js`. Then update the hand-written expected points in the `plays` table at the top of `scripts/classroom-rehearsal.js`. The rehearsal deliberately doesn't use the game code to work out its expected scores, so it will report mismatches until those points match the new tiers. Run `npm test` and `npm run test:classroom`, then change the decision log row from "Proposed" to "Confirmed".

**Done when:** the decision log row is confirmed and both commands pass.

### 2. Play on real phones (about 30 minutes, ideally with 3–5 people)

Everything so far ran on one laptop with emulated phone screens. On your home or lab network:
1. Run `npm run build && npm run start:classroom`.
2. Open the printed network address on the laptop.
3. Join from real iPhones and Androids.

Check these:
- The answer box and Dive button stay visible with the phone keyboard open. The solo iPhone keyboard check is still open too.
- Locking the phone or switching apps mid-answer: on return it should reconnect and keep the draft.
- Two people picking the same creature.
- A reload mid-round.
- The host chart from the back of a room.

Record device models, what passed and anything broken on the status page.

### 3. Rehearse on the presentation network (before demo day)

**Biggest unknown:** many campus Wi-Fi networks stop devices from reaching each other, so phones may not be able to open the laptop's address at all. Test this early on the actual classroom network, using the same steps as priority 2. Decide on a fallback if it fails, such as a phone hotspot or a travel router the laptop and players join. Also check that the projected host chart is readable, with 30 names and the reveal legend.

The roadmap asks you to record the client count, procedure, expected and observed results, and any limitation.

### 4. Make sure both of you can run the fallback

If the room network fails during the demo, the backup is the two-player fixture: `npm run test:multiplayer` and its report, or a live room with two phones. Both of you should run it once on your own machines before demo day.

### 5. Build the final slide deck

The [course guide](../project-guidelines/948_final_project_guide-slides.pdf) asks for contributions, two decisions, a debugging story and a specific limitation. The material is already recorded:
- **Contributions:** the solo game, flow definition and plan were Jason and Codex. Multiplayer stages 1–6 were Milan and Claude. Credits are in each [status](status.md) entry.
- **Decisions:**
  - grading the last draft at the buzzer, rather than timing out like solo;
  - snapshots filtered by role, so privacy is enforced on the server;
  - the compact chart for class-sized rooms;
  - hand-written expected totals in the rehearsal, instead of reusing the game's own scoring.
- **Debugging stories:**
  - The 30-player chart overflowed by six lanes and was only caught by taking a screenshot. That led to the compact layout.
  - A command sent before joining returned "no such room", caught by the error test.
  - A deliberately planted bug (grading a locked-in player again at the buzzer, so they scored twice) passed every room test. That showed a gap, and a test was added for it.
- **Limitations:**
  - Answer fairness: the curated sets miss plausible answers, and plurals aren't accepted.
  - Rooms live only in memory, so restarting the server ends the game.
  - Real-phone and network behaviour was only checked by you in rehearsal.

### 6. Still unclaimed

- **Proposal submission:** the status page still lists it as unclaimed. Milan deprioritised it, but confirm its Canvas status.
- **Optional stretch:** the prompt-curation agent. Revisit only after the demo works on the real network.

## Known limits and gotchas

- Rooms are held in memory and never cleaned up until the server restarts. That's fine for one class session.
- The server must be reachable from the phones (see priority 3). The host lobby warns when it was opened on `localhost`.
- The host is a single seat. If two tabs resume the same seat, the older one is told it was replaced and stops reconnecting.
- Accepted answers are exact matches after normalising case, spacing and Unicode. "Pawns" or "WA" won't count.
- Playwright tests use their own port, 4173. Set `PLAYWRIGHT_CHANNEL=chrome` to use an installed Chrome instead of the downloaded Chromium.

Claim your next task on the [status page](status.md) before starting, following [AGENTS.md](../AGENTS.md).
