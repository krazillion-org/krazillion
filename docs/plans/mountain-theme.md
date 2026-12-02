# Mountain expedition theme and 3D host race

**Status — Phase 1 (2D re-theme) implemented on `mountain-theme` on 2026-12-01, not yet merged; [evidence](../evidence/multiplayer.md#2026-12-01--mountain-theme-phase-1). Phase 1 now also removes solo play and moves its climbing scene onto players' phones (step 7). Phase 2 (3D host race) is fourth in the [order of work](feature-overview.md#order-of-work) and not started.** It covers features 1 and 2 in the [feature overview](feature-overview.md).

Krazillion currently copies Krillion's underwater Daily Dive. This plan gives it a theme of its own, a mountain expedition, and makes the host screen a 3D mountain the camera slowly orbits while every player climbs.

**Why a mountain rather than a space launch.** A mountain is a solid object that players climb on, so an orbiting camera gets depth, parallax and occlusion, and climbers really slip behind the peak. A space launch is mostly vertical lines against a starfield, so a moving camera adds little.

## Rules

- **Change what players see, not the data.** These stay as they are:
  - tier ids `plankton`, `schooler`, `rare`, `deep-cut` in [`src/prompts.js`](../../src/prompts.js), which the demo-pack validation, packs and tests use;
  - the snapshot field `depth` and `depthForPoints` in [`src/game.js`](../../src/game.js).
  
  The score is shown as altitude, still a positive "1,300 m", so the numbers in the e2e specs hold.
- **Creatures are data.** The server checks joins against [`src/creatures.js`](../../src/creatures.js), and its length caps a room. Keep 30 or more entries, because the classroom rehearsal and spelling benchmark seat 30 players. When the list changes, the emoji in the tests and specs change with it.
- **One branch and PR per phase, from `main`.** `npm test`, `npm run test:multiplayer` and `npm run test:classroom` must pass. Merging redeploys the live site and ends open rooms, so don't merge during a game.

## Phase 1: 2D re-theme (solo and rooms)

1. **Words.**

   | Now | New |
   | --- | --- |
   | Dive (answer button) | Climb |
   | Begin Descent | Begin Ascent |
   | Back to the surface | Back to base camp |
   | Divers | Climbers |
   | Dive in | Join the climb |
   | Dive complete | Summit push complete |
   | Depth chart | Altitude chart |
   | Solo depth −1,300 m | Altitude 1,300 m |

   Files: `index.html`, `room.html`, `src/main.js`, `src/room.js`. Rename `leaveForSurface` to `leaveForBaseCamp`.
2. **Tier labels**, labels only: Base camp → Ridge → Summit → First ascent. The solo reveal notes (`src/main.js:75-80`) change to match.
3. **Creatures.** 32 mountain animals and climbers, as single-codepoint emoji where possible (🐐 🦙 🦅 🐻 🦊 🐺 🐑 🦌 🦉 🐇 🦬 🐏 🐆 🧗 ⛷️ 🏂 …). Avoid ZWJ sequences, which older phones show as two symbols.
4. **Palette and scenery.**
   - New colour tokens in `src/room.css`, `src/menu.css` and `src/style.css`: alpine dusk sky, snow, pine green, sunset orange, slate. Tier colours change to match.
   - The solo CSS scene (`src/style.css:49-334`) becomes a mountainside. Zones `shallows`, `twilight`, `abyss` become `forest`, `alpine`, `summit`. The krill mascot becomes a climber, the boat becomes a ⛺ base camp, and the camera scrolls up instead of down.
   - The menu shows peaks instead of sea.
5. **Room settings screens.** Re-theme the host settings form, the players' settings summary and the reveal countdown with Pause and Next, which [room settings](room-settings.md) adds first.
6. **Tests.** Update the text, role names ("Altitude chart") and emoji in `e2e/lobby.spec.js` and `e2e/multiplayer.spec.js`, and the emoji in `test/room*.test.js`.
7. **Hosted games only** ([decision](../project-brief.md#decision-log), 2026-12-01). Solo play is removed, and its scene moves onto players' phones.
   - The menu at `/` keeps the mountain scenery and offers only **Host room** and **Join room**. "How to play" describes a hosted game. `src/main.js` and the solo phase machine in `src/game.js` (`createGame`, `updateGame`, `phaseDeadline`, `totals`) and their tests go; the shared grading code and timings stay, because the server uses them.
   - The player screen in `room.html` gets the mountainside from solo: sky zones, far peaks, the cloud layer, base camp, the pixel climber on its rope and the altitude ruler. It reads `you.depth` from each snapshot, and the camera scrolls up at the reveal when the player's altitude rises.
   - The climber always stands on the mountain, with no rope. The ridge stays at the ground line and its ground texture scrolls down as the player climbs, while base camp falls away below. Ground, crest, sky and weather change through four bands: meadow below 500 m (grass, pines, sun), rock to 1,200 m (boulders, paler sky), snow to 2,000 m (snowfields, overcast, falling snow) and the summit above (ice, a flag, stars, heavier snow). The climber takes a few steps while the scene climbs.
   - The phone's reveal uses the solo layout: the flagged-peak emblem, the tier name, the answer, and "+60 pts · climb 600 m". A miss shows "No foothold". The waiting line ("Next prompt soon.", "Paused by the host.") stays under it.
   - The prompt, readouts, answer box and the "Use [answer]" suggestion sit over the scene. Check the layout at 390 × 844 and on a short screen.
   - The host screen keeps its chart. Its scene stays the plain dusk background.

**Done when** all three checks pass, screenshots are taken at 390 × 844 and 1280 × 800 (menu, lobby, a phone during answer and reveal, chart and results), and `docs/evidence/` has an entry.

## Phase 2: 3D host race (host screen only)

- **Loading.**
  - Add `three` at an exact version, loaded with `await import('three')` from `src/room.js` for the host role only. Vite gives it its own chunk, so phones never download it.
  - Fall back to the current 2D chart if WebGL fails, or when the URL has `?chart=2d`.
  - With `prefers-reduced-motion`, the camera stays still.
- **`src/mountain-layout.js`** (pure functions, unit-tested):
  - the altitude scale, using the 2D chart's rule `max(1000, ceil(top/500)*500)`;
  - each player's start angle, spread evenly around the base so climbers surround the mountain;
  - the spiral position for an angle and altitude.
- **`src/host-scene.js`:** `createHostScene(container)` returns `{ update(view), resize(), dispose() }`.
- **Scene.**
  - A procedural, flat-shaded, low-poly peak with a snow cap. There are no model files, so there are no asset licences.
  - Instanced pine trees, cloud sprites and fog.
  - A sun that sinks a little each round, reaching golden hour by the last round.
  - Altitude flags on the slope.
- **Climbers.**
  - Each climber is an emoji drawn on a `CanvasTexture` sprite with a name tag. Climbers hide behind the peak as the camera passes.
  - A planted flag shows that a player has locked in; a disconnected player is greyed out.
  - Climbers move smoothly toward the altitude in each snapshot, and all game logic stays on the server.
- **Camera by phase.**
  - Preview and answer: a slow orbit, about 75 s per turn, with gentle height drift.
  - Reveal: climbers climb one after another, and tier-coloured answer tags appear above them.
  - Results: the camera flies to the summit, where the top three stand with a flag.
- **Nothing is ever hidden.**
  - A 2D ranking panel beside the canvas shows rank, emoji, name and altitude, plus each answer and tier at reveal. A climber behind the mountain can still be read.
  - The clock, status, tier legend and advance button stay as 2D overlays. Their code moves out of `renderChart()` (`src/room.js:334-373`) into a function both modes use.
  - `#chart` stays in the page, visually hidden, for screen readers and the e2e selectors.
- **Performance.** About 10,000 triangles, at most 32 sprites, and the pixel ratio capped at 2. Pause rendering while the tab is hidden, and dispose the scene when leaving. Check with 30 players at 1280 × 800.

**Done when:**
- the layout unit tests pass;
- a new e2e spec checks that the host page mounts a WebGL canvas with no console errors and that `?chart=2d` shows the 2D chart, and saves reveal and results screenshots;
- the Ada and Bo proof (1,300 m and 900 m) and the classroom rehearsal still pass;
- the README notes the fallback, and the evidence records frame rate and bundle size.
