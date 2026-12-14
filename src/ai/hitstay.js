import { HS_DECK_SPEC, hsHandSum } from "../rules/hitstay.js"
import { rand } from "../shared.js"
// Only own cards and exposed values are known. Estimate showdown equity against
// sampled hidden pairs, without replacement. Hit uses the actual unseen distribution.
export function hitBot(s, pid, level) {
  const me = s.hsPlayers[pid]
  if (s.phase === "roundEnd") return { type: "next" }
  if (me.out || me.folded) return
  if (s.phase === "reveal")
    return me.publicIdx < 0
      ? {
          type: "reveal",
          piece: level < 2 ? rand(3) : me.hand.reduce((idx, c, j) => (c.v < me.hand[idx].v ? j : idx), 0),
        }
      : null
  if (s.order[s.turnIdx] !== pid) return
  const sum = hsHandSum(me.hand),
    limit = s.limit,
    call = s.currentBet - me.betRound
  if (!level) {
    if (s.phase === "hitstay") return { type: rand(2) ? "hit" : "stay" }
    const options = [{ type: call ? "call" : "check" }, { type: "fold" }]
    if (s.betCap > s.currentBet)
      options.push({ type: "raise", amount: s.currentBet + 1 + rand(s.betCap - s.currentBet) })
    return options[rand(options.length)]
  }
  const unseen = HS_DECK_SPEC.flatMap(([v, n]) => Array(n).fill(v))
  for (const p of Object.values(s.hsPlayers))
    for (const { v } of p.hand) if (v !== null) unseen.splice(unseen.indexOf(v), 1)
  if (s.phase === "hitstay") {
    const utility = (x) => (x > limit ? 0 : x)
    const ev = unseen.reduce((a, v) => a + utility(sum + v), 0) / unseen.length
    const hit =
      level === 1
        ? sum < limit - 5
        : sum > limit
          ? unseen.includes(-1)
          : ev > utility(sum) + (level === 2 ? 0.5 : 0)
    return { type: hit ? "hit" : "stay" }
  }
  let equity = 0
  const trials = [0, 0, 6, 20, 64][level]
  const opponents = Object.entries(s.hsPlayers)
    .filter(([id, p]) => id !== pid && !p.folded && !p.out)
    .map(([, p]) => hsHandSum(p.hand))
  for (let n = 0; n < trials; n++) {
    const deck = unseen.slice()
    let share = 1
    for (const other of opponents) {
      const total = other + deck.splice(rand(deck.length), 1)[0] + deck.splice(rand(deck.length), 1)[0]
      if (total <= limit && (sum > limit || total > sum)) {
        share = 0
        break
      }
      if (total === sum || (total > limit && sum > limit)) share++
    }
    if (share) equity += 1 / share
  }
  equity = trials ? equity / trials : 0.45
  if (call && equity * (s.pot + call) < call * (1 + 0.3 / level)) return { type: "fold" }
  if (s.betCap > s.currentBet && equity > 0.6 && s.currentBet < s.pot / 2 && sum <= limit)
    return {
      type: "raise",
      amount: Math.min(s.betCap, s.currentBet + Math.max(1, Math.round((s.pot * equity * level) / 6))),
    }
  return { type: call ? "call" : "check" }
}
