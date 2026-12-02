# Keepalive for quiet lobbies

**Status — Implemented on `keepalive`, not yet merged. The 20-minute quiet-lobby check on the live site runs after merging.** It was first in the [order of work](feature-overview.md#order-of-work). It covers feature 4 in the [feature overview](feature-overview.md).

## Why

Render's free plan sleeps after 15 minutes without incoming traffic, and WebSocket messages count as traffic. A sleep or restart ends every room. Phones waiting in a lobby, or at a long reveal, send nothing, so a quiet room can put the server to sleep and lose itself.

Render also recommends WebSocket pings, so the server can drop connections that died without closing, such as a phone that lost signal.

## Changes

1. **Client ping.** In [`src/room.js`](../../src/room.js), every open socket sends `{ type: 'ping' }` every 25 seconds. This includes the join screen before a player has a seat. The interval is cleared when the socket closes.
2. **The server ignores pings for room activity.**
   - In [`server/index.js`](../../server/index.js), handle `ping` at the top of the message handler, before both `bindFresh` and `command`, and reply `{ type: 'pong' }`.
   - It must not call `touch()`, so a tab left open still lets a room expire after 2 hours with no commands.
   - It must not return `not-joined` on an unbound socket.
3. **Dead-connection check on the client.** If no `pong` arrives within 10 seconds of a ping, the page closes the socket itself. The existing reconnect and resume path then takes over. This catches half-open connections on phones that change network.
4. **Server heartbeat.** Every 30 seconds the server sends a WebSocket protocol ping to each client, then terminates any client that didn't answer the previous one. This is the standard `ws` pattern with an `isAlive` flag; `ws` 8.23 answers pings automatically on the client side. The seat's normal `close` handling then marks the player disconnected. The interval is cleared in `close()`.
5. **Docs.** Update the protocol comment at the top of `server/index.js`, and replace the README's free-plan caveat about quiet lobbies.

## Checks

- **Network tests** in [`test/room-network.test.js`](../../test/room-network.test.js), using short timings:
  - a `ping` on an unbound socket gets `pong` and no error;
  - pings don't extend the idle limit: a room with `idleRoomMs` of 300 ms and pings every 50 ms still closes;
  - pings do count as a connection, so a pinging host keeps a room past `emptyRoomMs`, which already holds because the socket stays open;
  - a client created with `autoPong: false` is terminated after two heartbeat intervals, and the host snapshot shows it disconnected.
- `npm test`, `npm run test:multiplayer` and `npm run test:classroom` pass.
- **Live check after deploy.** Open a lobby on <https://krazillion.onrender.com> with a host and one phone, leave both untouched for 20 minutes, and confirm the room is still there and the game starts. Record it in [`evidence/multiplayer.md`](../evidence/multiplayer.md).

## Files

`server/index.js`, the connection code in `src/room.js` (`connect`, and close handling only), `test/room-network.test.js`, `README.md`. It stays out of the screens other plans re-theme, so it can run in parallel with them.
