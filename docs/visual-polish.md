# From the phone recording to Krazillion’s solo UI

Use the recording as the visual target for the three-round solo loop. Start with one phone round, compare it at the same moments, then apply the verified layout to the remaining states. The existing solo plan owns rules and acceptance criteria. Seeking creator permission is outside project scope. [Solo acceptance transcript](solo-loop.md#acceptance-transcript) · [Project decisions](project-brief.md#decision-log)

## What a fresh agent needs

Read this file and the solo acceptance transcript. The local source is `resources/krillion-playthrough.mp4`, a 3:18 portrait recording at 1206 × 2622 and 60 fps. The recording is currently untracked. The index below lets another checkout use the observations even if the media is available only on Jason’s machine.

| Seek to | Visible evidence | Use it for |
| --- | --- | --- |
| 0:00 and 0:06 | Start action at the surface, then a descent with a countdown | Ready and opening sequence |
| 0:18 | Answer field, timer and submit control just above the open phone keyboard. Part of the prompt is clipped. | Control placement and available height. Keep the full question reachable in Krazillion. |
| 0:24–0:29 | Keyboard closes, submitted answer stays visible during descent, depth changes, then tier, points and advance action appear | Order and pacing of a successful reveal. This window includes several events and is only an approximate timing reference. |
| 0:30 | Settled scoring reveal with depth, score, progress and next action visible | Reveal layout |
| 1:06 and 1:18 | Entered answer followed later by a zero-point reveal | Zero-gain presentation. The cause of the zero is unconfirmed. |
| 2:46 and 3:14 | Final score overview and a later scrolled answer recap | Results hierarchy and scrolling |

## Work sequence for the implementing agent

1. **Capture only the state being built.** Start with 0:18 and 0:30. Seek directly with FFmpeg and scale to approximately phone width. For motion, sample the five-second reveal window at 4 fps in a contact sheet. Increase the sampling rate only around a boundary that affects a decision. Keep temporary images on disk. [FFmpeg seeking and filters](https://ffmpeg.org/ffmpeg.html)

   From the repository root, these commands reproduce one still and one motion sample:

   ```sh
   ffmpeg -v error -ss 18 -i resources/krillion-playthrough.mp4 -frames:v 1 -vf scale=390:-2 /tmp/krazillion-answer.png
   ffmpeg -v error -ss 24 -i resources/krillion-playthrough.mp4 -vf 'fps=4,scale=160:-2,tile=5x4' -frames:v 1 /tmp/krazillion-descent.png
   ```

2. **Build one phone round end to end.** Work in `index.html`, `src/style.css` and the rendering portions of `src/main.js`. Start with the depth, score and progress display, prompt, input and timer. Then implement the transition into the reveal. For each comparison, crop to the game area, accounting for Safari controls, the ad and the keyboard. Note the main elements’ positions as fractions of the visible game width and height. This avoids treating recorded device pixels as CSS pixels. Check the phone layout before investing in the other screens.
3. **Compare the same moments.** Drive the local round through Playwright at 390 × 844. Install the test clock before loading the app and use the fixed solo transcript. Place local and reference frames side by side at the same displayed width. Check alignment of the main controls, relative type sizes, which element draws attention first, and whether the primary action is reachable. For the reveal compare submission, first depth movement and settled result in order. Use video timestamps for observed pacing and the solo rules for game deadlines. If CSS animation needs an exact midpoint, pause and seek it via the browser animation API. [Playwright Clock](https://playwright.dev/docs/clock) · [Animation.currentTime](https://developer.mozilla.org/en-US/docs/Web/API/Animation/currentTime)
4. **Extend and verify.** Apply the layout to Ready, preview, retry, zero gain, results and replay. Exercise the transcript at 1280 × 800 and a short 320 × 310 viewport. Desktop layout is an adaptation of the phone evidence. Test focus, input selection across timer ticks, and reduced motion. Assert that Next responds during movement, timeout adds zero and replay resets depth. The transcript must still finish at 70 points and 700 m. A real phone is the final check for keyboard opening and dismissal.
5. **Save regression evidence.** Once the first side-by-side review passes, keep Playwright screenshot baselines of the settled Krazillion states. Pin the browser and use the same OS, fonts, viewport and pixel ratio on subsequent runs. Compare reference and implementation visually for fidelity. Use automated pixel diffs between local builds to catch regressions. A whole-frame diff against compressed phone footage would count the Safari chrome, keyboard, differing prompt text and animation noise as defects. [Playwright visual comparisons](https://playwright.dev/docs/test-snapshots)

## Context budget and handoff

For each iteration give the agent the timestamp, the corresponding local screenshot, and one sentence describing the discrepancy. Use one reference/local pair for layout or one short strip for motion. Read additional frames only when they answer a specific question. Store durable findings in the status page as phase, timestamp, observed mismatch, change, and check result. A fresh agent should be able to resume from that entry without replaying seven rounds. [Current handoff](status.md)
