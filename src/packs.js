// Prompt packs the room server can run. `fixture` is the three-round Starter
// pack the one-laptop proof uses. `classroom` keeps those three
// rounds and adds four more for the seven-round class demo.
//
// The four classroom additions are PROPOSED: Milan and Claude drafted them on
// 2026-11-26, and the team must still approve the prompts, aliases and tiers
// (see docs/project-brief.md, decision log). Each source names the full set.

import { prompts } from './prompts.js'

export const classroomAdditions = [
  {
    text: 'Name one of the seven continents',
    source: 'https://education.nationalgeographic.org/resource/Continent/',
    answers: [
      { name: 'Asia', aliases: [], tier: 'plankton' },
      { name: 'Africa', aliases: [], tier: 'plankton' },
      { name: 'Europe', aliases: [], tier: 'plankton' },
      { name: 'North America', aliases: [], tier: 'schooler' },
      { name: 'South America', aliases: [], tier: 'schooler' },
      { name: 'Australia', aliases: ['Oceania', 'Australia/Oceania'], tier: 'schooler' },
      { name: 'Antarctica', aliases: [], tier: 'rare' },
    ],
  },
  {
    text: 'Name a piece in a standard chess set',
    source: 'https://handbook.fide.com/chapter/E012023',
    answers: [
      { name: 'King', aliases: [], tier: 'plankton' },
      { name: 'Queen', aliases: [], tier: 'plankton' },
      { name: 'Pawn', aliases: [], tier: 'plankton' },
      { name: 'Knight', aliases: ['Horse'], tier: 'schooler' },
      { name: 'Bishop', aliases: [], tier: 'schooler' },
      { name: 'Rook', aliases: ['Castle'], tier: 'rare' },
    ],
  },
  {
    text: 'Name a noble gas',
    // Group 18. The source includes oganesson only "in some cases"; it is
    // accepted here as the rarest tier, First ascent (`deep-cut`).
    source: 'https://en.wikipedia.org/wiki/Noble_gas',
    answers: [
      { name: 'Helium', aliases: [], tier: 'plankton' },
      { name: 'Neon', aliases: [], tier: 'plankton' },
      { name: 'Argon', aliases: [], tier: 'schooler' },
      { name: 'Krypton', aliases: [], tier: 'rare' },
      { name: 'Xenon', aliases: [], tier: 'rare' },
      { name: 'Radon', aliases: [], tier: 'rare' },
      { name: 'Oganesson', aliases: [], tier: 'deep-cut' },
    ],
  },
  {
    text: 'Name a US state that borders Canada',
    // Thirteen states, including Ohio and Pennsylvania, whose border with
    // Ontario runs through Lake Erie.
    source: 'https://en.wikipedia.org/wiki/Canada%E2%80%93United_States_border',
    answers: [
      { name: 'Alaska', aliases: [], tier: 'plankton' },
      { name: 'Washington', aliases: ['Washington State'], tier: 'plankton' },
      { name: 'New York', aliases: ['New York State'], tier: 'plankton' },
      { name: 'Michigan', aliases: [], tier: 'plankton' },
      { name: 'Montana', aliases: [], tier: 'schooler' },
      { name: 'Minnesota', aliases: [], tier: 'schooler' },
      { name: 'Maine', aliases: [], tier: 'schooler' },
      { name: 'North Dakota', aliases: [], tier: 'schooler' },
      { name: 'Vermont', aliases: [], tier: 'schooler' },
      { name: 'Idaho', aliases: [], tier: 'rare' },
      { name: 'New Hampshire', aliases: [], tier: 'rare' },
      { name: 'Ohio', aliases: [], tier: 'deep-cut' },
      { name: 'Pennsylvania', aliases: [], tier: 'deep-cut' },
    ],
  },
]

export const packs = {
  fixture: prompts,
  classroom: [...prompts, ...classroomAdditions],
}
