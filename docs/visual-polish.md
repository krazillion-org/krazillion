# Solo visual polish and verification

Make Krazillion feel like a dive through the same interaction rhythm as Krillion’s Daily Dive. Keep the prompt easy to scan under time pressure, make retries quick, and make the descent after a scored answer easy to follow. Give Krazillion its own visual identity. Use a deep-blue background with subtle contour lines, a vertical depth scale on wide screens, a compact depth readout on phones, and a typography-led results recap. Build the visual elements in CSS.

The public homepage and archive currently expose the navigation and a loading message to the web reader. The FAQ and [prior reference notes](reference-game.md) provide a starting point for the play sequence. Treat the exact appearance, mobile keyboard behavior and animation timing as unverified until observed in a capture. [Krillion homepage](https://krillion.io/) · [Archive](https://krillion.io/archive) · [FAQ](https://krillion.io/faq)

Seeking permission for a visually indistinguishable copy is out of scope. The reference recording is for studying the interaction sequence, feedback, and motion timing.

## Implementation order

1. **Record the reference behavior.** For each available phase, write down what appears first, where the eye goes, what activates the next phase, what keeps focus, and what moves. Mark each observation with the capture date, device or viewport and timestamp. Distinguish what the footage shows from design choices we make. A recording can inform this step while the first Krazillion pass proceeds from the existing notes.
2. **Build the desktop and phone layouts.** Start with the persistent round, timer and depth readouts. Then apply consistent spacing, typography and button placement across the start screen, prompt preview, answer entry and retry. Leave room for the phone keyboard and long prompts. Keep button labels and visual focus clear at every width.
3. **Polish reveal and results.** Make the accepted answer the first thing the player sees. Group its rarity, points and depth gain. Animate the depth marker after an accepted answer and keep the next action usable during motion. On timeout, show zero gain. In reduced motion, update depth immediately. Make the final total prominent and each round’s outcome easy to scan.
4. **Verify and hand off.** Record what the agent checked, the browser and viewport, the commit, and any differences from the observed reference behavior in [the handoff](status.md).

Work in `index.html`, `src/style.css` and the rendering portions of `src/main.js`. Use the [existing solo acceptance transcript](solo-loop.md#acceptance-transcript) for behavior. The three-round pack, deadlines, points and replay remain the basis of this pass.

## How agents verify the result

Use Playwright against the local Vite app. Keep a small runnable harness in the repo with setup commands, a pinned browser version through the dependency lockfile, and a fixed capture environment. Use Chromium on desktop at 1280 × 800, a portrait phone at 390 × 844, and a short 320 × 310 viewport to exercise keyboard-constrained layout. Capture desktop and phone images with the same operating system, browser version, pixel ratio and fonts on each baseline run.

| Check | How to run it | Pass condition |
| --- | --- | --- |
| Interaction and screen hierarchy | Compare the reference recording and a local run by phase. Check the order in which the prompt, timer, input, feedback and scores become visible. | Comparable reading and action order where the recording confirms it. Any deliberate differences are recorded with the relevant phase. |
| Stable screenshots | Use Playwright’s clock to reach the start screen, preview, answer, invalid retry, accepted reveal, timeout reveal and results. Freeze a predictable countdown value. Wait for fonts and capture each settled phase. | A partner can review the first Krazillion images. Later runs compare against those approved **Krazillion** baselines and show diffs for review. |
| Motion and controls | Run separate checks with normal and reduced motion. Sample the marker before, during and after a scored reveal. Activate Next while motion is in progress. | The marker moves toward the new depth with normal motion and arrives immediately with reduced motion. Timeout leaves depth fixed and Next responds during motion. |
| Keyboard and narrow screens | Run the acceptance transcript, check Tab and Enter, preserve selection through a countdown tick, and check overflow and access to Submit on short and narrow viewports. | Visible focus, usable controls, 70 points and 700 m, then a clean replay. A physical-phone spot check verifies actual keyboard behavior when a device is available. |

A screenshot diff answers whether our design changed. Comparison to Krillion is a phase-by-phase review of hierarchy, feedback and pacing. Keep reviewed Krazillion baselines and concise reference notes available to the next agent. Raw recordings can stay in a private handoff; only the observations and timestamps need to go in Git.

## Most helpful reference capture

One unedited screen recording of a full Krillion Daily Dive on a phone is the best input. Include Start, the first prompt opening the keyboard, a rejected answer and retry, one accepted answer with the full descent, a timeout if convenient, and the results. Share the device or browser and approximate capture date. Desktop is useful if that’s easier. For screenshots, send Start, prompt preview, active answer with keyboard, retry, reveal and results. A short reveal clip adds the motion a screenshot misses.
