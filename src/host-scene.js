// The host's 3D race: a low-poly mountain the camera slowly orbits, with every
// climber on its slopes. room.js loads this module (and with it `three`) only
// for the host once the room leaves the lobby, so phones never download it.
// The 2D ranking panel and the hidden #chart beside it always show everyone,
// because a climber can slip behind the peak here.
//
// createHostScene(container) returns { update(view), resize(), dispose() }.
// update() takes the host snapshot that renderChart() gets. The constructor
// throws if WebGL can't start, and `onError` hears about a later failure, so
// room.js can fall back to the 2D chart.
//
// Positions, the altitude scale, band edges and ranks come from the pure
// mountain-layout.js; this file only turns them into meshes and sprites.

import * as THREE from 'three'
import { bandFor } from './altitude.js'
import {
  BASE_RADIUS, HEIGHT, altitudeScale, bandEdges, positionFor, rankPlayers, startAngles, surfaceRadius,
} from './mountain-layout.js'

const FOV = 38
const RINGS = 28 // height steps of the mountain mesh
const SEGMENTS = 60 // steps round it
const PINES_ON_SLOPE = 130
const PINES_AROUND = 150
const BOULDERS = 70
const CLOUDS = 7
const TWEEN_MS = 900
const STAGGER_MAX_MS = 3_200 // all of a reveal's buzzer climbs start within this
const ORBIT_SECONDS = 75 // one turn while the prompt is up
const DENSE_AFTER = 12 // as in room.js
const OCCLUSION_EVERY = 4 // frames between checks of which climbers are behind the peak
const TEXT_FONT = 'VT323, "Courier New", monospace'
const EMOJI_FONT = 'system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'

const PALETTE = {
  skyTop: ['#1e2150', '#23265a'],
  skyMid: ['#3b3470', '#8a5f96'],
  horizon: ['#5b4570', '#ffb27a'],
  sun: ['#fff1dc', '#ffae6b'],
  ground: '#1f3326',
  hills: ['#3a3266', '#2b2c52', '#4a3f7e'],
  pine: ['#2a5a3b', '#3f8a3c', '#2f6b35'],
  boulder: '#6b6e78',
  flag: '#ff8a4c',
  ink: '#eef2f7',
  panel: 'rgba(23, 26, 40, 0.88)',
  gold: '#ffd36d',
}
const TIER_FALLBACK = { plankton: '#b8c4d6', schooler: '#78d69b', rare: '#ff8a4c', 'deep-cut': '#c6a5ff', miss: '#7c879a' }

// A small seeded random source, so the mountain looks the same on every load.
function seeded(seed) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

const ease = (t) => 1 - (1 - t) ** 3
const lerp = (a, b, t) => a + (b - a) * t
const ordinal = (n) => `${n}${{ one: 'st', two: 'nd', few: 'rd', other: 'th' }[new Intl.PluralRules('en', { type: 'ordinal' }).select(n)]}`

// The CSS tier colours, read from the page so the tags match the 2D chart.
function tierColours() {
  const probe = document.createElement('span')
  probe.hidden = true
  document.body.append(probe)
  const colours = {}
  for (const [tier, fallback] of Object.entries(TIER_FALLBACK)) {
    probe.dataset.tier = tier
    colours[tier] = getComputedStyle(probe).getPropertyValue('--tier').trim() || fallback
  }
  probe.remove()
  return colours
}

// ---------- canvas textures ----------

function canvasTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.minFilter = THREE.LinearFilter
  texture.generateMipmaps = false
  return texture
}

const RES = 2 // texture pixels per CSS pixel, for sharp text on hi-dpi screens

// A pill of text: { texture, width, height } in CSS pixels.
function textTag(parts, { size, border = null, background = PALETTE.panel }) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  const font = `${size * RES}px ${TEXT_FONT}`
  context.font = font
  const gap = size * 0.3 * RES
  const widths = parts.map(({ text }) => context.measureText(text).width)
  const padX = size * 0.45 * RES
  const height = Math.ceil(size * 1.25 * RES)
  const width = Math.ceil(widths.reduce((sum, w) => sum + w, 0) + gap * (parts.length - 1) + padX * 2)
  canvas.width = width
  canvas.height = height
  context.fillStyle = background
  context.fillRect(0, 0, width, height)
  if (border) {
    context.strokeStyle = border
    context.lineWidth = 2 * RES
    context.strokeRect(RES, RES, width - 2 * RES, height - 2 * RES)
  }
  context.font = font
  context.textBaseline = 'middle'
  let x = padX
  parts.forEach(({ text, colour }, index) => {
    context.fillStyle = colour
    context.fillText(text, x, height / 2 + RES)
    x += widths[index] + gap
  })
  return { texture: canvasTexture(canvas), width: width / RES, height: height / RES }
}

