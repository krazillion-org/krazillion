# Mountain expedition theme and 3D host race

**Status — Phase 1 is done (merged in `2665d47`, [PR #13](https://github.com/krazillion-org/krazillion/pull/13)). Phase 2, the 3D host race, is next. Its section below was rewritten on 2026-12-02 to match what phase 1 actually shipped.** It covers features 1 and 2 in the [feature overview](feature-overview.md).

Krazillion used to copy Krillion's underwater Daily Dive. This plan gave it a theme of its own, a mountain expedition, and makes the host screen a 3D mountain the camera slowly orbits while every player climbs.

**Why a mountain rather than a space launch.** A mountain is a solid object that players climb on, so an orbiting camera gets depth, parallax and occlusion, and climbers really slip behind the peak. A space launch is mostly vertical lines against a starfield, so a moving camera adds little.

## Rules

- **Change what players see, not the data.** These stay as they are:
  - tier ids `plankton`, `schooler`, `rare`, `deep-cut` in [`src/prompts.js`](../../src/prompts.js), which the demo-pack validation, packs and tests use;
  - the snapshot field `depth` and `depthForPoints` in [`src/game.js`](../../src/game.js).
  
  The score is shown as altitude, still a positive "1,300 m", so the numbers in the e2e specs hold.
- **Creatures are data.** The server checks joins against [`src/creatures.js`](../../src/creatures.js), and its length caps a room. Keep 30 or more entries, because the classroom rehearsal and spelling benchmark seat 30 players.
- **One branch and PR per phase, from `main`.** `npm test`, `npm run test:multiplayer` and `npm run test:classroom` must pass. Merging doesn't deploy: Milan deploys by hand from Render when no games are running.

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

## What phase 1 shipped (PR #13, `2665d47`)

Phase 2 builds on this. The details and screenshots are in the [evidence](../evidence/multiplayer.md) entries dated 2026-12-01: "Mountain theme, phase 1", "Hosted games only" and "A grounded climber".

- **Hosted games only.** Solo play is removed ([decision log](../project-brief.md#decision-log)).
  - The menu at `/` offers **Join room** and **Host room**, and needs no script.
  - `src/main.js`, `src/style.css` and the solo phase machine in `src/game.js` are gone. The grading code, timings and `depthForPoints` stay, because the server uses them.
  - `npm test` dropped from 60 to 56 tests.
- **Players' phones have a 2D climbing scene.** [`src/scene.css`](../../src/scene.css), the `.mountain-scene` markup in [`room.html`](../../room.html), and `renderScene()` and `zoneFor()` in [`src/room.js`](../../src/room.js) draw it.
  - The climber stands on a ridge whose ground scrolls as the player climbs, and base camp falls away below.
  - **Four altitude bands** change the ground, the objects on the crest, the sky and the weather: meadow below 500 m, rock to 1,200 m, snow to 2,000 m, and the summit above. A three-round game reaches about 2,500 m, and the 30-player rehearsal reached 4,150 m.
  - The climb happens at the reveal. While answering, a locked-in answer's metres are held back from the scene, but not from the readout.
  - The phone's reveal shows a flagged-peak emblem, the tier name, the answer and "+60 pts · climb 600 m", and "No foothold" for a miss.
  - Colours blend between bands with `@property`, and reduced motion turns off the steps, the blending and the falling snow.
- **The host screen** keeps the 2D chart, in [`renderChart()`](../../src/room.js), on a plain dusk sky with a range of peaks.
  - Altitude runs up each lane, with 0 m at the bottom, on the scale `max(1000, ceil(top / 500) * 500)`. Answer tags flip below a climber in the top half.
  - More than 12 players (`DENSE_AFTER`) switch it to narrow lanes, with the tier legend at reveals.
  - `renderChart()` also sets the host status, the Pause/Resume button and Next. That code should move into a function both chart modes use.
  - Per the brief, a climber moves on the host chart as soon as the player locks in, unlike the phones, which wait for the reveal.
- **Look.**
  - Colour tokens in [`src/room.css`](../../src/room.css): `--pine` `#78d69b`, `--sunset` `#ff8a4c`, `--gold` `#ffd36d`, `--ink`, `--muted` and `--panel`.
  - Tier colours, set by `[data-tier]`: Base camp `#b8c4d6`, Ridge `#78d69b`, Summit `#ff8a4c`, First ascent `#c6a5ff`, and miss `#7c879a`.
  - Tier labels live in `tiers` in `src/prompts.js`.
- **Creatures.** 32 mountain animals and climbers, each a single codepoint. The tests use 🐐 🦙 🦊 🦉.
- **Words.** Climb, Join the climb, Start the climb, Back to base camp, Climbers, Summit push complete, and the "Altitude chart" list that the e2e lane helpers query by role.
- **Not checked yet:** real phones, Safari and Firefox. Safari before 16.4 and Firefox before 128 switch band colours at once instead of blending.

## Phase 2: 3D host race (host screen only)

**Goal:** on the host's big screen, replace the 2D lane chart with a 3D mountain that the camera slowly orbits, with every climber on its slopes. Phones, the server, the protocol and scoring don't change. Phones keep their 2D scene, and phase 2 only reuses its altitude bands and colours, so both screens tell the same story.

### Loading and fallback

- Add `three` at an exact version. Load it with `await import('three')` from `src/room.js`, only when the role is host and the room has left the lobby. Vite puts it in its own hashed chunk, so phones never download it.
- **Fall back to the 2D chart when:**
  - WebGL can't start, which is checked by creating a renderer in a `try`;
  - the URL has `?chart=2d`;
  - the scene throws while running.
  
  The fallback is the existing `renderChart()`, unchanged.
- **With `prefers-reduced-motion`,** the camera holds a fixed three-quarter view and climbers jump to their altitude instead of tweening.

### Shared altitude bands

- Move the band thresholds out of `zoneFor()` into a small shared module, `src/altitude.js`, which exports the bands (meadow 0, rock 500, snow 1,200, summit 2,000) and `bandFor(metres)`. `renderScene()` and the 3D scene both use it, so the two screens can't drift apart.

### `src/mountain-layout.js`

Pure functions with no `three` import, unit-tested in `test/mountain-layout.test.js`:
- **The altitude scale:** the 2D rule with a higher floor, `max(2500, ceil(top / 500) * 500)`, so all four bands are always on the mountain. The summit is the top of the scale.
- **Height:** a height for a number of metres, and the heights of the band edges for the current scale.
- **Start angles:** one per player, spread evenly around the base in join order, so climbers surround the mountain. They stay stable when someone disconnects.
- **Position:** a point on a gentle spiral path up the slope, from an angle and an altitude, about a quarter turn from base to summit. Climbers stay on their own side of the peak, but the path isn't a straight line.
- **Ranks:** rank plus podium flag for each player by altitude, using the same rule as the server's `rank()` (equal altitudes share a place).

### `src/host-scene.js`

`createHostScene(container)` returns `{ update(view), resize(), dispose() }`. `update(view)` takes the same host snapshot that `renderChart()` gets.

- **The mountain:**
  - a procedural, flat-shaded, low-poly peak (noise-displaced cone or lathe), coloured by band: meadow green with instanced pines, rock grey with boulders, snow white, and ice at the summit with a flag;
  - band edges come from `mountain-layout.js`, so they move up or down when the scale grows;
  - there are no model files, and so no asset licences.
- **Sky:** the host's dusk palette, with fog and a few cloud sprites. The sun sinks a little each round, reaching golden hour by the last round.
- **Climbers:**
  - Each climber's emoji is drawn on a `CanvasTexture` sprite. Name tags use the same technique, and `depthTest` lets them hide behind the peak as the camera passes.
  - A small flag shows that a player has locked in; a disconnected player is greyed out.
  - **When they move:** each climber tweens to its new altitude as soon as the snapshot changes, which keeps the brief's rule that the host shows a lock-in immediately. At the reveal, buzzer-graded climbs (drafts left in the box) tween one after another.
  - **Answer tags** appear above each climber at the reveal, coloured by tier from the CSS tier colours.
- **Camera by phase:**
  - preview and answer: a slow orbit, about 75 s per turn, with gentle height drift;
  - reveal: a slower sweep that passes every side of the mountain within the reveal countdown;
  - results: the camera rises to the summit, where the top three (by `standings`) stand with a flag.

### Nothing is ever hidden

- **A 2D ranking panel sits beside the canvas.** It shows rank, emoji, name and altitude, plus each answer and its tier colour at the reveal. A climber behind the mountain can always be read.
  - In dense rooms (more than 12 players) the panel scrolls or uses two columns, and the tier legend stays.
- **The clock, status, legend, Pause/Resume and Next stay as 2D overlays.** Pull their code out of `renderChart()` into a shared function, such as `renderHostControls()`, that runs in both modes.
- **`#chart` stays in the page and keeps rendering in 3D mode, visually hidden.** Screen readers keep a full text version, and the e2e proof's lane selectors and answer checks keep working.

### Performance

- About 10,000 triangles, instanced trees, at most 32 climber sprites, and the pixel ratio capped at 2.
- Pause the render loop while the tab is hidden, and dispose everything (geometries, textures, renderer) when leaving the round screens or the room.
- Check frame rate with 30 players at 1280 × 800, and record the gzipped size of the `three` chunk.

### Done when

- **Unit tests:** `test/mountain-layout.test.js` covers:
  - the scale floor and growth;
  - band edges;
  - evenly spread, stable start angles;
  - positions that rise with altitude and stay on the slope;
  - ranks with ties.
- **Existing checks:** `npm test`, `npm run test:multiplayer` and `npm run test:classroom` pass. The Ada and Bo proof (1,300 m and 900 m) still passes against the hidden `#chart`.
- **A new e2e spec:**
  - the host page mounts a WebGL canvas with no console errors;
  - the ranking panel lists every player with the right altitudes and reveal answers;
  - `?chart=2d` shows the 2D chart instead;
  - phones never request the `three` chunk;
  - it saves answer, reveal and results screenshots.
- **Screenshots:** 3, 12 and 30 players at 1280 × 800, plus one with reduced motion.
- **Docs:**
  - the README describes the 3D host and `?chart=2d`;
  - the status page and the overview's row 2 are updated;
  - a dated evidence entry records frame rate, bundle size and anything not checked, such as real projectors, Safari and Firefox.
