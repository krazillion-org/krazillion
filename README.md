# Krazillion

A course project exploring a live, multiplayer version of Krillion's Daily Dive. It's live at <https://krazillion.onrender.com>: a host opens a room and players join from their phones. A three-round solo dive also runs locally.

Start with [the project brief](docs/project-brief.md). [The reference-game notes](docs/reference/reference-game.md) separate observed Krillion behavior from our proposed changes. [The proposal draft](docs/course/proposal-draft.md) is the submission working copy. Course requirements are in `project-guidelines/`.

When a decision changes, update the brief's decision log and the proposal if it is affected. Keep evidence for design choices, tests, and debugging alongside the code as the project develops.

## Developing together

Start with the [current status and available tasks](docs/status.md). [docs/README.md](docs/README.md) explains how the docs are organised. The [implementation roadmap](docs/roadmap.md) gives the proposed build order and a completion check for each stage. The [root agent instructions](AGENTS.md) explain how to claim work, improve the development environment, and leave a handoff another partner or agent can use.

## Play locally

Install Node.js 24 and use its bundled npm. From the repository root, run:

```sh
npm ci
npm run build && npm start
```

Open `http://localhost:3000` and choose **Host room** for the big screen. Players choose **Join room** on their phones, or follow the host's join link; the next section explains which address phones need. Each round gives 3 seconds to read the prompt and, by default, 25 seconds to answer, with retries until the deadline. There is no solo mode: it was removed on 2026-12-01, and each phone now shows the climbing scene that solo had.

The score is shown as altitude, so a higher climb means rarer answers. The theme only changes what players see: the code, the room snapshots and the packs still use the field `depth` and the tier ids `plankton`, `schooler`, `rare` and `deep-cut`. The [mountain theme plan](docs/plans/mountain-theme.md) has the details.

Run `npm test` for the answer and room rules, and `npm run build` to produce the static site in `dist/`.

## Play a multiplayer room

The room server serves the built site and runs rooms over a WebSocket at `/room`. It does not watch for changes, so rebuild after editing anything in `src/` or the HTML pages:

```sh
npm run build && npm start
```

It listens on port 3000 by default. Set `PORT` to use another port. At startup it prints a `Host for phones at http://<network address>:3000/room.html?host` line. Open that address on the laptop that will show the host screen, so the join link and code it displays work on phones connected to the same network. A host page opened on `localhost` shows a warning, because phones can't reach that address. Players use **Join room** on the menu, or open the join link. Rooms live in memory, so restarting the server ends them. To stay safe on a public address, the server keeps at most 200 rooms open, and a host who tries to make another is asked to try again later. A room closes on its own after 30 minutes with nobody connected, or after 2 hours with no commands from anyone. `createAppServer` in `server/index.js` takes `maxRooms`, `emptyRoomMs` and `idleRoomMs` to change these. The message format is documented at the top of `server/index.js`.

For the five-round graded demo, run the **Demo** pack. The Render blueprint uses the same start command:

```sh
npm run build:demo
with-secrets ~/dotfiles/secrets/jev.env -- npm run start:demo
```

For a manual check, select **Demo** and **Pack order** and join with two players. On the first prompt, **Name a programming language.**, submit **the one with goroutines**. Tap **Use Go** to lock in 30 points.

The seven-prompt **Classroom** pack keeps the three fixture prompts and adds four more (see `src/packs.js`). To make Classroom the default locally:

```sh
npm run build && npm run start:classroom
```

`npm start -- --pack classroom` does the same thing. Without `--pack`, the server uses the three-round fixture pack.