function emojiTexture(emoji) {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  context.font = `${size * 0.72}px ${EMOJI_FONT}`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.shadowColor = '#78d69b88'
  context.shadowBlur = 14
  context.fillText(emoji, size / 2, size / 2 + 6)
  return canvasTexture(canvas)
}

function flagTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const context = canvas.getContext('2d')
  context.fillStyle = PALETTE.ink
  context.fillRect(14, 6, 5, 54)
  context.fillStyle = PALETTE.gold
  context.beginPath()
  context.moveTo(19, 8)
  context.lineTo(58, 20)
  context.lineTo(19, 34)
  context.fill()
  return canvasTexture(canvas)
}

function softTexture(draw, width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d'), width, height)
  return canvasTexture(canvas)
}

function mixHex(a, b, t) {
  return `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`
}

// ---------- the scene ----------

export function createHostScene(container, {
  reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches,
  onError = () => {},
} = {}) {
  // Throws when WebGL is unavailable; room.js then shows the 2D chart.
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  if (!renderer.getContext()) throw new Error('No WebGL context')
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2))
  renderer.domElement.className = 'stage-canvas'
  container.append(renderer.domElement)

  const disposables = new Set() // geometries, materials and textures to free on dispose
  const keep = (thing) => (disposables.add(thing), thing)
  const tiers = tierColours()

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 400)
  const random = seeded(20261201)

  // Sky: a dome coloured by elevation, so its horizon meets the fogged
  // ground whichever way the camera looks. It warms each round.
  const skyGeometry = keep(new THREE.SphereGeometry(300, 24, 16))
  skyGeometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(skyGeometry.attributes.position.count * 3), 3))
  const sky = new THREE.Mesh(skyGeometry, keep(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })))
  sky.renderOrder = -1
  scene.add(sky)
  scene.fog = new THREE.Fog(PALETTE.horizon[0], 55, 150)

  const hemisphere = new THREE.HemisphereLight('#b9b4ff', '#2a2440', 1.4)
  const sunLight = new THREE.DirectionalLight(PALETTE.sun[0], 2.4)
  scene.add(hemisphere, sunLight, sunLight.target)
  const sunSprite = new THREE.Sprite(keep(new THREE.SpriteMaterial({
    map: keep(softTexture((context, w, h) => {
      const glow = context.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
      glow.addColorStop(0, '#fff7e0')
      glow.addColorStop(0.22, '#ffd59a')
      glow.addColorStop(0.5, '#ff9a5c55')
      glow.addColorStop(1, '#ff8a4c00')
      context.fillStyle = glow
      context.fillRect(0, 0, w, h)
    }, 128, 128)),
    fog: false,
    depthWrite: false,
    transparent: true,
  })))
  sunSprite.scale.set(34, 34, 1)
  scene.add(sunSprite)

  function setDaylight(progress) {
    const top = mixHex(...PALETTE.skyTop, progress)
    const mid = mixHex(...PALETTE.skyMid, progress)
    const horizon = mixHex(...PALETTE.horizon, progress)
    const [topColour, midColour, horizonColour] = [top, mid, horizon].map((hex) => new THREE.Color(hex))
    const colour = new THREE.Color()
    const positions = skyGeometry.attributes.position
    for (let vertex = 0; vertex < positions.count; vertex++) {
      const up = Math.max(0, positions.getY(vertex) / 300)
      if (up < 0.18) colour.copy(horizonColour).lerp(midColour, up / 0.18)
      else colour.copy(midColour).lerp(topColour, Math.min(1, (up - 0.18) / 0.5))
      skyGeometry.attributes.color.setXYZ(vertex, colour.r, colour.g, colour.b)
    }
    skyGeometry.attributes.color.needsUpdate = true
    scene.fog.color.set(horizon)
    // The sun sinks from high afternoon to golden hour by the last round.
    const elevation = lerp(0.62, 0.1, progress)
    const azimuth = -0.9
    const direction = new THREE.Vector3(Math.cos(azimuth) * Math.cos(elevation), Math.sin(elevation),
      Math.sin(azimuth) * Math.cos(elevation))
    sunLight.position.copy(direction).multiplyScalar(60)
    sunLight.color.set(mixHex(...PALETTE.sun, progress))
    sunLight.intensity = lerp(1.9, 1.7, progress)
    hemisphere.intensity = lerp(1.25, 1.05, progress)
    sunSprite.position.copy(direction).multiplyScalar(150)
  }

  // Ground and a ring of far hills for parallax as the camera turns.
  const ground = new THREE.Mesh(keep(new THREE.CircleGeometry(160, 40)),
    keep(new THREE.MeshLambertMaterial({ color: PALETTE.ground })))
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.02
  scene.add(ground)

  const hillMaterial = keep(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }))
  {
    const hills = []
    for (let index = 0; index < 16; index++) {
      const angle = (index / 16) * Math.PI * 2 + random() * 0.3
      const distance = 62 + random() * 26
      const cone = new THREE.ConeGeometry(7 + random() * 9, 6 + random() * 11, 6 + Math.floor(random() * 3), 1)
      cone.translate(Math.cos(angle) * distance, cone.parameters.height / 2 - 0.5, Math.sin(angle) * distance)
      const colour = new THREE.Color(PALETTE.hills[index % PALETTE.hills.length])
      const colours = new Float32Array(cone.attributes.position.count * 3)
      for (let vertex = 0; vertex < cone.attributes.position.count; vertex++) {
        const snowy = cone.attributes.position.getY(vertex) > cone.parameters.height * 0.85
        const c = snowy ? new THREE.Color('#cfd6e4') : colour
        colours.set([c.r, c.g, c.b], vertex * 3)
      }
      cone.setAttribute('color', new THREE.BufferAttribute(colours, 3))
      hills.push(cone.toNonIndexed())
      cone.dispose()
    }
    const merged = keep(mergeGeometries(hills))
    hills.forEach((geometry) => geometry.dispose())
    scene.add(new THREE.Mesh(merged, hillMaterial))
  }

  // The mountain: rings of vertices on the shared surface, flat-shaded
  // triangles painted by altitude band. Only the colours change when the
  // scale grows.
  const mountainGeometry = keep(buildMountain())
  const mountain = new THREE.Mesh(mountainGeometry,
    keep(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })))
  scene.add(mountain)
  const faceShade = Float32Array.from({ length: mountainGeometry.attributes.position.count / 3 }, () => 0.9 + random() * 0.18)

  function buildMountain() {
    const jitter = seeded(7)
    const ring = (j) => {
      const t = j / RINGS
      return Array.from({ length: SEGMENTS }, (_, i) => {
        const angle = (i / SEGMENTS) * Math.PI * 2 + (j % 2) * (Math.PI / SEGMENTS)
        const wobble = j === 0 || j === RINGS ? 1 : 1 + (jitter() - 0.5) * 0.035
        const radius = surfaceRadius(angle, t) * wobble
        return [Math.cos(angle) * radius, HEIGHT * t + (j && j < RINGS ? (jitter() - 0.5) * 0.08 : 0), Math.sin(angle) * radius]
      })
    }
    const rings = Array.from({ length: RINGS + 1 }, (_, j) => ring(j))
    const positions = []
    const push = (...points) => points.forEach((point) => positions.push(...point))
    for (let j = 0; j < RINGS; j++) {
      const lower = rings[j]
      const upper = rings[j + 1]
      for (let i = 0; i < SEGMENTS; i++) {
        const next = (i + 1) % SEGMENTS
        // Odd rings are offset half a step, so the triangles alternate.
        if (j % 2 === 0) {
          push(lower[i], upper[i], lower[next])
          push(lower[next], upper[i], upper[next])
        } else {
          push(lower[i], upper[i], upper[next])
          push(lower[i], upper[next], lower[next])
        }
      }
    }
    const top = rings[RINGS]
    for (let i = 0; i < SEGMENTS; i++) push(top[i], [0, HEIGHT + 0.12, 0], top[(i + 1) % SEGMENTS])
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(positions.length), 3))
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
    return geometry
  }

  const bandColour = new Map()
  function paintMountain(scale) {
    const positions = mountainGeometry.attributes.position
    const colours = mountainGeometry.attributes.color
    const colour = new THREE.Color()
    for (let face = 0; face < positions.count / 3; face++) {
      const y = (positions.getY(face * 3) + positions.getY(face * 3 + 1) + positions.getY(face * 3 + 2)) / 3
      const band = bandFor((y / HEIGHT) * scale)
      if (!bandColour.has(band.id)) bandColour.set(band.id, new THREE.Color(band.ground))
      colour.copy(bandColour.get(band.id)).multiplyScalar(faceShade[face])
      for (let corner = 0; corner < 3; corner++) colours.setXYZ(face * 3 + corner, colour.r, colour.g, colour.b)
    }
    colours.needsUpdate = true
  }

  // Pines on the meadow band and round the base, boulders on the rock band.
  const pineGeometry = keep(new THREE.ConeGeometry(0.36, 1.15, 6, 1))
  pineGeometry.translate(0, 0.5, 0)
  const pines = new THREE.InstancedMesh(pineGeometry,
    keep(new THREE.MeshLambertMaterial({ flatShading: true })), PINES_ON_SLOPE + PINES_AROUND)
  const boulders = new THREE.InstancedMesh(keep(new THREE.IcosahedronGeometry(0.34, 0)),
    keep(new THREE.MeshLambertMaterial({ color: PALETTE.boulder, flatShading: true })), BOULDERS)
  scene.add(pines, boulders)
  const pineSpots = Array.from({ length: PINES_ON_SLOPE }, () => ({ angle: random() * Math.PI * 2, u: 0.04 + random() * 0.9, size: 0.7 + random() * 0.6 }))
  const boulderSpots = Array.from({ length: BOULDERS }, () => ({ angle: random() * Math.PI * 2, u: 0.05 + random() * 0.9, size: 0.6 + random() * 0.9, turn: random() * 6 }))
  {
    const matrix = new THREE.Matrix4()
    const colour = new THREE.Color()
    for (let index = 0; index < PINES_AROUND; index++) {
      const angle = random() * Math.PI * 2
      const distance = BASE_RADIUS + 1 + random() ** 0.7 * 22
      const size = 0.9 + random() * 0.9
      matrix.makeScale(size, size * (0.9 + random() * 0.4), size).setPosition(Math.cos(angle) * distance, 0, Math.sin(angle) * distance)
      pines.setMatrixAt(PINES_ON_SLOPE + index, matrix)
      pines.setColorAt(PINES_ON_SLOPE + index, colour.set(PALETTE.pine[index % PALETTE.pine.length]))
    }
    for (let index = 0; index < PINES_ON_SLOPE; index++) pines.setColorAt(index, colour.set(PALETTE.pine[index % PALETTE.pine.length]))
  }

  function placeOnBand(mesh, spots, edge, offset = 0, rotate = false) {
    const matrix = new THREE.Matrix4()
    const rotation = new THREE.Quaternion()
    const scaleVector = new THREE.Vector3()
    const position = new THREE.Vector3()
    spots.forEach(({ angle, u, size, turn = 0 }, index) => {
      const t = (edge.bottom + u * (edge.top - edge.bottom)) / HEIGHT
      const radius = surfaceRadius(angle, t) - 0.12
      position.set(Math.cos(angle) * radius, HEIGHT * t - 0.05 + offset, Math.sin(angle) * radius)
      rotation.setFromEuler(new THREE.Euler(rotate ? turn : 0, turn, 0))
      matrix.compose(position, rotation, scaleVector.setScalar(size))
      mesh.setMatrixAt(index, matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  }

  // The summit flag, always planted at the top.
  const pole = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 5)),
    keep(new THREE.MeshLambertMaterial({ color: PALETTE.ink })))
  pole.position.set(0, HEIGHT + 0.9, 0)
  const flagGeometry = keep(new THREE.BufferGeometry())
  flagGeometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.95, -0.28, 0, 0, -0.56, 0], 3))
  flagGeometry.computeVertexNormals()
  const summitFlag = new THREE.Mesh(flagGeometry,
    keep(new THREE.MeshBasicMaterial({ color: PALETTE.flag, side: THREE.DoubleSide })))
  summitFlag.position.set(0.04, HEIGHT + 1.78, 0)
  scene.add(pole, summitFlag)

  // A few clouds drifting round the mountain.
  const cloudMaterial = keep(new THREE.SpriteMaterial({
    map: keep(softTexture((context, w, h) => {
      for (const [x, y, r] of [[0.3, 0.6, 0.26], [0.52, 0.45, 0.32], [0.74, 0.6, 0.24], [0.5, 0.68, 0.3]]) {
        const puff = context.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * w)
        puff.addColorStop(0, '#ffffffcc')
        puff.addColorStop(1, '#ffffff00')
        context.fillStyle = puff
        context.fillRect(0, 0, w, h)
      }
    }, 256, 128)),
    transparent: true,
    depthWrite: false,
    opacity: 0.5,
  }))
  const clouds = Array.from({ length: CLOUDS }, (_, index) => {
    const sprite = new THREE.Sprite(cloudMaterial)
    const size = 14 + random() * 10
    sprite.scale.set(size, size / 2, 1)
    scene.add(sprite)
    // Out beyond the camera's orbit, so a cloud never drifts across a climber.
    return { sprite, angle: (index / CLOUDS) * Math.PI * 2 + random(), distance: 42 + random() * 16, height: 9 + random() * 7, speed: 0.008 + random() * 0.008 }
  })
  const placeClouds = (seconds) => {
    for (const cloud of clouds) {
      cloud.angle += cloud.speed * seconds
      cloud.sprite.position.set(Math.cos(cloud.angle) * cloud.distance, cloud.height, Math.sin(cloud.angle) * cloud.distance)
    }
  }
  placeClouds(0)

  // ---------- climbers ----------

  const climbers = new Map() // player id → climber
  const emojiTextures = new Map()
  const flagMap = keep(flagTexture())
  const raycaster = new THREE.Raycaster()
  let pxToScale = 0.001 // sprite scale for one CSS pixel at a fixed size on screen
  let dense = false

  function spriteMaterial(map, overlay) {
    return new THREE.SpriteMaterial({
      map,
      transparent: true,
      sizeAttenuation: false,
      // The climber itself is depth-tested, so the peak hides it. Its labels
      // are drawn on top and faded out instead (see checkOcclusion), so the
      // slope below a climber never cuts a label in half.
      depthTest: !overlay,
      depthWrite: false,
      fog: false,
    })
  }

  function sizeSprite(sprite, width, height) {
    sprite.userData.px = [width, height]
    sprite.scale.set(width * pxToScale, height * pxToScale, 1)
  }

  function createClimber(player) {
    if (!emojiTextures.has(player.icon)) emojiTextures.set(player.icon, keep(emojiTexture(player.icon)))
    const icon = new THREE.Sprite(spriteMaterial(emojiTextures.get(player.icon), false))
    icon.center.set(0.5, 0.12)
    const name = new THREE.Sprite(spriteMaterial(null, true))
    const flag = new THREE.Sprite(spriteMaterial(flagMap, true))
    flag.center.set(-0.55, -0.35)
    const answer = new THREE.Sprite(spriteMaterial(null, true))
    for (const [order, sprite] of [[2, icon], [3, name], [3, flag], [4, answer]]) sprite.renderOrder = order
    const group = new THREE.Group()
    group.add(icon, name, flag, answer)
    scene.add(group)
    const climber = {
      id: player.id, group, icon, name, flag, answer,
      shown: player.depth, from: player.depth, to: player.depth, start: 0, delay: 0,
      hidden: 0, summit: 0, summitTarget: 0, podium: null,
      locked: false, connected: true,
    }
    climbers.set(player.id, climber)
    return climber
  }

  function removeClimber(climber) {
    scene.remove(climber.group)
    for (const sprite of [climber.icon, climber.name, climber.flag, climber.answer]) {
      if (sprite !== climber.icon && sprite !== climber.flag) sprite.material.map?.dispose()
      sprite.material.dispose()
    }
    climbers.delete(climber.id)
  }

  function setTag(sprite, key, parts, options, below) {
    if (sprite.userData.key === key) return
    sprite.userData.key = key
    sprite.material.map?.dispose()
    sprite.material.map = null
    sprite.visible = Boolean(parts)
    if (!parts) return
    const tag = textTag(parts, options)
    sprite.material.map = tag.texture
    sprite.material.needsUpdate = true
    sizeSprite(sprite, tag.width, tag.height)
    // Name tags hang below the climber; answer tags sit above it.
    const iconPx = iconSize()
    sprite.center.set(0.5, below ? 1 + 4 / tag.height : -(iconPx * 0.9) / tag.height)
  }

  const iconSize = () => (dense ? 34 : 46)
  const tagSize = () => (dense ? 16 : 22)

  function answerParts(answer) {
    if (!answer) return null
    if (answer.outcome === 'accepted') {
      // In a dense room the tier colour (explained by the legend) stands in for the points.
      return dense ? [{ text: answer.name, colour: tiers[answer.tier] }]
        : [{ text: answer.name, colour: PALETTE.ink }, { text: `+${answer.points}`, colour: tiers[answer.tier] }]
    }
    if (answer.outcome === 'invalid') return [{ text: `“${answer.text}”`, colour: tiers.miss }]
    return [{ text: 'No answer', colour: tiers.miss }]
  }

  function labelClimber(climber, player, standing, phase) {
    const size = tagSize()
    setTag(climber.name, `${size}|${player.name}`, [{ text: player.name, colour: PALETTE.ink }], { size }, true)
    // Above the climber: the answer at a reveal, the final place at the end.
    if (phase === 'results' && standing) {
      const place = ordinal(standing.rank)
      setTag(climber.answer, `${size}|${place}`, [{ text: place, colour: PALETTE.gold }],
        { size, border: standing.podium ? PALETTE.gold : null }, false)
    } else {
      const answer = phase === 'reveal' ? player.answer : null
      const tier = answer?.outcome === 'accepted' ? answer.tier : 'miss'
      const parts = answerParts(answer)
      setTag(climber.answer, parts ? `${size}|${JSON.stringify(answer)}` : '', parts,
        { size, border: tiers[tier] }, false)
    }
    climber.flag.visible = phase === 'answer' && player.locked
    if (climber.flag.visible) sizeSprite(climber.flag, size * 1.1, size * 1.1)
    sizeSprite(climber.icon, iconSize(), iconSize())
    const grey = player.connected ? 1 : 0.45
    climber.icon.material.color.setScalar(grey > 0.5 ? 1 : 0.6)
    climber.icon.userData.opacity = grey
    climber.name.userData.opacity = grey
  }

  // ---------- state from snapshots ----------

  let scale = altitudeScale(0)
  let angles = new Map()
  let phase = null
  let roundKey = null
  let first = true
  let revealSeconds = 40 // how long the reveal sweep takes for one turn

  function update(view) {
    const players = view.players ?? []
    const now = performance.now()
    const top = Math.max(0, ...players.map(({ depth }) => depth))
    const nextScale = altitudeScale(top)
    if (nextScale !== scale || first) {
      scale = nextScale
      paintMountain(scale)
      const edges = bandEdges(scale)
      placeOnBand(pines, pineSpots, { bottom: edges[0].bottom, top: edges[0].top * 0.92 })
      placeOnBand(boulders, boulderSpots, edges[1], 0.1, true)
    }
    const wasDense = dense
    dense = players.length > DENSE_AFTER
    if (dense !== wasDense) for (const climber of climbers.values()) climber.name.userData.key = climber.answer.userData.key = null

    const key = `${view.round}:${view.roundCount}`
    if (key !== roundKey || view.phase !== phase) {
      roundKey = key
      const progress = view.phase === 'results' ? 1 : view.roundCount > 1 ? Math.max(0, view.round) / (view.roundCount - 1) : 1
      setDaylight(progress)
    }

    angles = startAngles(players)
    const ranked = rankPlayers(players)
    const standings = new Map((view.standings ?? ranked).map((entry) => [entry.id, entry]))
    const ids = new Set(players.map(({ id }) => id))
    for (const climber of [...climbers.values()]) if (!ids.has(climber.id)) removeClimber(climber)

    // Climbs that arrive with the reveal were graded by the buzzer (drafts
    // left in the box): they go one after another. A lock-in moves at once.
    const buzzer = view.phase === 'reveal' && phase === 'answer'
    const rising = buzzer ? players.filter((player) => climbers.get(player.id) && player.depth > climbers.get(player.id).to) : []
    const step = rising.length ? Math.min(450, STAGGER_MAX_MS / rising.length) : 0

    const podium = view.phase === 'results' ? (view.standings ?? []).filter((entry) => entry.podium) : []
    players.forEach((player) => {
      const climber = climbers.get(player.id) ?? createClimber(player)
      if (player.depth !== climber.to) {
        climber.from = climber.shown
        climber.to = player.depth
        climber.start = now
        climber.delay = buzzer ? rising.indexOf(player) * step : 0
        if (first || reducedMotion) climber.shown = climber.from = player.depth
      }
      const spot = podium.findIndex(({ id }) => id === player.id)
      climber.summitTarget = spot >= 0 ? 1 : 0
      if (spot >= 0) climber.podium = { spot, count: podium.length, first: podium[spot].rank === 1 }
      if (first || reducedMotion) climber.summit = climber.summitTarget
      labelClimber(climber, player, standings.get(player.id), view.phase)
    })

    if (view.phase === 'reveal' && phase !== 'reveal') {
      revealSeconds = view.revealDeadline ? Math.min(40, Math.max(14, view.settings.revealMs / 1_000)) : 40
    }
    phase = view.phase
    first = false
  }

  // ---------- camera ----------

  // Each phase has a framing; the camera eases toward it and orbits.
  const shot = { radius: 31, height: 11, look: 4.2, speed: (Math.PI * 2) / ORBIT_SECONDS }
  let orbit = Math.PI / 4 + 0.35
  let fitDistance = 31

  function targetShot(elapsed) {
    if (phase === 'results') return { radius: 10.5, height: HEIGHT + 3.4, look: HEIGHT - 0.2, speed: (Math.PI * 2) / 60 }
    if (phase === 'reveal') {
      // A lower, closer sweep that passes every side within the countdown.
      return { radius: fitDistance * 0.86, height: 7 + Math.sin(elapsed / 9) * 0.8, look: 4.4, speed: (Math.PI * 2) / revealSeconds }
    }
    return { radius: fitDistance, height: 11.5 + Math.sin(elapsed / 13) * 1.6, look: 4.2, speed: (Math.PI * 2) / ORBIT_SECONDS }
  }

  const lookAt = new THREE.Vector3()
  function moveCamera(seconds, elapsed) {
    if (reducedMotion) {
      // A fixed three-quarter view, or a still view of the summit at the end.
      const still = phase === 'results'
        ? { radius: 10.5, height: HEIGHT + 3.4, look: HEIGHT - 0.2 }
        : { radius: fitDistance, height: 12, look: 4.2 }
      Object.assign(shot, still)
      orbit = Math.PI / 4 + 0.35
    } else {
      const goal = targetShot(elapsed)
      const k = 1 - Math.exp(-seconds * 0.9)
      for (const key of ['radius', 'height', 'look', 'speed']) shot[key] = lerp(shot[key], goal[key], k)
      orbit += shot.speed * seconds
    }
    camera.position.set(Math.cos(orbit) * shot.radius, shot.height, Math.sin(orbit) * shot.radius)
    lookAt.set(0, shot.look, 0)
    camera.lookAt(lookAt)
    camera.updateMatrixWorld()
  }

  // ---------- frame loop ----------

  const outward = new THREE.Vector3()
  const summitSpot = new THREE.Vector3()
  const anchor = new THREE.Vector3()
  const toClimber = new THREE.Vector3()
  let frameCount = 0

  function placeClimbers(now, seconds) {
    for (const climber of climbers.values()) {
      const elapsed = now - climber.start - climber.delay
      const t = reducedMotion ? 1 : Math.min(1, Math.max(0, elapsed / TWEEN_MS))
      climber.shown = lerp(climber.from, climber.to, ease(t))
      const k = reducedMotion ? 1 : 1 - Math.exp(-seconds * 1.6)
      climber.summit = lerp(climber.summit, climber.summitTarget, k)
      const point = positionFor(angles.get(climber.id) ?? 0, climber.shown, scale)
      // Stand a little proud of the slope so the climber isn't buried in it.
      outward.set(Math.cos(point.angle), 0, Math.sin(point.angle)).multiplyScalar(0.22)
      anchor.set(point.x, point.y + 0.04, point.z).add(outward)
      if (climber.podium && climber.summit > 0.001) {
        anchor.lerp(podiumSpot(climber.podium, summitSpot), climber.summit)
        anchor.y += Math.sin(Math.PI * climber.summit) * 0.8 // a small hop up onto the top
      }
      climber.group.position.copy(anchor)
    }
  }

  // The podium stands in a row on the summit, facing the camera as it turns:
  // first place in the middle, a step forward, then the others either side.
  const right = new THREE.Vector3()
  const forward = new THREE.Vector3()
  function podiumSpot(podium, out) {
    right.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize()
    forward.set(camera.position.x, 0, camera.position.z).normalize()
    const order = [0, -1, 1, -2, 2, -3, 3][podium.spot] ?? 0
    const spacing = Math.min(1.3, 3.2 / Math.max(1, podium.count - 1))
    return out.copy(right).multiplyScalar(order * spacing)
      .addScaledVector(forward, podium.first ? 0.55 : 0.1)
      .setY(HEIGHT + (podium.first ? 0.3 : 0.12))
  }

  // Labels fade out while their climber is behind the peak.
  function checkOcclusion() {
    for (const climber of climbers.values()) {
      toClimber.copy(climber.group.position).setY(climber.group.position.y + 0.25).sub(camera.position)
      const distance = toClimber.length()
      raycaster.set(camera.position, toClimber.normalize())
      raycaster.far = distance - 0.45
      climber.hidden = raycaster.intersectObject(mountain, false).length ? 1 : 0
    }
  }

  function fadeLabels(seconds) {
    const k = reducedMotion ? 1 : 1 - Math.exp(-seconds * 8)
    for (const climber of climbers.values()) {
      const opacity = climber.icon.userData.opacity ?? 1
      climber.icon.material.opacity = opacity
      climber.fade = lerp(climber.fade ?? 1, 1 - climber.hidden, k)
      for (const sprite of [climber.name, climber.flag, climber.answer]) {
        sprite.material.opacity = climber.fade * (sprite === climber.name ? (climber.name.userData.opacity ?? 1) : 1)
      }
    }
  }

  let running = false
  let raf = null
  let last = performance.now()
  const began = last

  function frame() {
    raf = null
    if (!running) return
    try {
      const now = performance.now()
      const seconds = Math.min(0.1, (now - last) / 1_000)
      last = now
      moveCamera(seconds, (now - began) / 1_000)
      placeClimbers(now, seconds)
      if (frameCount++ % OCCLUSION_EVERY === 0) checkOcclusion()
      fadeLabels(seconds)
      if (!reducedMotion) placeClouds(seconds)
      renderer.render(scene, camera)
    } catch (error) {
      stop()
      onError(error)
      return
    }
    raf = requestAnimationFrame(frame)
  }

  function start() {
    if (running || document.hidden) return
    running = true
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }

  function stop() {
    running = false
    if (raf !== null) cancelAnimationFrame(raf)
    raf = null
  }

  // Pause while the tab is hidden; a backgrounded projector tab costs nothing.
  const onVisibility = () => (document.hidden ? stop() : start())
  document.addEventListener('visibilitychange', onVisibility)

  // Redraw the labels once the pixel font has loaded.
  document.fonts?.load(`22px ${TEXT_FONT}`).then(() => {
    for (const climber of climbers.values()) climber.name.userData.key = climber.answer.userData.key = null
    if (lastView) update(lastView)
  }).catch(() => {})

  function resize() {
    const width = Math.max(1, container.clientWidth)
    const height = Math.max(1, container.clientHeight)
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    // Keep the whole base in view on a narrow stage.
    fitDistance = Math.max(31, 44 / camera.aspect)
    pxToScale = (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2))) / height
    for (const climber of climbers.values()) {
      for (const sprite of [climber.icon, climber.name, climber.flag, climber.answer]) {
        const [w, h] = sprite.userData.px ?? [0, 0]
        sprite.scale.set(w * pxToScale, h * pxToScale, 1)
      }
    }
  }

  let lastView = null
  let disposed = false

  function dispose() {
    if (disposed) return
    disposed = true
    stop()
    document.removeEventListener('visibilitychange', onVisibility)
    for (const climber of [...climbers.values()]) removeClimber(climber)
    for (const thing of disposables) thing.dispose()
    pines.dispose()
    boulders.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    renderer.domElement.remove()
  }

  resize()
  setDaylight(0)
  moveCamera(0, 0)
  start()

  return {
    update(view) {
      lastView = view
      update(view)
      start()
    },
    resize,
    dispose,
  }
}

// Merge non-indexed geometries that share attributes (position, normal, color).
function mergeGeometries(geometries) {
  const names = Object.keys(geometries[0].attributes)
  const merged = new THREE.BufferGeometry()
  for (const name of names) {
    const itemSize = geometries[0].attributes[name].itemSize
    const total = geometries.reduce((sum, geometry) => sum + geometry.attributes[name].array.length, 0)
    const array = new Float32Array(total)
    let offset = 0
    for (const geometry of geometries) {
      array.set(geometry.attributes[name].array, offset)
      offset += geometry.attributes[name].array.length
    }
    merged.setAttribute(name, new THREE.BufferAttribute(array, itemSize))
  }
  return merged
}
