# Solo game implementation handoff

**Status: Done.** The three-round solo dive shipped on 2026-11-24. Results are in [solo evidence](../evidence/solo.md).

Ship a locally playable browser game. A player starts a dive, answers a sequence of timed prompts, sees how far each answer takes them, reviews their run, and can immediately play again. Ship exactly three rounds using the fixed pack below. A complete run through the actual UI is the milestone.

## Content to ship

Krillion’s FAQ describes curated answer sets, author-assigned rarity, and cases where matching an alias produces a surprising result. Its archive is public-facing, but the archive page I could verify did not supply a reusable official dataset. A player’s November 23 report gives a concrete example of getting credit for a film answer and also describes missing vampire answers. A historical pick proves that one input worked on one date. It cannot tell our validator which other inputs to accept. Use these observations to motivate explicit aliases and a retry. Bundle the following independent fixture so a fresh checkout needs no content service. [Official FAQ](https://krillion.io/faq) · [Official archive](https://krillion.io/archive) · [November 23 player reports](https://www.reddit.com/r/Krillion/comments/1y39o2r/daily_dive_november_23_2026/)

Use this fixed order and these exact point values. Each row contains its complete canonical set. The four tiers are Plankton (10), Schooler (30), Rare (60) and Deep Cut (85). The sources establish membership. The tier assignments are curated for this project.

| Round and display prompt | Plankton | Schooler | Rare | Deep Cut | Additional accepted forms |
| --- | --- | --- | --- | --- | --- |
| 1. Name a planet in our solar system | Earth, Mars, Jupiter | Mercury, Venus, Saturn | Uranus | Neptune | None needed. [NASA](https://science.nasa.gov/solar-system/planets/) |
| 2. Name one of Earth’s five oceans | Atlantic, Pacific | Indian, Arctic | Southern | | Every name with “ Ocean” appended. “Antarctic” and “Antarctic Ocean” both map to Southern. [NOAA](https://oceanservice.noaa.gov/facts/howmanyoceans.html) |
| 3. Name one of the five Great Lakes | Superior, Michigan | Erie, Ontario | Huron | | Every name with “Lake ” prepended. [NOAA Great Lakes laboratory](https://apps.glerl.noaa.gov/coastwatch/webdata/statistic/physical.html) |

Keep the source URL and canonical name, aliases and tier in each prompt’s local data. Store points once per tier. Normalize both input and lookup keys using Unicode NFKC, trim, collapse whitespace, and lowercase. Match whole keys within the current prompt. A data test must catch two canonical entries claiming the same normalized key. Preserve the player’s input for feedback, render it as text, and display the canonical spelling on success.

## Player experience and timing

| Phase | Player sees and does | Transition |
| --- | --- | --- |
| Ready | Short instructions explain that less obvious accepted answers earn more depth. Start button. | Start resets the run to round one. |
| Preview | Prompt and round number for 3 seconds. | At the preview deadline, answer entry opens. |
| Answer | Labeled text field, submit button, visible remaining seconds and current depth. Enter submits. A blank or unknown answer prompts a retry and keeps focus. | First valid submission before the 25-second answer deadline locks the round immediately. At or after the deadline, the round times out for zero. |
| Reveal | Show accepted name or timeout, tier when applicable, points, depth gained, and cumulative depth. One point equals 10 metres. | Player selects Next round or, after the last round, View results. |
| Results | Show total points and depth plus each round’s prompt, outcome and points. | Play again restarts the same pack with fresh state. Reload returns to Ready. |

Compute both deadlines from the time the preview started. Pass a monotonic timestamp into the rules on every action. Reconcile elapsed deadlines before accepting input, including on tab return. At precisely the deadline, timeout wins. Commit each round result once. Derive totals from completed results and the displayed seconds from the deadline, rounded up. Draw the answer dial and bar each animation frame using the same deadline. Cancel the scheduled tick and stop drawing progress as the game leaves the timed phases.

Build a single responsive page with a persistent depth readout and an original underwater color treatment. On each scoring reveal, animate the depth marker briefly to its new depth. Show the new depth immediately when reduced motion is enabled. Keep the Next button usable during the animation. Give keyboard users visible focus and move focus once when phases change. Announce acceptance, validation feedback and timeout through text. Keep countdown ticks out of the live announcement region. Make the input usable with a phone keyboard open.

## Build order for the implementing agent

1. **Scaffold and prove the entry point.** Use Node 24, npm, Vite as a local dev dependency, plain JavaScript ES modules, semantic HTML and CSS. Commit the lockfile. Expose `npm run dev`, `npm test` (Node’s test runner) and `npm run build`. The solo game fits in one page and its rules can later run on Node without introducing a room server today.
2. **Create data and rules together.** Put the table above in `src/prompts.js` and transitions/scoring in `src/game.js`. Keep the latter independent of the DOM, timers and storage. Accept the pack and current time as inputs. Derive the final round from pack length. Build the complete rules-only transcript below with controlled timestamps before styling anything.
3. **Wire the player flow.** Use `index.html`, `src/main.js` and `src/style.css`. Bind a form submit handler and explicit start/advance/replay actions. Update the countdown text in place so typing, selection and focus survive ticks. Add the reveal animation only after the whole run works.
4. **Exercise the normal entry point.** Run `npm ci`, `npm test` and `npm run build`. Exercise the transcript in a browser, including replay, at phone and desktop widths. The agent can automate the browser check through a local test runner when available. Record what actually ran in the status page, including any check that still needs a partner.
5. **Hand off a runnable checkout.** Put exact prerequisites and commands in the README. Record the commit or branch, actual transcript result, known limitation and next action in the handoff. The natural next task is two clients sharing one authoritative round. Rooms, accounts, daily scheduling, persistent scores, external answer services and deployment belong to later work.

## Acceptance transcript

| Action through the normal UI | Expected observation |
| --- | --- |
| Start. During round 1, try Pluto, then submit Mars while time remains. | Pluto produces inline retry feedback. Mars closes the round with 10 points and 100 m. Repeated Enter cannot score it twice. |
| On round 2, enter “  anTaRcTic   OCEAN  ”. | Reveal names Southern, awards 60 points and shows 700 m cumulative depth. |
| On round 3, type Huron but let time expire before submitting. | Reveal shows timeout and zero gain. Results list three outcomes worth 10, 60 and 0. Total is 70 points and 700 m. |
| Select Play again. | Round one starts at zero depth. Earlier answers and timers cannot affect the new run. |

In rules tests, also submit one millisecond before and exactly at the deadline, jump from preview past both deadlines in one tick, reject an answer valid only for a different prompt, and run a one-prompt pack through results. In the browser check, tab through a complete round and confirm that returning from a background tab after expiry gives the same timeout as the rules test. Keep wall-clock waits out of the unit suite.
