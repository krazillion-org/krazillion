// Water creatures a player can pick in the lobby. Each one can be taken by
// only one player per room, so this list also caps how many players a room
// can hold (32, above the 30-player class demo). Shared by the room server,
// which rejects anything else, and the join screen.
export const creatures = [
  '🐙', '🦑', '🦐', '🦞', '🦀', '🐡', '🐠', '🐟',
  '🐬', '🐳', '🐋', '🦈', '🦭', '🐢', '🪼', '🐚',
  '🦪', '🦦', '🐧', '🐊', '🐸', '🦆', '🦢', '🦩',
  '🐌', '🐉', '🦕', '🧜', '🦛', '🦫', '🐍', '🪸',
]
