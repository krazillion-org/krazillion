# Sound on the big screen and shareable results

**Status — Planned. Last in the [order of work](feature-overview.md#order-of-work), after the mountain theme and 3D host. It uses their tier names and colours.** It covers feature 8 in the [feature overview](feature-overview.md).

## Why

- Sound makes reveals and the finish feel like an event in a classroom.
- A results card gives each player something to keep and post, and invites others to play.

## Part 1: sound on the big screen

Sound plays **on the host page only**. Phones stay silent for now.

- **Sounds**, generated in the browser with the Web Audio API, so there are no audio files to license or download. They live in a new module `src/sound.js`.
  - **Music:** a soft ambient loop during the lobby, previews and reveals. It drops lower during the answer phase.
  - **Ticks** in the last 5 seconds of the answer clock and the reveal countdown.
  - **A reveal sound per tier**, from a light sound for Base camp up to a big chord for First ascent. It plays once per reveal, for the rarest tier anyone reached.
  - **A summit fanfare** on the results screen.
- **Triggered by phase changes in snapshots.** For example, `answer` becoming `reveal` triggers the reveal sound. A reconnect or reload never replays a sound for a phase already shown.
- **Unlocking:** browsers block sound until the page is clicked. The host's first click, usually a settings change or Start, unlocks it.
- **Mute:** a speaker button on the host screen, plus a separate music on/off toggle, both remembered in `localStorage`. Music starts on, at a low volume.
- **`prefers-reduced-motion`** doesn't affect sound. The mute button is the control.

**Checks:**
- Unit tests for the pure function that maps a phase change to a sound event.
- An e2e check that the host page creates an `AudioContext` only after a click and logs no errors.
- A manual listen on the laptop at classroom volume.

## Part 2: shareable results card

### Stage 1: text card, with no spoilers

On the player's results screen, a **Share result** button produces something like:

```text
⛰ Krazillion · Classroom pack
🐐 1,300 m · 2nd of 12
🟩🟦🟪⬛🟦🟩🟨
krazillion.onrender.com
```

- One square per round shows the tier reached. ⬛ means no accepted answer. The squares use the final tier colours from the mountain theme, for example Base camp 🟩, Ridge 🟦, Summit 🟪 and First ascent 🟨.
- It shows no answers, so sharing doesn't spoil the prompts for anyone who plays the same pack later.
- Phones share it with `navigator.share({ text })` through the system share sheet. Laptops copy it to the clipboard and show "Copied".
- It's built from the player's own snapshot: `you.results`, rank, depth and settings. The server doesn't change.

### Stage 2: image card (later)

A portrait PNG of about 1080 × 1350, drawn on a canvas in the browser:
- a mountain silhouette in the theme's colours;
- the player's creature at their final altitude, with "2nd of 12" and "1,300 m";
- one row per round: the prompt, the answer they gave, and its tier colour.

It's shared with `navigator.share({ files })` where the browser supports files, and downloaded as a PNG everywhere else.

This is a separate step because it shows answers, unlike the text card, and its look depends on the finished mountain art.

**Checks:**
- Unit tests for the pure text-card builder: tier squares, rank text with ties, and rounds with no answer.
- An e2e check that Share result copies the expected text in a desktop browser.
- A manual check of the share sheet on a phone.

## Files

New `src/sound.js` and `src/share.js` (with stage 2 later). Also the host screen and player results in `src/room.js` and `room.html`, `src/room.css`, tests and the README.
