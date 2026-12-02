# Feature overview

**Status — Living overview. Update a row whenever a feature starts, finishes or changes plan.**

This page lists every feature we want to add after the public deploy at <https://krazillion.onrender.com>, each with why we want it and where it stands. When we start a feature, it gets its own plan in `docs/plans/<feature>.md` with step-by-step checks. This page then links to that plan and keeps only a summary. Milan uses these plans to iterate on ideas. Jason is welcome to read and comment.

## Features

| # | Feature | Why | State | Plan | Depends on | Main files touched |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Mountain theme (2D re-theme) | Give Krazillion its own identity instead of copying Krillion's ocean dive | **Active**: phase 1 next | [mountain-theme.md](mountain-theme.md) | none | `index.html`, `room.html`, `src/main.js`, `src/room.js`, `src/*.css`, `src/creatures.js`, `src/prompts.js` (labels), e2e specs |
| 2 | 3D host race | Make the host screen a slowly orbiting 3D mountain where every player climbs | **Active**: phase 2, after 1 | [mountain-theme.md](mountain-theme.md) | 1 | `src/room.js`, `room.html`, `src/room.css`, new `src/host-scene.js` and `src/mountain-layout.js`, `package.json` (`three`) |
| 3 | User-submitted prompts | Let the prompt library grow without the team writing every prompt | Design only, [below](#user-submitted-prompts) | `user-prompts.md` when started | 6, a storage choice | `server/`, a new database layer, a submission page, an admin review page |
| 4 | Keepalive for quiet lobbies | Render's free plan sleeps after 15 minutes without incoming traffic. Phones waiting in a lobby send nothing, so a long lobby could end its room | Next small task | none yet | none | `server/index.js`, connection code in `src/room.js`, `test/room-network.test.js` |
| 5 | Host leaves mid-game | Phones wait at "Waiting for the host…" until the room expires | Deferred, with a design on the [status page](../status.md) | none yet | none | `server/index.js`, `server/room.js`, `src/room.js`, brief |
| 6 | Host picks pack and rounds per room | Today every room on a server plays the pack chosen at startup | Idea | none yet | none | `server/index.js`, host lobby in `src/room.js` and `room.html` |
| 7 | Big-screen spectator view | Show the 3D race on a projector while the host controls the game from a phone | Idea | none yet | 2 | `src/room.js`, `server/index.js` (a spectator role) |
| 8 | Sound, music and a shareable results card | Make reveals and results feel bigger, and give players something to keep | Idea | none yet | 1 | `src/room.js`, `src/main.js`, assets |
| 9 | Custom domain | A memorable address instead of `krazillion.onrender.com` | Deferred, per the [status page](../status.md) | none | none | Render settings and DNS only |

## Working approach: one at a time or in parallel

- **Sequential when features share files.** The theme's phase 1 and phase 2 both change `src/room.js`, `room.html` and `src/room.css`, so they run one after the other.
- **In parallel with worktrees only when the files don't overlap.**
  - Each worktree gets its own branch and PR from `main`.
  - PRs merge one at a time, because each merge redeploys Render and ends any open rooms.
  - Example: the keepalive (4) can run beside theme phase 1 if it changes only `server/index.js`, its tests and the connection code in `src/room.js`, not the screens phase 1 re-themes.
- **Before starting, check the "Main files touched" column.** If two active features share a file, finish one first or agree which sections each one owns.

## User-submitted prompts

This is a design, not a commitment. Turn it into `user-prompts.md` when the feature starts.

### Memory and storage

- **Memory holds live rooms.** They are fast and disposable, and losing them on a restart is acceptable.
- **A database holds the library:** prompts, answer keys and answer statistics. These must survive restarts and deploys.
- **When a room is created, the server copies the prompts it needs from the database into memory.** It reuses `prepareRounds` in [`server/demo-pack.js`](../../server/demo-pack.js), so grading and spelling suggestions work as they do now.
- **SQLite is a single file.** Its `:memory:` mode, or a file on Render's free disk, is lost on every restart, deploy or sleep. Keeping it needs either a paid Render instance with a persistent disk or a hosted SQLite-compatible database such as Turso. Decide when we build it. Node's built-in `node:sqlite` avoids a native dependency.

### Review without an admin bottleneck

Thirty players each submitting a prompt with ten or more answers would mean hundreds of answers for one admin to check. The design avoids that:

- **Submitters give a prompt and a source**, such as a list page, not an answer key.
- **The answer key is drafted automatically from the source.** It's then checked with the demo-pack rules: unique ids, no colliding names or aliases, and an answer count matching the source.
- **An admin reviews prompts, not answers:** one approve or reject per prompt. An AI pre-screen first checks that the prompt is a closed, checkable set, is safe, and isn't a duplicate. Only the items it flags reach the queue.
- **Play fills the gaps.** Wrong guesses that many players type become "possible missing answers" or aliases, so review effort grows with disagreement rather than with the size of the key.

### Rarity from play

Tiers come from how often players give each answer, which is how Krillion works. New prompts start with a default tier and are recalculated after enough plays. This replaces the fixed tiers written by hand today.

### Players never get their own prompts

Each browser keeps an anonymous author token in `localStorage` and sends it with submissions. When a room picks prompts, it skips any prompt whose author token matches a player seated in the room.

### Overlaps to keep in mind

- Jason's demo-pack JSON format ([`server/demo-pack.js`](../../server/demo-pack.js)) should be the import and export format for prompts.
- Hosts need to choose prompts or packs per room first (feature 6).
- The decision log records that user-submitted prompts and live rarity, out of scope in the first demo, are now a proposed direction.
