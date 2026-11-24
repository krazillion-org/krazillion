# Initial proposal draft — Krazillion

**Team:** [Name, UT EID] and [Name, UT EID]  
**Contact:** [email]  
**Submission note:** Fill in the team details, then export this Markdown proposal as a PDF. One partner submits.

## What will we make?

[Krillion's Daily Dive](https://krillion.io/) is a solo browser game with seven daily, open-answer prompts. For each prompt, the player has 25 seconds to name something that fits. Accepted answers earn preset rarity points; more points sink the player deeper into an animated ocean. Our project adds live, repeatable multiplayer play to that loop. Friends join a room, answer the same prompts on a shared clock, then see one another's answers, scores, and standings after each round. We will recreate the core game and closely emulate its underwater interface and reveal sequence with our own implementation and a small, curated prompt set. We care about making the surprise of a rare valid answer a shared, competitive moment.

As a stretch goal, a player could submit a prompt and trigger a dedicated agent skill to gather a source-backed answer set, identify aliases, propose rarity tiers, and flag uncertain cases for review. Generated sets would be checked before use; the core game will work without this feature.

## What will we show?

We plan to host a live game from a laptop during the class demo. About 30 classmates will join from their own devices while the host view appears on the big screen. They will play the same timed prompts, see round reveals and a live leaderboard, and compete for the deepest dive. We will then use a short slide deck to explain the build process, architecture, decisions, and evidence. Before the demo, we will load-test roughly 30 clients and rehearse on the presentation network. We will also keep a two-client fixture ready in case the room network fails. That fixture includes accepted answers, aliases, invalid or late answers, and expected scores, so it can expose scoring errors or clients that disagree about the game state.

## How will we direct agents?

We will own the game rules, prompt and answer curation, room behavior, UI fidelity targets, and acceptance criteria. We expect to give agents bounded implementation tasks such as room state, answer validation, and interface screens. We will review their diffs and check the result with two-client playthroughs and fixture-based tests, including timeout and reconnect cases. We will keep a record of what each partner and agent contributed and of decisions we accepted or changed after checking the work.

## Where will we start?

We will first recreate the solo Daily Dive loop: prompt preview, timed answer, validation, rarity score, animated reveal, and final results. Then we will add shared rooms, a server-owned clock and scoring state, and a host view that can support a class-sized game. We will study the public game and may use [Reverse Engineer Anything](https://github.com/morluto/rea) to help inspect its web behavior if that adds useful evidence. We will build our own application with established web and real-time libraries, document their versions, and keep our own source-backed answer data. The main risks are fair answer validation and keeping about 30 clients synchronized; we will test both against fixtures and a multi-client rehearsal. If necessary, we will reduce the prompt set or visual polish while preserving a complete two-player room, reveal, and results flow. We will record changes in scope and why we made them.
