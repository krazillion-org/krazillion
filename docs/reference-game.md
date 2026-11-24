# Reference game: Krillion Daily Dive

Research date: 2026-10-22. Reference: [krillion.io](https://krillion.io/), its [FAQ](https://krillion.io/faq), its read-only [today endpoint](https://krillion.io/api/today), and the site's publicly served client code inspected on this date. This describes the solo Daily Dive, which is the reference for our project. Puffer Party and other modes are outside this reference.

## Core play loop

1. One set of seven open-answer prompts is published daily. Everyone playing that day receives the same prompts in the same order, and the Daily Dive allows one completed run per day.
2. Each prompt appears for a three-second preview, followed by 25 seconds to type one answer. The question may have specific constraints; there are no multiple-choice options.
3. The player submits an answer. The game recognizes accepted answers and aliases, sometimes offering an autocorrect preview. A rejected answer can be retried while time remains. A blank or timed-out round scores zero.
4. A recognized answer receives a curated rarity tier and fixed points. The round reveal shows the answer, tier, points, and how much deeper the dive went. The player advances to the next prompt.
5. After seven rounds, the results view shows total score/depth and a per-round recap; players can inspect accepted answers and share results.

The [FAQ](https://krillion.io/faq) says accepted answer sets come from merged and cleaned reference sources. Rarity is determined using familiarity data for some questions and LLM assistance plus a manual pass for others. The top "One in a Krillion" pick also reflects fun factor, not rarity alone. An answer missing from the curated set can be unfairly rejected. These are important limits to acknowledge when we design our own validator.

## Scoring

| Result | Points | Added depth |
| --- | ---: | ---: |
| Miss, blank, or timeout | 0 | 0 m |
| Plankton | 10 | 100 m |
| Too Clever | 15 | 150 m |
| Schooler | 30 | 300 m |
| Rare | 60 | 600 m |
| Deep Cut | 85 | 850 m |
| One in a Krillion | 100 | 1,000 m |

Each point adds 10 metres; the maximum seven-round score is 700 points or 7,000 metres. The tiers above come from the site's served client data and are consistent with its [how-to text](https://krillion.io/) and [FAQ](https://krillion.io/faq). These are preset tiers for accepted answers, not scores computed from the current room's votes.

## Interface and feel to study

The Daily Dive presents a descending ocean scene with a depth and score HUD, seven-round progress indicators, large prompt cards, a timer/fuse, bright rarity colors and icons, a krill mascot, and animated plunges after each answer. The intro, prompt preview, answer entry, reveal, and results are distinct states. The results view groups rounds and lets the player inspect answers. The served client code confirms these elements, but a live visual inspection was unavailable during this research; verify spacing, motion, mobile layout, and accessibility during implementation.

We aim to preserve the recognizable interaction rhythm and underwater visual language while creating our own implementation and question/answer data. Exact asset and branding reuse remains a separate decision.

## Observed example and limits

The [2026-10-22 daily endpoint](https://krillion.io/api/today) returned seven prompts spanning anime characters, US occupations, game titles, words ending in `-graphy`, five-letter countries, environmental problems, and South Asian dishes. This illustrates how broad categories can include precise restrictions. It did not expose accepted answers or scores.

This is a dated observation of a changing website, not an official specification. Before finalizing the replica behavior, play through a current Daily Dive and capture screenshots or notes for the states above. Do not depend on Krillion's live API or scrape its question bank for our game.
