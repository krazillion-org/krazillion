# Room settings and auto-advance

**Status — Implemented on `room-settings`, not yet merged. Second in the [order of work](feature-overview.md#order-of-work), after the keepalive and before the mountain theme.** One change from this plan: the host's resume command is `unpause`, because `resume` already means reconnecting to a seat. It covers features 6 and 7 in the [feature overview](feature-overview.md).

## Why

- **The host has no say over the game.** Every room on a server plays the pack the server started with, in the same order, at a fixed 25-second answer time.
- **Advancing is manual.** The host has to click through every reveal, so whoever runs the game can't play it too.

This plan lets the host choose the game's settings in the lobby, and makes reveals advance on their own. Once the game starts, the big screen needs no clicks. The person running it opens the host page on the laptop or projector, presses Start, and joins from their phone like any other player.

This changes a written rule: the [brief](../project-brief.md) says a reveal waits for the host. The decision log records the new rule.

## Settings

The host chooses these in the lobby before Start. The server keeps them on the room and checks every value. Players see a one-line summary in their lobby, such as "Classroom pack · 7 rounds · 25 s answers".

| Setting | Values | Default |
| --- | --- | --- |
| Pack | Every pack the server has loaded: fixture, classroom, and any `--demo-pack` | The pack the server was started with |
| Rounds | 1 to the pack's size | The pack's size, at most 10 |
| Prompt order | Shuffled (a fresh random selection each game, no repeats) or pack order | Shuffled |
| Answer time | 15, 25 or 40 s | 25 s |
| Auto-advance | On or off | On |
| Reveal length | 5, 10, 15 or 20 s | 10 s |

Later settings are listed in the [feature overview](feature-overview.md), for example the player limit, late joining, spelling suggestions, hiding answer text and play again.

## Auto-advance, Pause and Next

1. A round closes at the buzzer, or early when every player has locked in. Both already happen.
2. With auto-advance on, closing the round also sets a **reveal deadline**, "reveal length" seconds later.
3. The big screen shows the reveal countdown. When it runs out, the next round's preview opens. After the last round, the game goes to results.
4. **Next** skips the rest of the countdown. It's the existing `advance` command, and it works with auto-advance on or off.
5. **Pause** holds the game at a reveal:
   - Pressed during a reveal, it stops the countdown, and **Resume** restarts the full reveal length.
   - Pressed during a preview or answer phase, it doesn't touch the answer clock. The game simply holds at the next reveal. That way, pausing never changes the time players have to answer.
6. With auto-advance off, every reveal holds until **Next**, as it does today.

A side effect is that a host who closes the tab no longer stalls the game: it plays through to results. This partly addresses the deferred "host leaves mid-game" item. Players still can't do anything about a host who paused and then left, but the room expires as usual.

## Changes

### Room rules: [`server/room.js`](../../server/room.js)

These stay pure functions with the time passed in.

- **`createRoom`** takes `revealMs` and `autoAdvance`, alongside the existing `previewMs` and `answerMs`.
- **The room gets `revealDeadline` and `paused`.**
  - Closing a round, whether in `closeRound` or the all-locked path in `submit`, sets `revealDeadline = now + revealMs` when auto-advance is on and the game isn't paused.
  - Closing a round needs `now`, which `reconcile` and `submit` already have.
- **`reconcile`** gains one more step: in `reveal`, if there's a `revealDeadline` and `now` has reached it, it advances. A delayed wake-up can still pass several deadlines in one call, as it does today.
- **`nextDeadline`** returns `revealDeadline` during a reveal.
- **New `pause(room, now)` and `resume(room, now)`.** Resuming during a reveal sets a fresh full reveal deadline.
- **`advance`** clears `revealDeadline`.

### Settings and packs: [`server/index.js`](../../server/index.js)

- **Packs are prepared once at startup.** `createAppServer` prepares every available pack with `prepareRounds` and keeps them in a map of id to `{ id, name, rounds }`. The demo pack's rounds are included when one is loaded.
- **The host's `welcome` lists the packs** as `[{ id, name, size }]`, together with the current settings.
- **New host-only, lobby-only command:** `{ type: 'configure', settings }`. The server checks every field against the table above, rejects unknown values with `bad-settings`, stores the result on the room entry, and broadcasts it.
- **`start` builds the room's rounds from the settings.** It takes the chosen pack and, when shuffled, draws a random selection without repeats; otherwise it takes the first N prompts. It then creates the rounds with the chosen answer and reveal timings.
- **New host-only commands `pause` and `resume`.**
- **Snapshots.**
  - Both roles get `settings` and `paused`.
  - During a reveal, both roles also get `revealDeadline`, so players can see "Next prompt in 7 s".

### Screens: [`room.html`](../../room.html) and [`src/room.js`](../../src/room.js)

- **Host lobby:** a settings form with a pack select, rounds, an order toggle, answer time, an auto-advance toggle and reveal length. Each change sends `configure`. The Start button shows the summary.
- **Player lobby:** the one-line settings summary.
- **Host reveal:** a countdown bar like the answer clock, plus **Pause/Resume** and **Next**. With auto-advance off, only **Next** shows, as today.
- **Player reveal:** "Next prompt in N s", or "Paused by the host".
- **Docs:** the protocol comment, the README, and a decision-log row for the new reveal rule.

### Tests and scripts

The fixture's expected scores depend on prompt order. Tests and scripts that check exact scores set `order: 'pack'`, and those that click through reveals set auto-advance off, so the 1,300 m and 900 m proof still holds. New tests cover the new behaviour.

## Checks

- **Room rules** in [`test/room.test.js`](../../test/room.test.js):
  - a reveal advances at its deadline, both after a buzzer and after an early close;
  - a delayed wake-up crosses a reveal deadline and the next preview in one `reconcile`;
  - Next during a countdown advances once, and the old deadline doesn't advance again;
  - Pause during a reveal holds it, and Resume gives a full reveal length;
  - Pause during an answer phase leaves the answer deadline unchanged, then holds at the reveal;
  - the last reveal goes to results.
- **Network tests:**
  - `configure` is host-only and lobby-only, and rejects bad values;
  - the pack list appears in the host's `welcome`;
  - shuffled rounds come from the chosen pack, with no repeats and the right count;
  - snapshots carry the settings and the reveal deadline;
  - a game with auto-advance on reaches results with no host commands;
  - a host who disconnects mid-game no longer stalls it.
- **Browser:** the existing two-player proof with pack order and auto-advance off, plus a new spec in which the host changes settings, players see the summary, a reveal auto-advances, and Pause and Next work.
- **Classroom rehearsal:** it passes with its fixed pack order. Add one run with auto-advance on and no host advances.
- `npm test`, `npm run test:multiplayer` and `npm run test:classroom` pass.

## Files

`server/room.js`, `server/index.js`, `room.html`, `src/room.js`, `src/room.css`, `test/room.test.js`, `test/room-network.test.js`, the e2e specs, `scripts/classroom-rehearsal.js`, the README and the brief. This overlaps the mountain theme's screens, so it's finished and merged before the theme starts.
