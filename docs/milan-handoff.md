# Milan’s handoff · November 25

Milan, we’re building Krazillion, a live multiplayer take on Krillion’s Daily Dive. Everyone answers the same open-ended prompt on their phone. Rarer accepted answers send your sea creature deeper, and the deepest total wins. The fun is watching someone sink on the shared screen, then finding out what they thought of.

## How a game works

1. **Gather in the lobby.** The host opens a room on a laptop and displays a six-character code and join link. Players pick a name and sea-creature emoji on their phones. The laptop runs the game. Whoever is hosting can join as a player from their own phone. Once at least two players are in the lobby, the host can start.
2. **Read, then answer.** All screens show the same prompt for a three-second read-only preview. Then one 25-second clock starts for everyone. An invalid guess gets private feedback and unlimited retries while time remains. Your first accepted answer locks in. Rarity is preset, so two people giving the same answer earn the same depth.
3. **Watch the dive.** Suppose you enter *Mars* on the first prompt. Your phone shows you at 100 m and your creature immediately moves to 100 m on the host chart. Someone still thinking can see that you sank, but the word *Mars* stays hidden. Each phone shows only its own depth.
4. **Reveal and advance.** The round ends when everyone locks in or time expires. At the buzzer, each unlocked player’s current draft is submitted automatically. A valid draft scores normally. An invalid or empty one earns zero. The host chart now shows everyone’s answer beside their creature and holds there until the host advances.
5. **Finish the dive.** After the last reveal, the host shows a top-three podium with full standings available. Ties share a place, including everyone tied for third. Each phone shows its player’s final rank and depth.

## Where we are and what’s next

The three-round **solo** game is playable on `solo-loop`. Its seven rule tests and production build passed, and the full dive was checked at four browser sizes. To try it with Node 24, run `npm ci`, then `npm run dev`, and choose **Begin Descent**. That build is our visual reference. The multiplayer rules are settled and implementation is next.

First, we’ll share the solo answer lookup and test the room rules. Then we’ll connect the host and player screens to one Node server that owns the clock and scores. The first milestone is a **three-round game one person can verify on one laptop**. An automated browser test will drive one host and two independent players, capture the chart before and after an answer reveal, and check final depths of 1,300 m and 900 m. Once that passes, we’ll expand to seven prompts and rehearse with 30 scripted players for the class demo.
