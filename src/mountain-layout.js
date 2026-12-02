// Where things go on the host's 3D mountain. Pure functions with no `three`
// import, so they run under `node --test` (test/mountain-layout.test.js) and
// host-scene.js only turns their numbers into meshes and sprites.
//
// World units: the mountain stands HEIGHT tall on a base BASE_RADIUS wide,
// centred on the origin with y up. Its top is the top of the altitude scale.

import { bands } from './altitude.js'

export const HEIGHT = 10
export const BASE_RADIUS = 12
export const PLATEAU = 1.7 // radius of the summit's flat top, where the podium stands
export const SPIRAL = Math.PI / 2 // a climber turns a quarter round the peak from base to summit
export const SCALE_FLOOR = 2_500 // keeps all four bands on the mountain
export const SCALE_STEP = 500
export const PODIUM_RANKS = 3 // as in server/room.js
const START = Math.PI / 4 // the first climber starts facing the opening camera

// The 2D chart's rule with a higher floor: the summit sits at the next 500 m
// above the highest climber, and never below 2,500 m.
export function altitudeScale(top) {
  return Math.max(SCALE_FLOOR, Math.ceil(Math.max(0, top) / SCALE_STEP) * SCALE_STEP)
}

const clamp01 = (value) => Math.min(1, Math.max(0, value))

// How far up the scale some metres are, from 0 at the base to 1 at the summit.
export const fractionFor = (metres, scale) => clamp01(metres / scale)

export function heightFor(metres, scale) {
  return HEIGHT * fractionFor(metres, scale)
}

// Each band's metres and heights on the current scale, bottom to top. A band
// above the scale would have no height, so it is left out.
export function bandEdges(scale) {
  return bands
    .filter(({ from }) => from < scale)
    .map((band, index, shown) => {
      const to = Math.min(shown[index + 1]?.from ?? scale, scale)
      return { id: band.id, from: band.from, to, bottom: heightFor(band.from, scale), top: heightFor(to, scale) }
    })
}

// One angle per player, spread evenly round the base in join order. The
// server keeps a disconnected player in the list, so angles only change when
// the room's size does.
export function startAngles(players) {
  const step = (Math.PI * 2) / Math.max(1, players.length)
  return new Map(players.map(({ id }, index) => [id, START + index * step]))
}

// The slope's radius at a height fraction: concave flanks that narrow to a
// small flat top.
export function profileRadius(t) {
  return PLATEAU + (BASE_RADIUS - PLATEAU) * (1 - clamp01(t)) ** 1.35
}

// Low ridges and gullies: a smooth, repeatable wobble of the radius round the
// peak, strongest on the lower flanks. Every angle has the same period, 2π.
export function ridge(angle, t) {
  const wobble = 0.12 * Math.sin(3 * angle + 0.6 + 1.8 * t)
    + 0.075 * Math.sin(5 * angle + 1.9 - 2.6 * t)
    + 0.04 * Math.sin(8 * angle + 3.1 * t)
  return wobble * (1 - 0.6 * clamp01(t))
}

// The mountain's surface: the distance from the axis at an angle and height
// fraction. The mesh and the climbers both use it, so climbers stand on it.
export function surfaceRadius(angle, t) {
  if (t >= 1) return PLATEAU
  return profileRadius(t) * (1 + ridge(angle, t))
}

// A climber's point on the slope: a gentle spiral up from its start angle.
// Returns the point and the angle it reached.
export function positionFor(startAngle, metres, scale) {
  const t = fractionFor(metres, scale)
  const angle = startAngle + SPIRAL * t
  const radius = surfaceRadius(angle, t)
  return { x: Math.cos(angle) * radius, y: HEIGHT * t, z: Math.sin(angle) * radius, angle, radius }
}

// Rank by altitude with the server's rule (rank() in server/room.js): one
// plus the number strictly higher, so equal altitudes share a place, and
// every place within the podium ranks is on it. Ties keep join order.
export function rankPlayers(players) {
  return players
    .map((player, order) => ({ player, order }))
    .sort((a, b) => b.player.depth - a.player.depth || a.order - b.order)
    .map(({ player }, _, sorted) => {
      const rank = 1 + sorted.filter(({ player: other }) => other.depth > player.depth).length
      return { ...player, rank, podium: rank <= PODIUM_RANKS }
    })
}
