import { randomInt } from 'node:crypto'

// Draw `count` rounds from `pool` at random, for variety:
// - never the same prompt twice;
// - at most one prompt per family (so not two "films by director" prompts)
//   until every family in the pool has been used;
// - topics spread evenly: a topic repeats only when no less-used topic is left.
// Built-in prompts have no family or topic, so each counts as its own and the
// draw is a plain random sample. `pick(n)` returns an integer in [0, n).
export function drawRounds(pool, count, pick = randomInt) {
  const remaining = [...pool]
  for (let i = remaining.length - 1; i > 0; i -= 1) {
    const j = pick(i + 1)
    ;[remaining[i], remaining[j]] = [remaining[j], remaining[i]]
  }
  const familyOf = (round) => round.family ?? round.id
  const topicOf = (round) => round.topic ?? round.id
  const families = new Set()
  const topics = new Map()
  const chosen = []
  while (chosen.length < count && remaining.length) {
    // A used family outweighs any topic count; ties keep the shuffled order.
    let best = 0
    let bestCost = Infinity
    remaining.forEach((round, index) => {
      const cost = (families.has(familyOf(round)) ? pool.length : 0) + (topics.get(topicOf(round)) ?? 0)
      if (cost < bestCost) [best, bestCost] = [index, cost]
    })
    const [round] = remaining.splice(best, 1)
    chosen.push(round)
    families.add(familyOf(round))
    topics.set(topicOf(round), (topics.get(topicOf(round)) ?? 0) + 1)
  }
  return chosen
}
