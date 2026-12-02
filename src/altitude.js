// The four altitude bands that both screens draw: the phone's 2D climbing
// scene (renderScene in room.js and scene.css) and the host's 3D mountain
// (host-scene.js). Keeping the thresholds here stops the two drifting apart.
// `ground` and `light` are the band's ground colours from scene.css
// (--ground-body and --ground-top), which the 3D mountain is painted with.

export const bands = [
  { id: 'meadow', from: 0, ground: '#5aa64a', light: '#8ed46b' },
  { id: 'rock', from: 500, ground: '#7d808b', light: '#a7a9b0' },
  { id: 'snow', from: 1_200, ground: '#e3eaf3', light: '#ffffff' },
  { id: 'summit', from: 2_000, ground: '#a9c1df', light: '#d3e1f2' },
]

// The band a number of metres falls in. Each band starts at its threshold.
export function bandFor(metres) {
  let found = bands[0]
  for (const band of bands) if (metres >= band.from) found = band
  return found
}
