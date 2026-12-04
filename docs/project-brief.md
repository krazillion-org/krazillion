# Project brief: live multiplayer Daily Dive

## Proposed experience

Build a browser game in which friends join the same room and play a Krillion-style dive together in real time. Everyone sees the same prompt and answer clock. Each scored submission updates the player's depth on their phone and on the shared host display immediately. The host controls the pace between rounds. The target demonstration is a five-round class game with roughly 30 players and a projected host view.

The target user is a small group of friends who want to play more than one shared round without waiting for the next day's prompt. The core value is immediate competition and conversation around surprising valid answers.

The existing [Daily Dive](reference/reference-game.md) is the solo baseline and the visual reference for new multiplayer screens. Krillion's separate Puffer Party mode is outside project scope.

## Multiplayer design priority

Use the walkthrough below as the product reference for multiplayer. Review the complete flow with Jason before moving into implementation.

Multiplayer can depart substantially from solo Daily Dive where the host and player flows require it. Use Krillion's underwater palette, pixel typography, and panel treatments as cues for new components. Use original layouts and interactions when they make the experience clearer. Further visual matching, animation polish, and native iPhone keyboard verification are lower priority.

### Host and player walkthrough

| Moment | Host | Players |
| --- | --- | --- |
| Lobby | Creates the room, displays the roster, chooses the [game settings](plans/room-settings.md) (pack, rounds, shuffled or pack order, answer time, auto-advance and reveal length), and chooses when to start. Can close the room from the lobby to return to the surface, which sends any waiting players back. With auto-advance on, the host device needs no clicks after Start. | Join on their devices and choose a name and a creature. They see a one-line summary of the settings. Each creature belongs to one player per room, so taken creatures are greyed out. Players can leave the lobby before the start, which frees their creature. The person hosting can join from a separate phone. |
| Preview and entry | Displays a short read-only prompt preview, then the shared answer clock. | See the same preview, then type during the shared countdown. |
| Submission | Moves the player's creature to its updated depth immediately. Answer text stays hidden on the chart while anyone can still answer. | An unaccepted guess gets private feedback and unlimited retries while time remains. The first accepted answer locks and immediately shows the player's own updated depth. Predetermined rarity gives identical answers identical gains. |
| Round close | Reveals answers beside the creatures when the timer expires or everyone locks in, whichever comes first. With auto-advance on (the default), a reveal counts down and the next prompt opens on its own. **Pause** holds the game at the reveal and **Next** skips the countdown. With auto-advance off, the reveal holds until the host presses Next. | At the buzzer, the current draft of every unlocked player is submitted automatically. An accepted draft scores normally. An invalid or empty draft earns zero. Phones show each player's own depth and the reveal countdown, or that the host paused. |
| Game ends | Shows a top-three podium with full standings available. Equal depths share a place and the next rank skips the occupied positions. Everyone tied for third appears on the podium. | Each phone shows its player's final rank and depth. |

For example, if two players submit the same accepted answer, both immediately earn the same depth gain. A third player can keep guessing until they lock in or the clock expires. Only then does the host chart label the creatures with their answers.

## Initial scope

| In the first complete demo | Deferred unless time permits |
| --- | --- |
| Create a room, join by link/code, and start a game with two or more browser clients; target about 30 for the class demo | Public matchmaking, accounts, persistent profiles |
| Synchronized prompt preview, answer timer, submission, reveal, and final results | Daily rotation, streaks, archive, paid modes |
| Source-backed demo prompts targeting thousands of accepted answers, with aliases and fixed tiers | User-submitted prompt generation and live rarity recalculation |
| Server-authoritative clock, answer acceptance, scoring, and room state | Large public rooms or production-scale hosting |
| Responsive underwater UI with a clear prompt, deadline, reveal and score recap | Additional scenes and animations |

