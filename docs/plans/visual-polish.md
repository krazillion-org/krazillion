# Solo playthrough and visual checks

**Status: Done.** The menu, gameplay and results passes shipped on 2026-11-24. Results are in [solo evidence](../evidence/solo.md). Use this as a reference workflow for future screenshot comparisons.

Use the phone recording to compare the main menu, gameplay, and results. Krazillion opens on the surface menu and presents the three rounds over a full-screen underwater scene. The solo plan owns rules and acceptance criteria. [Solo acceptance transcript](solo-loop.md#acceptance-transcript) · [Project decisions](../project-brief.md#decision-log)

## What a fresh agent needs

Read this file and the solo acceptance transcript. The local source is `resources/krillion-playthrough.mp4`, a 3:18 portrait recording at 1206 × 2622 and 60 fps. The recording is currently untracked. The index below lets another checkout use the observations even if the media is available only on Jason’s machine.

| Seek to | Visible evidence | Use it for |
| --- | --- | --- |
| 0:00 and 0:06 | Surface menu with Begin Descent, then a descent with a countdown | Compare the menu at 0:00, removing the phone and browser chrome from the comparison. Use 0:06 for the opening sequence. |
| 0:08–0:12 | Preview and answer entry around the surface, with top readouts and a ruler at right | Match the stepped prompt card, waterline and bottom answer controls. |
| 0:18 | Answer field, timer and submit control just above the open phone keyboard. Part of the prompt is clipped. | Check that the question and controls remain reachable when available height shrinks. |
| 0:24–0:29 | Keyboard closes, submitted answer stays visible during descent, depth changes, then tier, points and advance action appear | Order and pacing of a successful reveal. This window includes several events and is only an approximate timing reference. |
| 0:30 | Settled scoring reveal with depth, score, progress and next action visible | Verify that players can read the gain and continue. |
| 1:06 and 1:18 | Entered answer followed later by a zero-point reveal | Zero-gain presentation. The cause of the zero is unconfirmed. |
| 0:46 and 0:52 | Rare reveal and deeper answer entry | Match the darker water, depth ticks, and tier treatment. |
| 2:46 and 3:02 | Final score overview and a later scrolled answer recap | Match the score and chart hierarchy and the answer rows. |

## Matching a screen to the recording

1. Pick one settled frame and crop to the web viewport. For Begin Descent, the command below produces a 402 × 656 reference without the phone status bar, Safari controls, or bottom ad. Capture the local page at the same viewport dimensions and at device pixel ratio 1. Wait for fonts to load before taking the screenshot.

   ```sh
   ffmpeg -v error -ss 0.15 -i resources/krillion-playthrough.mp4 -frames:v 1 \
     -vf 'scale=402:-2,crop=402:656:0:62' /tmp/krazillion-menu-reference.png
   ```

2. Match the largest visual anchors first. For the menu, we compared the title and subtitle, sky-to-water transition, and Begin Descent button position and width. We used viewport-relative positions for the big landmarks, then adjusted typography and spacing against a second capture. The shipped menu uses CSS scenery and the bundled VT323 font.
3. Fit the available features to that composition. The menu keeps How to Play and Begin Descent, and draws the prompt count and timing from the local game. Features such as Puffer Party and the archive were omitted. The recording is portrait, so the desktop composition was adapted and checked at its own size.
4. Verify the controls as well as the screenshot. On the production build, open and close How to Play from the keyboard, start the dive, and check that focus lands on the first prompt. Run the acceptance transcript at phone, desktop, and short touch sizes to confirm the visual changes preserve scoring and replay.

For the gameplay pass, compare the settled answer and reveal at 0:12, 0:30, 0:46 and 0:52 using the same crop. The fixed readouts, ruler, card and bottom controls provide the landmarks for both shallow and deep water. At 2:46 the results start with a score, graph and per-round depth log. Krazillion uses cumulative points and round gains from the current run for those charts. The recap lower down uses the same prompt, answer and tier data as the reveals.

## Verification workflow

1. **Capture only the relevant moment.** Seek directly with FFmpeg and scale to approximately phone width. For motion, sample the five-second reveal window at 4 fps in a contact sheet. Increase the sampling rate around an event boundary if needed. Keep temporary images on disk. [FFmpeg seeking and filters](https://ffmpeg.org/ffmpeg.html)

   From the repository root, these commands reproduce one still and one motion sample:

   ```sh
   ffmpeg -v error -ss 18 -i resources/krillion-playthrough.mp4 -frames:v 1 -vf scale=390:-2 /tmp/krazillion-answer.png
   ffmpeg -v error -ss 24 -i resources/krillion-playthrough.mp4 -vf 'fps=4,scale=160:-2,tile=5x4' -frames:v 1 /tmp/krazillion-descent.png
   ```

2. **Drive the same phases locally.** Install the Playwright clock before loading the page at 390 × 844 and follow the fixed solo transcript. Capture Ready, preview, answer, retry, accepted reveal, urgent timer, timeout and results. Check the prompt, timer and controls for clipping, readable hierarchy and visible focus. On accepted submission, check that the input yields focus and the ruler moves to the scored depth. The ruler uses a 620 ms transition. To inspect the midpoint, pause the transition and set its `currentTime` to 310 ms. [Playwright Clock](https://playwright.dev/docs/clock) · [Animation.currentTime](https://developer.mozilla.org/en-US/docs/Web/API/Animation/currentTime)
3. **Repeat at other sizes.** Exercise the transcript at 1280 × 800 and at a short 320 × 310 touch viewport. Check focus, input selection across timer ticks and reduced motion. Verify that Next responds during movement, timeout adds zero and replay resets depth. The transcript finishes at 70 points and 700 m. Check keyboard opening and dismissal on a real phone when available.
4. **Save local screenshots for comparison.** Capture settled states at a fixed viewport and pixel ratio. For pixel comparisons between Krazillion builds, use the same browser version, OS and fonts. Store screenshots as local test artifacts and record the outcome and any limitations in the handoff. [Playwright visual comparisons](https://playwright.dev/docs/test-snapshots)

## Context budget and handoff

For each iteration give the agent the phase, the local screenshot or short motion strip, and one sentence describing the issue. Add a recording timestamp if it helps explain an interaction. Record the issue, change and check result in the handoff so a fresh agent can resume with that phase. [Current handoff](../status.md)
