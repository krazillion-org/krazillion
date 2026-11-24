export const tiers = {
  common: { label: 'Common', points: 10 },
  unusual: { label: 'Unusual', points: 30 },
  rare: { label: 'Rare', points: 60 },
}

export const prompts = [
  {
    text: 'Which of the eight planets in our solar system will you log?',
    source: 'https://science.nasa.gov/solar-system/planets/',
    answers: [
      { name: 'Earth', aliases: [], tier: 'common' },
      { name: 'Mars', aliases: [], tier: 'common' },
      { name: 'Jupiter', aliases: [], tier: 'common' },
      { name: 'Mercury', aliases: [], tier: 'unusual' },
      { name: 'Venus', aliases: [], tier: 'unusual' },
      { name: 'Saturn', aliases: [], tier: 'unusual' },
      { name: 'Uranus', aliases: [], tier: 'rare' },
      { name: 'Neptune', aliases: [], tier: 'rare' },
    ],
  },
  {
    text: 'Which of Earth’s five named oceans will you chart?',
    source: 'https://oceanservice.noaa.gov/facts/howmanyoceans.html',
    answers: [
      { name: 'Atlantic', aliases: ['Atlantic Ocean'], tier: 'common' },
      { name: 'Pacific', aliases: ['Pacific Ocean'], tier: 'common' },
      { name: 'Indian', aliases: ['Indian Ocean'], tier: 'unusual' },
      { name: 'Arctic', aliases: ['Arctic Ocean'], tier: 'unusual' },
      { name: 'Southern', aliases: ['Southern Ocean', 'Antarctic', 'Antarctic Ocean'], tier: 'rare' },
    ],
  },
  {
    text: 'Pick one of North America’s five Great Lakes for your log.',
    source: 'https://apps.glerl.noaa.gov/coastwatch/webdata/statistic/physical.html',
    answers: [
      { name: 'Superior', aliases: ['Lake Superior'], tier: 'common' },
      { name: 'Michigan', aliases: ['Lake Michigan'], tier: 'common' },
      { name: 'Erie', aliases: ['Lake Erie'], tier: 'unusual' },
      { name: 'Ontario', aliases: ['Lake Ontario'], tier: 'unusual' },
      { name: 'Huron', aliases: ['Lake Huron'], tier: 'rare' },
    ],
  },
]