After the public deploy (2026-12-01), two deferred items moved into scope: a new theme with an animated 3D host scene, and, as a proposed direction, user-submitted prompts with rarity from play. See the [decision log](#decision-log) and the [feature overview](plans/feature-overview.md). Solo play has since been removed: the app only runs hosted games, and players' phones show the climbing scene that solo had.

Build in stages: recreate the solo prompt → answer → score → reveal loop, then add synchronized rooms and the host view. The smallest fallback is a two-player room with three curated prompts and the same complete join → play → reveal → results flow. Preserve a coherent end-to-end demo if the content set or polish takes longer than expected.

An optional stretch goal is a dedicated agent skill that takes a user-submitted prompt, gathers an answer set from cited sources, normalizes aliases, proposes rarity tiers, and flags uncertain cases for human review before publication. The game must not depend on this workflow for its core demo.

## Main risks and how to check them

1. **Answer fairness.** A plausible valid answer may be absent or mapped to the wrong tier. Use prompts with defensible, finite answer sets and record sources, aliases, rejected examples, and tier rationale. Test with expected valid, invalid, misspelled, and ambiguous answers. Make the limitation visible in the final deck.
2. **Synchronized room state and class scale.** Clients can disagree about the timer, phase, or standings after lag or reconnect. Make the server authoritative; test two browsers through late submission, duplicate submission, timeout, and reconnect, then rehearse with roughly 30 concurrent clients.
3. **UI polish within schedule.** The ocean animation could consume time without proving the multiplayer loop. Build the complete flow first, then verify prompt legibility, controls and scoring feedback across viewport sizes.

## Demo and evidence plan

From a clean start, host a room from one laptop, project the host view, and invite roughly 30 classmates to join on their devices. Run the five selected prompts and show the round reveals and final standings. Rehearse on the presentation network and keep a two-client fixture as a backup if live connectivity fails. The fixture should include an alias and a timeout or invalid submission with known expected scores from the team's own answer data, so the check can catch a wrong result. Record the command, input, expected result, and observed result in the repo.

As work proceeds, preserve evidence for two decisions (choice, alternative, agent task/diff, check, response), one debugging story (symptom, cause, fix, check), partner and agent contributions, and a specific limitation. These are required for the final slide deck per the [course guide](../project-guidelines/948_final_project_guide-slides.pdf).

## Decision log

| Date | Status | Decision or question | Reason / evidence |
| --- | --- | --- | --- |
| 2026-10-22 | Confirmed | Use solo Daily Dive as the reference; exclude Puffer Party. | User direction. |
| 2026-10-22 | Working assumption | Use synchronized rounds with private answers, then a shared reveal. | Closely preserves the Daily Dive loop and adds visible live competition; awaiting user choice. |
| 2026-10-22 | Proposed | Use our own finite answer sets and fixed tiers. | Matches the reference scoring model and supports repeatable checks; avoids relying on a changing external service. |
| 2026-10-22 | Confirmed direction | Start with the solo game loop, then add multiplayer. Aim for a roughly 30-person class demo with a projected host view. | User feedback. |
| 2026-10-22 | Stretch goal | Explore user-submitted prompts through an agent-assisted, source-backed answer curation workflow. | User feedback; needs review of answer quality before release. |
| 2026-10-22 | Optional research tool | Evaluate Reverse Engineer Anything for inspecting public web behavior. | Its documented website and JavaScript analysis capabilities may help; use only if it adds evidence beyond manual inspection. |
| 2026-10-22 | Open | Exact room size, host controls, treatment of disconnects, and degree of visual/asset reuse. | Resolve during implementation planning; they need not all be fixed in the proposal. |
| 2026-11-24 | Solo implementation direction | Use a local browser game with a source-backed starter pack, exact aliases, retries until the deadline and immediate solo reveal. | The [solo handoff](plans/solo-loop.md) makes correctness checkable before room design. Multiplayer reveal and tie rules remain open. |
| 2026-11-24 | Confirmed solo scope | Ship three replayable rounds on a mobile-friendly underwater screen with a short animated depth reveal. | User confirmed both choices for the first playable build. The seven-round target applies to the later class demo. |
| 2026-11-24 | Superseded | Use the reference recording for interaction order, feedback, and timing. | This preceded the team’s permission to match the interface design. |
| 2026-11-24 | Superseded | Present Krazillion’s solo loop as a field log and depth chart. | The gameplay pass carried the recording-based interface from the surface menu through the recap. |
| 2026-11-24 | Confirmed menu scope | Use the opening Daily Dive frames as the design reference for the main menu. | Jason reported permission from the Krillion team to match the interface design. The menu serves the playable three-round dive and its instructions. |
| 2026-11-24 | Implemented | Extend the recording-based layout to prompts, answer entry, reveals, and results. | The [visual checks](plans/visual-polish.md) use comparable portrait frames. Results charts summarize the current three-round run using its own score and depth data. |
| 2026-11-25 | Confirmed direction | Agree on host and player flows before implementing multiplayer. Use Krillion's aesthetics as a reference with creative latitude for new components. | Jason prioritized multiplayer behavior over further visual matching, animation, and iPhone keyboard verification. |
| 2026-11-26 | Superseded for demo content | Classroom pack: keep the three fixture prompts and add continents, chess pieces, noble gases, and US states bordering Canada, in that order. | Milan and Claude drafted these in `src/packs.js`, and each source names the complete set. Judgement calls for the team to confirm: the tier assignments, and the aliases Oceania and Australia/Oceania → Australia, Horse → Knight, and Castle → Rook. Oganesson (Deep Cut) is listed as a noble gas only "in some cases" by its source. Ohio and Pennsylvania (Deep Cuts) border Canada only through Lake Erie. Plurals and postal codes are not accepted. |
| 2026-11-28 | Confirmed | Each creature can be picked by only one player per room. The list grows from 14 to 32 water creatures, which also caps a room at 32 players. The host can close the room from the lobby or results, and players can leave the lobby. | Milan asked for unique creatures and a way back to the surface from the host page. This replaces the earlier rule that two players could share a creature. With 14 creatures, uniqueness would have capped rooms below the 30-player class demo. Closing is refused mid-game so players are not stranded. Evidence is in [`evidence/multiplayer.md`](evidence/multiplayer.md). |
| 2026-11-28 | Confirmed direction | Design suggestions for demo banks with thousands of answers per prompt. Keep the existing packs as regression fixtures and exclude them from Jev. | The existing content is too small for the intended demo. Build local spelling first, then test semantic matching against shortlists from a representative large bank. See the [implementation plan](plans/close-answer-suggestions.md). |
| 2026-12-01 | Confirmed | Before public hosting, cap a server at 200 open rooms and close rooms automatically: after 30 minutes with nobody connected, or 2 hours with no commands. | Milan is hosting the app while Jason works on suggestions. Measured on `main`, an abandoned room holds about 1.5 KiB (host only) to 18 KiB (30 players), so ordinary use is harmless, but unlimited `create` requests could exhaust memory and crash every live game. The cap protects memory; expiry stops abandoned rooms filling the cap. This does not decide the open [host-leaves-mid-game](status.md) question: players in a room whose host has gone still wait until it expires. Evidence is in [`evidence/multiplayer.md`](evidence/multiplayer.md). |
| 2026-12-01 | Confirmed direction | Replace the Krillion-style ocean dive with a mountain expedition theme, and make the host chart a 3D mountain that a camera slowly orbits while players climb. Change only what players see: tier ids, the `depth` field and scoring stay the same. | Milan wants the game to have its own identity and a more dynamic host screen. A mountain gives an orbiting camera real depth and occlusion, unlike a space launch, which was the alternative considered. A 2D ranking panel keeps players who are hidden behind the peak readable, and the 2D chart stays as a fallback. See the [plan](plans/mountain-theme.md). |
| 2026-12-01 | Proposed | User-submitted prompts: submitters give a prompt and a source, the answer key is drafted automatically, an admin reviews prompts rather than answers, tiers come from how often players give each answer, and players never get their own prompts. | One admin can't check hundreds of submitted answers, and submitters shouldn't know the key to their own prompts. Storage needs a persistent disk or a hosted database, because Render's free disk is wiped on restart. See the [feature overview](plans/feature-overview.md#user-submitted-prompts). |
| 2026-12-01 | Confirmed direction | Hosts choose the pack, number of rounds, prompt order (shuffled by default), answer time (15, 25 or 40 s), auto-advance and reveal length (10 s by default) in the lobby. With auto-advance on, a reveal advances on its own when its countdown ends, instead of waiting for the host. The host keeps Pause, which holds the game at a reveal, and Next. | Every room played the server's startup pack in a fixed order, and manual advancing meant whoever ran the game couldn't play. With auto-advance, the host page becomes the big screen and the host plays on a phone, which replaces a separate spectator role. Pause never changes the answer clock. See the [plan](plans/room-settings.md). |
| 2026-12-01 | On hold | User-submitted prompts. | Milan felt that players submitting prompts works against the randomness of the questions. The design is kept in the [feature overview](plans/feature-overview.md#user-submitted-prompts) to revisit later. |
| 2026-12-01 | Confirmed scope change | Remove solo play. Krazillion only runs hosted games: the menu offers Host room and Join room, and each player's phone shows the climbing scene that solo had, driven by that player's altitude, with the solo reveal (tier emblem, tier name, points and metres climbed). The host screen keeps its chart. | Milan: the purpose of the application is to run hosted games. Solo was the starting point for building the rules and look, and the server still uses its shared grading code. Moving the scene onto phones keeps the animation for every player instead of polishing a mode nobody will use. Done with phase 1 of the [mountain theme](plans/mountain-theme.md), on the same branch, because phase 1 was not yet committed. |
| 2026-12-02 | Confirmed demo lineup | Use programming languages, UT campus buildings, tech companies, Turing Award recipients and Git commands. The campus bank was drafted for UT Austin. | Jason selected five rounds for the professor and classmates and prefers to review each answer bank in its playable JSON format. [Curation evidence](evidence/demo-sets.md) |
| 2026-12-04 | Confirmed | One server offers Jason's curated **Demo** pack (the default, with Jev), every generated topic pack, and **Random**, which draws only from the generated topics. Jev suggestions cover any prompt whose pack has prepared answer vectors; built-in packs stay spelling-only. Topics get Jev only with `--jev-topics`, after measurement. Grading is unchanged. | `main` (Demo with Jev) and `bank-generator` (generated topics and Random) had diverged. Keeping both lets the class demo use the curated rounds while casual games use the bank. Leaving Demo out of Random keeps its five rounds fresh for the demo. See the [plan](plans/bank-and-jev.md). |

Update this table when a proposal becomes a decision or when scope changes; record why.
