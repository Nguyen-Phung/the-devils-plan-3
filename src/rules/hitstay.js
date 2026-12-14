import { rand, shuffle } from "../shared.js"
/* ================= HIT, STAY — bộ bài + so bài ================= */
export const HS_DECK_SPEC = [
  [-1, 7],
  [1, 7],
  [2, 6],
  [3, 5],
  [4, 4],
  [5, 3],
  [6, 2],
  [7, 1],
]
export const HS_START_CHIPS = 30
export function hsBuildDeck() {
  const deck = []
  for (const [v, n] of HS_DECK_SPEC) for (let i = 1; i <= n; i++) deck.push({ id: `v${v}_${i}`, v })
  return shuffle(deck)
}
export const hsHandSum = (hand) => hand.reduce((a, c) => a + c.v, 0)
export const hsAnteForRound = (round) => Math.max(1, Math.ceil(round / 10))
export const hsRollLimit = () => 5 + rand(8)
export function hsShowdownWinners(entries, limit) {
  if (!entries.length) return []
  if (entries.length === 1) return [entries[0].idx]
  const valid = entries.filter((e) => e.sum <= limit)
  if (!valid.length) return entries.map((e) => e.idx)
  const bestSum = Math.max(...valid.map((e) => e.sum))
  const top = valid.filter((e) => e.sum === bestSum)
  const bestCount = Math.max(...top.map((e) => e.count))
  return top.filter((e) => e.count === bestCount).map((e) => e.idx)
}
export function hsSplitPot(pot, winners, dealerIdx, seats) {
  const out = new Map()
  for (const w of winners) out.set(w, 0)
  if (!winners.length || pot <= 0) return out
  const share = Math.floor(pot / winners.length)
  let rem = pot - share * winners.length
  for (const w of winners) out.set(w, share)
  const ordered = [...winners].sort(
    (a, b) => ((a - dealerIdx + seats) % seats) - ((b - dealerIdx + seats) % seats),
  )
  for (const w of ordered) {
    if (rem <= 0) break
    out.set(w, out.get(w) + 1)
    rem--
  }
  return out
}
