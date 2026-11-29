export function largePack(count = 10_000) {
  let seed = 1337
  const answers = Array.from({ length: count }, (_, i) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return {
      id: `specimen-${i}`,
      name: `Specimen ${String(i).padStart(5, '0')}-${seed.toString(16).padStart(8, '0')}`,
      aliases: i % 10 === 0 ? [`Sample ${i}`] : [],
      tier: 'plankton',
    }
  })
  Object.assign(answers[0], { name: 'Moon Jelly', aliases: ['Moon', 'Moons'], tier: 'rare' })
  Object.assign(answers[1], { name: 'Crab' })
  Object.assign(answers[2], { name: 'Drab' })
  return {
    id: 'synthetic-benchmark',
    version: 1,
    prompts: [{ id: 'specimens', text: 'Name a catalog specimen', source: 'Synthetic test fixture', answers }],
  }
}
