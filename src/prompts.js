export const tiers = {
  plankton: { label: 'Base camp', points: 10 },
  schooler: { label: 'Ridge', points: 30 },
  rare: { label: 'Summit', points: 60 },
  'deep-cut': { label: 'First ascent', points: 85 },
}

export const prompts = [
  {
    text: 'Name a planet in our solar system',
    source: 'https://science.nasa.gov/solar-system/planets/',
    answers: [
      { name: 'Earth', aliases: [], tier: 'plankton' },
      { name: 'Mars', aliases: [], tier: 'plankton' },
      { name: 'Jupiter', aliases: [], tier: 'plankton' },
      { name: 'Mercury', aliases: [], tier: 'schooler' },
      { name: 'Venus', aliases: [], tier: 'schooler' },
      { name: 'Saturn', aliases: [], tier: 'schooler' },
      { name: 'Uranus', aliases: [], tier: 'rare' },
      { name: 'Neptune', aliases: [], tier: 'deep-cut' },
    ],
  },
  {
    text: 'Name one of Earth’s five oceans',
    source: 'https://oceanservice.noaa.gov/facts/howmanyoceans.html',
    answers: [
      { name: 'Atlantic', aliases: ['Atlantic Ocean'], tier: 'plankton' },
      { name: 'Pacific', aliases: ['Pacific Ocean'], tier: 'plankton' },
      { name: 'Indian', aliases: ['Indian Ocean'], tier: 'schooler' },
      { name: 'Arctic', aliases: ['Arctic Ocean'], tier: 'schooler' },
      { name: 'Southern', aliases: ['Southern Ocean', 'Antarctic', 'Antarctic Ocean'], tier: 'rare' },
    ],
  },
  {
    text: 'Name one of the five Great Lakes',
    source: 'https://apps.glerl.noaa.gov/coastwatch/webdata/statistic/physical.html',
    answers: [
      { name: 'Superior', aliases: ['Lake Superior'], tier: 'plankton' },
      { name: 'Michigan', aliases: ['Lake Michigan'], tier: 'plankton' },
      { name: 'Erie', aliases: ['Lake Erie'], tier: 'schooler' },
      { name: 'Ontario', aliases: ['Lake Ontario'], tier: 'schooler' },
      { name: 'Huron', aliases: ['Lake Huron'], tier: 'rare' },
    ],
  },
]
