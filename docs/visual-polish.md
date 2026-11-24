# Solo playthrough and visual checks

Use the phone recording to review the order of play, input behavior, and scoring feedback. Krazillion presents its three-round solo game as a field log beside a depth chart. The solo plan owns rules and acceptance criteria. Seeking creator permission is outside project scope. [Solo acceptance transcript](solo-loop.md#acceptance-transcript) · [Project decisions](project-brief.md#decision-log)

## What a fresh agent needs

Read this file and the solo acceptance transcript. The local source is `resources/krillion-playthrough.mp4`, a 3:18 portrait recording at 1206 × 2622 and 60 fps. The recording is currently untracked. The index below lets another checkout use the observations even if the media is available only on Jason’s machine.

| Seek to | Visible evidence | Use it for |
| --- | --- | --- |
| 0:00 and 0:06 | Start action at the surface, then a descent with a countdown | Ready and opening sequence |
| 0:18 | Answer field, timer and submit control just above the open phone keyboard. Part of the prompt is clipped. | Check that the question and controls remain reachable when available height shrinks. |
| 0:24–0:29 | Keyboard closes, submitted answer stays visible during descent, depth changes, then tier, points and advance action appear | Order and pacing of a successful reveal. This window includes several events and is only an approximate timing reference. |
| 0:30 | Settled scoring reveal with depth, score, progress and next action visible | Verify that players can read the gain and continue. |
| 1:06 and 1:18 | Entered answer followed later by a zero-point reveal | Zero-gain presentation. The cause of the zero is unconfirmed. |
| 2:46 and 3:14 | Final score overview and a later scrolled answer recap | Results hierarchy and scrolling |

## Verification workflow

1. **Capture only the relevant moment.** Seek directly with FFmpeg and scale to approximately phone width. For motion, sample the five-second reveal window at 4 fps in a contact sheet. Increase the sampling rate around an event boundary if needed. Keep temporary images on disk. [FFmpeg seeking and filters](https://ffmpeg.org/ffmpeg.html)

   From the repository root, these commands reproduce one still and one motion sample:

   ```sh
   ffmpeg -v error -ss 18 -i resources/krillion-playthrough.mp4 -frames:v 1 -vf scale=390:-2 /tmp/krazillion-answer.png
   ffmpeg -v error -ss 24 -i resources/krillion-playthrough.mp4 -vf 'fps=4,scale=160:-2,tile=5x4' -frames:v 1 /tmp/krazillion-descent.png
   ```

2. **Drive the same phases locally.** Install the Playwright clock before loading the page at 390 × 844 and follow the fixed solo transcript. Capture Ready, preview, answer, retry, accepted reveal, urgent timer, timeout and results. Check the prompt, timer and controls for clipping, readable hierarchy and visible focus. On accepted submission, check that the input yields focus, the result appears and the chart animates to the scored depth. The local chart uses a 650 ms transition. To inspect the midpoint, pause the CSS transition and set its `currentTime` to 325 ms. [Playwright Clock](https://playwright.dev/docs/clock) · [Animation.currentTime](https://developer.mozilla.org/en-US/docs/Web/API/Animation/currentTime)
3. **Repeat at other sizes.** Exercise the transcript at 1280 × 800 and at a short 320 × 310 touch viewport. Check focus, input selection across timer ticks and reduced motion. Verify that Next responds during movement, timeout adds zero and replay resets depth. The transcript finishes at 70 points and 700 m. Check keyboard opening and dismissal on a real phone when available.
4. **Save local screenshots for comparison.** Capture settled states at a fixed viewport and pixel ratio. For pixel comparisons between Krazillion builds, use the same browser version, OS and fonts. Store screenshots as local test artifacts and record the outcome and any limitations in the handoff. [Playwright visual comparisons](https://playwright.dev/docs/test-snapshots)

## Context budget and handoff

For each iteration give the agent the phase, the local screenshot or short motion strip, and one sentence describing the issue. Add a recording timestamp if it helps explain an interaction. Record the issue, change and check result in the handoff so a fresh agent can resume with that phase. [Current handoff](status.md)
