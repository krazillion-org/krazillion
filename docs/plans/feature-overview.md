# Feature overview

**Status — Living overview. Update a row whenever a feature starts, finishes or changes plan.**

This page lists every feature we want to add after the public deploy at <https://krazillion.onrender.com>, each with why we want it and where it stands. When we start a feature, it gets its own plan in `docs/plans/<feature>.md` with step-by-step checks. This page then links to that plan and keeps only a summary. Milan uses these plans to iterate on ideas. Jason is welcome to read and comment.

## Features

| # | Feature | Why | State | Plan | Depends on | Main files touched |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Mountain theme (2D re-theme) | Give Krazillion its own identity instead of copying Krillion's ocean dive | **Next** | [mountain-theme.md](mountain-theme.md) | 6 and 7 merged first | `index.html`, `room.html`, `src/main.js`, `src/room.js`, `src/*.css`, `src/creatures.js`, `src/prompts.js` (labels), e2e specs |
| 2 | 3D host race | Make the host screen a slowly orbiting 3D mountain where every player climbs | Implemented on `claude/3d-host-409cb9`, not yet merged ([evidence](../evidence/multiplayer.md)) | [mountain-theme.md](mountain-theme.md) | 1 | `src/room.js`, `room.html`, `src/room.css`, new `src/host-scene.js`, `src/mountain-layout.js` and `src/altitude.js`, `package.json` (`three`) |
| 3 | User-submitted prompts | Let the prompt library grow without the team writing every prompt | **On hold.** Milan felt it works against the randomness of prompts; revisit later. [Design kept below](#user-submitted-prompts) | none | 6, a storage choice | `server/`, a database layer, submission and review pages |
| 4 | Keepalive for quiet lobbies | Render's free plan sleeps after 15 minutes without incoming traffic, and a quiet lobby could end its room | Merged in `44965c2`; live check pending | [keepalive.md](keepalive.md) | none | `server/index.js`, connection code in `src/room.js`, `test/room-network.test.js` |
| 5 | Host leaves mid-game | Phones wait at "Waiting for the host…" until the room expires | Mostly solved by auto-advance (7): the game plays on to results. Still open: a host who paused and left | [status page](../status.md) | 7 | `server/index.js`, `server/room.js`, `src/room.js` |
| 6 | Host picks pack, rounds and timing per room | Every room plays the server's startup pack in a fixed order at a fixed time | Implemented on `room-settings` | [room-settings.md](room-settings.md) | none | `server/room.js`, `server/index.js`, host lobby in `room.html` and `src/room.js`, tests |
| 7 | Auto-advance with Pause and Next | Manual advancing means whoever runs the game can't play. With auto-advance, they press Start on the big screen and play from a phone | Implemented on `room-settings` | [room-settings.md](room-settings.md) | none | same as 6 |
| 8 | Sound and shareable results | Make reveals and the finish feel bigger, and give players a spoiler-free result to share | Planned, last | [sound-and-sharing.md](sound-and-sharing.md) | 1 (tier names and colours) | new `src/sound.js` and `src/share.js`, host and results screens |
| 9 | Custom domain | A memorable address instead of `krazillion.onrender.com` | Deferred, per the [status page](../status.md) | none | none | Render settings and DNS only |
| 10 | Generated prompt bank | Hundreds, then thousands, of prompts with real answer lists, generated from open data (Wikidata first) and checked automatically, so nobody writes or approves prompts by hand. Hosts choose a topic or Random, not individual prompts | Planned 2026-12-02: Stage A (generated packs, smarter spelling suggestions) for the demo, Stage B (meaning-based suggestions, Postgres, play data) later | [generated-prompt-bank.md](generated-prompt-bank.md) | 6 | Stage A: new `pipeline/` and `content/`, `server/index.js` (loading packs, Mixed, variety rules), `server/suggestions.js`, the host lobby's Topic label in `room.html` and `src/room.js`, `render.yaml` (`startCommand`), tests |
| 11 | Demo, topics and Jev in one server | Merge the unmerged `bank-generator` branch into today's `main`, and extend Jason's Jev suggestions from the Demo pack to every generated topic | **Planned 2026-12-04** | [bank-and-jev.md](bank-and-jev.md) | 10 (`bank-generator`), Jason's Demo and Jev work | `server/index.js`, `server/semantic-suggestions.js`, `server/shortlist-client.js`, `render.yaml`, `package.json`, `README.md`, tests |

Feature 7 replaces the earlier idea of a separate big-screen spectator role. With auto-advance, the host page *is* the big screen, and the person running the game plays on a phone.

Later room settings, after 6: a player limit below 32, joining after the game has started, spelling suggestions on or off, showing tiers without answer text on the big screen, and "Play again" with the same players and room code.

## Order of work

1. [Keepalive](keepalive.md). It's small and can run in its own worktree beside step 2, because it only touches connection code.
2. [Room settings and auto-advance](room-settings.md). These change the server rules and the host lobby.
3. [Mountain theme, phase 1](mountain-theme.md): the 2D re-theme, which reskins the finished lobby and reveal controls.
4. [Mountain theme, phase 2](mountain-theme.md): the 3D host race.
5. [Sound and sharing](sound-and-sharing.md), which uses the theme's tier names and colours.
6. [Generated prompt bank](generated-prompt-bank.md), Stage A first: the generator for one family, automatic checks, several packs plus Mixed, smarter spelling suggestions, then a few hundred prompts and an audit. Stage B follows when needed. Stage A shares `room.html` and `src/room.js` with sound and sharing, but only the host lobby's settings, while sound and sharing changes the reveal and results screens. The two can run side by side in separate worktrees if each keeps to its own section.
7. [Demo, topics and Jev in one server](bank-and-jev.md): merge `bank-generator` into `main`, give every pack with vectors Jev suggestions, and measure them on the generated labels before turning them on for topics.

## Working approach: one at a time or in parallel

- **Sequential when features share files.** The theme's phase 1 and phase 2 both change `src/room.js`, `room.html` and `src/room.css`, so they run one after the other.
- **In parallel with worktrees only when the files don't overlap.**
  - Each worktree gets its own branch and PR from `main`.
  - PRs merge one at a time. Merging doesn't deploy; the live site updates only when someone deploys by hand from Render.
  - Example: the keepalive (4) can run beside theme phase 1 if it changes only `server/index.js`, its tests and the connection code in `src/room.js`, not the screens phase 1 re-themes.
- **Before starting, check the "Main files touched" column.** If two active features share a file, finish one first or agree which sections each one owns.

## User-submitted prompts

**On hold since 2026-12-01.** Milan felt that players submitting prompts works against the randomness of the questions. This design is kept so we can revisit it. If the feature restarts, it becomes `user-prompts.md`.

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
