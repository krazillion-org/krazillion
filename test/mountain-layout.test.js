import assert from 'node:assert/strict'
import test from 'node:test'
import { bandFor, bands } from '../src/altitude.js'
import {
  BASE_RADIUS, HEIGHT, PLATEAU, SPIRAL, altitudeScale, bandEdges, heightFor, positionFor, rankPlayers,
  startAngles, surfaceRadius,
} from '../src/mountain-layout.js'
import { rank } from '../server/room.js'

const close = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-9, `${message}: ${actual} ≠ ${expected}`)

test('the altitude bands start at 0, 500, 1,200 and 2,000 m', () => {
  assert.deepEqual(bands.map(({ id, from }) => [id, from]), [['meadow', 0], ['rock', 500], ['snow', 1_200], ['summit', 2_000]])
  assert.equal(bandFor(0).id, 'meadow')
  assert.equal(bandFor(499).id, 'meadow')
  assert.equal(bandFor(500).id, 'rock')
  assert.equal(bandFor(1_199).id, 'rock')
  assert.equal(bandFor(1_200).id, 'snow')
  assert.equal(bandFor(2_000).id, 'summit')
  assert.equal(bandFor(9_999).id, 'summit')
})

test('the scale has a 2,500 m floor and grows in 500 m steps', () => {
  assert.equal(altitudeScale(0), 2_500)
  assert.equal(altitudeScale(1_300), 2_500)
  assert.equal(altitudeScale(2_500), 2_500)
  assert.equal(altitudeScale(2_510), 3_000)
  assert.equal(altitudeScale(4_150), 4_500)
})

test('heights are proportional to metres and stop at the summit', () => {
  assert.equal(heightFor(0, 2_500), 0)
  assert.equal(heightFor(1_250, 2_500), HEIGHT / 2)
  assert.equal(heightFor(2_500, 2_500), HEIGHT)
  assert.equal(heightFor(3_000, 2_500), HEIGHT)
})

test('band edges cover the mountain from base to summit, and move down as the scale grows', () => {
  const low = bandEdges(2_500)
  assert.deepEqual(low.map(({ id }) => id), ['meadow', 'rock', 'snow', 'summit'])
  assert.equal(low[0].bottom, 0)
  assert.equal(low.at(-1).top, HEIGHT)
  for (let index = 1; index < low.length; index++) assert.equal(low[index].bottom, low[index - 1].top)
  assert.equal(low[1].bottom, HEIGHT * 500 / 2_500)
  assert.equal(low[3].bottom, HEIGHT * 2_000 / 2_500)

  const high = bandEdges(5_000)
  assert.equal(high[3].bottom, HEIGHT * 2_000 / 5_000)
  assert.ok(high[3].bottom < low[3].bottom, 'the summit band starts lower on a taller scale')
  assert.equal(high.at(-1).top, HEIGHT)
})

test('start angles are spread evenly in join order and stay put when a player disconnects', () => {
  const players = ['a', 'b', 'c', 'd'].map((id) => ({ id, connected: true }))
  const angles = startAngles(players)
  const list = players.map(({ id }) => angles.get(id))
  for (let index = 1; index < list.length; index++) close(list[index] - list[index - 1], Math.PI / 2, 'even step')

  const offline = players.map((player) => (player.id === 'b' ? { ...player, connected: false } : player))
  assert.deepEqual(startAngles(offline), angles)

  const thirty = startAngles(Array.from({ length: 30 }, (_, index) => ({ id: `p${index}` })))
  const steps = [...thirty.values()].map((angle, index, all) => (index ? angle - all[index - 1] : null)).slice(1)
  for (const step of steps) close(step, (Math.PI * 2) / 30, 'thirty players')
})

test('positions rise with altitude, spiral a quarter turn, and stay on the slope', () => {
  const start = 1.2
  let previous = null
  for (let metres = 0; metres <= 2_500; metres += 100) {
    const point = positionFor(start, metres, 2_500)
    const t = metres / 2_500
    close(point.y, HEIGHT * t, `height at ${metres} m`)
    close(point.angle, start + SPIRAL * t, `angle at ${metres} m`)
    close(Math.hypot(point.x, point.z), surfaceRadius(point.angle, t), `on the surface at ${metres} m`)
    assert.ok(point.radius <= BASE_RADIUS * 1.2 && point.radius >= PLATEAU, `inside the mountain's footprint at ${metres} m`)
    if (previous) {
      assert.ok(point.y > previous.y, `rises at ${metres} m`)
      assert.ok(point.radius < previous.radius, `moves inward at ${metres} m`)
    }
    previous = point
  }
  const top = positionFor(start, 2_500, 2_500)
  close(top.radius, PLATEAU, 'reaches the flat top')
  close(positionFor(start, 9_000, 2_500).y, HEIGHT, 'never above the summit')
})

test('ranks share a place on ties, as the server ranks them', () => {
  const players = [
    { id: 'a', depth: 900 }, { id: 'b', depth: 1_300 }, { id: 'c', depth: 900 },
    { id: 'd', depth: 300 }, { id: 'e', depth: 0 },
  ]
  const ranked = rankPlayers(players)
  assert.deepEqual(ranked.map(({ id, rank: place, podium }) => [id, place, podium]),
    [['b', 1, true], ['a', 2, true], ['c', 2, true], ['d', 4, false], ['e', 5, false]])
  const server = new Map(rank(players).map(({ id, rank: place, podium }) => [id, [place, podium]]))
  for (const { id, rank: place, podium } of ranked) assert.deepEqual([place, podium], server.get(id))

  const allTied = rankPlayers([{ id: 'x', depth: 0 }, { id: 'y', depth: 0 }, { id: 'z', depth: 0 }, { id: 'w', depth: 0 }])
  assert.deepEqual(allTied.map(({ id, rank: place }) => [id, place]), [['x', 1], ['y', 1], ['z', 1], ['w', 1]])
  assert.ok(allTied.every(({ podium }) => podium))
})