To play the generated topic packs (see [Generated prompt bank](#generated-prompt-bank)), run:

```sh
npm run build && npm run start:bank
```

This is `npm start -- --content`: every pack in `content/packs/` becomes a topic, plus **Random**, which draws from all of them and is the default. `--content <dir>` reads another folder, and `--pack classroom` makes that pack the default instead.

**Everything at once, as the live site runs it.** This serves Demo (the default, with Jev), every generated topic and Random:

```sh
npm run build:all
with-secrets ~/dotfiles/secrets/jev.env -- npm run start:all
```

- **`build:all`** builds the site and runs `npm run prepare:suggestions -- --all`. That writes a gitignored `<pack>.suggestions.bin` of MiniLM answer vectors beside every pack in `content/packs/`, and the meaning shortlist needs one per pack. The first run downloads the model and takes about 10 s; later runs reuse unchanged vectors. Run it again after `npm ci`, or whenever a pack changes.
- **`start:all`** is `--content --demo-pack content/packs/professor-demo.json`. The Demo file is skipped when the topic folder is loaded, and Random leaves it out.
- **Jev** (meaning-based **Use [answer]** suggestions) needs `TYPESAFE_API_KEY`. It's on for Demo. `--jev-topics` turns it on for every topic with vectors as well, and the live site uses it (`npm run start:all -- --jev-topics` in `render.yaml`). `--no-jev` turns it off everywhere. A pack without vectors, and the built-in packs, stay spelling-only. Prompt ids must be unique across all loaded packs.
- **Measuring a topic:** `npm run eval:suggestions -- content/packs/<topic>.json content/labels/<topic>.json` measures shortlist coverage with no API key. Add `--jev-tuning`, then `--jev-held-out`, with the key to measure Jev itself.
- **Measuring size and memory:** after `npm run build:all`, `npm run measure:memory` prints each pack's answer count, JSON size and vector size. It then starts the server the way `npm run start:all` does, in three configurations (spelling only, Jev for Demo, Jev for Demo and every topic), and prints each one's resident memory. No guess is sent, so Jev is never called; without `TYPESAFE_API_KEY` it uses a placeholder. It reads memory with `ps`, so it runs on macOS and Linux.

The pack the server starts with is only the default. In the lobby the host chooses the topic (any built-in pack, each generated topic pack and Random, or a `--demo-pack`), the number of rounds, shuffled or in order, the answer time (15, 25 or 40 s), auto-advance and the reveal length (5–20 s, 10 s by default). Shuffled games draw a fresh selection each time, never repeating a prompt. A shuffled draw from generated packs also avoids two prompts of the same family (two "films by director" prompts) until every family has been used, and Random spreads its rounds evenly across topics (`server/draw.js`). With auto-advance on, each reveal counts down and the next prompt opens by itself, so the host can press Start on the big screen and play from a phone. **Pause** holds the game at a reveal without changing the answer clock, and **Next** skips the countdown. The rules are in [`docs/plans/room-settings.md`](docs/plans/room-settings.md).

For UI work you can keep `npm start` running and use `npm run dev` in a second terminal. Vite forwards the `/room` socket to port 3000.

### The host's 3D race

Once the game starts, the host screen shows a low-poly 3D mountain that the camera slowly orbits, with every climber on its slopes and a ranking panel beside it. Climbers can pass behind the peak, so the ranking always lists everyone with their altitude, and their answers at each reveal. At the results the camera rises to the summit, where the podium stands. It's drawn with [three.js](https://threejs.org) (`three`, pinned in `package.json`), which only the host downloads, after the lobby. Phones keep their 2D climbing scene. The design is phase 2 of the [mountain theme plan](docs/plans/mountain-theme.md#phase-2-3d-host-race-host-screen-only).

- **2D chart instead.** Add `&chart=2d` to the host address (`/room.html?host&chart=2d`) to get the 2D lane chart, for an old laptop or a projector that struggles. The host also falls back to it on its own if WebGL can't start or the scene fails.
- **Reduced motion.** If the host's system asks for reduced motion, the camera holds still and climbers move without animating.
- **Screenshots and frame rate.** `node scripts/host-race-shots.js --players 30` (after `npm run build`) seats scripted players, plays the three-round Starter pack, saves screenshots to `test-results/host-race/` and prints the host page's frame rate. Add `--reduced-motion`, `--chart 2d` or `--headed`.

The code is in `src/host-scene.js` (the scene), `src/mountain-layout.js` (positions, scale and ranks, unit-tested) and `src/altitude.js` (the altitude bands both screens share).

## Deploy

The public server is live at <https://krazillion.onrender.com>. Hosts open <https://krazillion.onrender.com/room.html?host>, and players join from the surface menu on any network. The [Render blueprint](render.yaml) builds the site and every pack's answer vectors with `npm ci && npm run build:all`, and starts with `npm run start:all`: the five-round **Demo** pack (the default, with Jev suggestions), every generated topic pack and **Random**, which draws only from the topics. The built-in Starter and Classroom packs stay in the list. The server must stay one instance because rooms live in memory, and every deploy or restart ends the rooms that are open.

**Deploys are manual.** Merging to `main` doesn't change the live site. To deploy the latest `main`, wait until no games are running, then open the `krazillion` service in the Render dashboard and choose **Manual Deploy → Deploy latest commit**. Afterwards, open the live site once to check that the new version loaded. **Clear build cache & deploy** in the same menu helps if a build misbehaves, and **Restart service** restarts without rebuilding. Render can also give a secret deploy hook URL (Settings → Deploy Hook) that deploys on a POST request. Keep it out of the repository.

First-time setup:

1. Install the Render GitHub app on the `krazillion-org` organization with access to this repository only: <https://github.com/apps/render/installations/new>. If GitHub offers **Request** instead of **Install**, an organization owner approves the request under the organization's settings.
2. Whoever hosts signs in to Render with GitHub and makes a **Blueprint** from this repository's `main` branch. Render reads `render.yaml` and creates the `krazillion` web service.
3. Open `https://<service>.onrender.com/room.html?host` and check that a phone on mobile data can join with the code.

The free plan sleeps after 15 minutes without traffic and takes about a minute to wake, and Render may restart it at any time. While anyone has the site open, their page sends a small ping every 25 seconds, so a quiet lobby doesn't let it sleep. Pings don't count as room activity, so an abandoned room still expires. Open the site well before a demo, or switch `plan` to a paid one such as `0.5c-512mb` for that week. Set the service’s secret environment variable `TYPESAFE_API_KEY` before the manual deploy. A successful Demo startup logs `Jev suggestions ready` after loading the local model. If the key or vectors are missing, Demo still serves local spelling suggestions.

## Tests

- `npm test` runs the Node tests in `test/`: answer grading, the room rules, the room protocol against a real server, and the prompt-bank generator, including a check that every pack in `content/packs/` is valid.
- Browser tests in `e2e/` use Playwright against the built site and a server the test starts on port 4173. One-time setup after `npm ci` is `npx playwright install chromium`, which downloads Playwright's Chromium. Then run:

  ```sh
  npm run test:multiplayer
  ```

  This builds the site and runs the browser tests. The lobby check takes about 5 s. `e2e/host-race.spec.js` checks the host's 3D race: the WebGL canvas and ranking, `?chart=2d`, both fallbacks, and that phones never download `three`. The one-laptop proof, `e2e/multiplayer.spec.js`, plays the three-round Ada/Bo fixture at normal timings in about 40 s. It uses one 1280 × 800 host and two separate 390 × 844 phones, and expects final altitudes of 1,300 m and 900 m. Open the evidence with:

  ```sh
  npx playwright show-report
  ```

  The report has labelled screenshots of the live host chart, both phones at that moment, the buzzer reveal and the final standings, plus a table of expected and observed totals for each round. To use an installed Google Chrome instead of downloading Chromium, set `PLAYWRIGHT_CHANNEL=chrome`. Reports and traces go to the ignored `playwright-report/` and `test-results/` folders.
- `npm run test:classroom` rehearses the class demo at normal timings in under a minute. It starts the real server with the classroom pack, connects one host and 30 scripted players over WebSockets, and plays all seven prompts. One round closes at the buzzer, one player disconnects across that deadline, and the host reloads during a reveal. The script prints each player's expected and observed rank and depth, and exits with a failure on any mismatch. It plays the pack in order with the host advancing each reveal. `npm run test:classroom -- --auto-advance` plays the same game with 5-second reveals that move on by themselves.

### Generated prompt bank

`npm run bank:generate -- all` generates every prompt family from Wikidata and
English Wikipedia, following the
[generated prompt bank plan](docs/plans/generated-prompt-bank.md). Name one or
more families instead of `all` to regenerate only those:

| Family | Topic pack | Prompt |
| --- | --- | --- |
| `films-by-director` | `movies` | Name a feature film directed by … |
| `albums-by-artist` | `music` | Name a studio album by … |
| `novels-by-author` | `books` | Name a novel by … |
| `countries-bordering` | `geography` | Name a country that shares a land border with … |
| `games-in-series` | `games` | Name a game in the … series |

Each run writes three committed files per topic:

- `content/packs/<topic>.json`: a demo pack in the format below, with `topic`,
  `family` and `popularity` (Wikipedia language editions) added. Tiers come
  from popularity rank within each prompt.
- `content/reports/<topic>.json`: every rejected candidate and why.
- `content/labels/<topic>.json`: labelled test guesses for
  `npm run eval:suggestions`.

A family is a short file in `pipeline/families/` that calls `defineFamily`
(see `pipeline/families/define.js`): the Wikidata property linking an answer
to the prompt's subject, the kinds of item that count, the wording, and
optional clean-ups. List a new family in `pipeline/families/index.js`.

Every response is cached in the ignored `pipeline/.cache/`, so a rerun makes
no requests and writes identical files. Add `--offline` to fail instead of
fetching, and delete the cache to pick up newer data. Queries go to the
QLever Wikidata endpoint; set `KRAZILLION_SPARQL_ENDPOINT` to use another.
The fixed rules (topics, tier split, which redirects count as aliases) are
in `pipeline/rules.js`. Play the generated packs with `npm run start:bank`
(see [Play a multiplayer room](#play-a-multiplayer-room)).

### Large multiplayer packs

Run `npm run build` and then `npm start -- --demo-pack path/to/pack.json`.
The file contains `id`, a positive integer `version` and a `prompts` array.
Each prompt has an `id`, `text`, `source` and `answers`. Answers have an
`id`, `name`, `aliases` array, `tier` and optional `description`.
Use stable lowercase IDs and one of `plankton`, `schooler`, `rare`
or `deep-cut`, which players see as Base camp, Ridge, Summit and First ascent. Ambiguous normalized names and aliases fail startup.

The multiplayer server privately suggests a unique one-edit spelling correction
after Climb. The player confirms it with **Use [answer]**. The buzzer grades
the saved draft against the exact answer bank.

Prepare and evaluate a shortlist for a demo pack with:

```sh
npm run prepare:suggestions -- path/to/pack.json
npm run eval:suggestions -- path/to/pack.json path/to/labels.json
```

Preparation downloads the pinned MiniLM model on first use and writes
`pack.json.suggestions.bin` beside the pack. Set `KRAZILLION_MODEL_CACHE` to
choose the model cache directory. Unchanged answer text reuses prepared vectors.
Evaluation takes a JSON array of records with `prompt` (prompt ID), `guess`,
`answer` (answer ID or `null`) and `split` (`tuning` or `held-out`).

Demo packs use Jev by default when the server has prepared vectors and a key.
For local evaluation, supply encrypted credentials through
`with-secrets ~/dotfiles/secrets/jev.env -- COMMAND` with a `TYPESAFE_API_KEY`
entry. Run the evaluation with `--jev-tuning` first, then with
`--jev-held-out` and the chosen `KRAZILLION_JEV_THRESHOLD` (default 0.90).
Set `JEV_INPUT_USD_PER_MILLION` and `JEV_OUTPUT_USD_PER_MILLION` to your
model's token rates to estimate cost from reported usage. The evaluation
sends the labeled guesses and their shortlisted answers to TypeSafe.

For a spelling-only rehearsal, run `npm run start:demo -- --no-jev`. The built-in fixture
and classroom packs use local spelling only.
