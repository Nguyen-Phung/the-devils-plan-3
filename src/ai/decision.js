import { EQ_SECRET_POOL, EQ_SYMBOLS, eqFeedback, eqGenSecret } from "../rules/equation.js"
import { HW_BANK, HW_BANK_MAP, hwLeaks, hwScore } from "../rules/hiddenword.js"
import { colorBot } from "./colorlink.js"
import { hitBot } from "./hitstay.js"
import { rand, shuffle } from "../shared.js"
import { wallBot } from "./wallgo.js"
const pick = (a) => a[rand(a.length)]
function equationBot(s, pid, level) {
  if (s.eqPhase === "create") return !s.eqCreated[pid] ? { type: "eqSecret", syms: eqGenSecret() } : null
  if (s.eqSubmitted[pid]) return
  const history = s.guesses[pid].filter((g) => !g.timeout)
  let pool = EQ_SECRET_POOL
  if (level)
    pool = pool.filter((sec) =>
      history
        .slice(0, level === 1 ? 1 : history.length)
        .every((g) => eqFeedback(g.syms, sec).join("") === g.fb.join("")),
    )
  let syms = pick(pool)
  if (level >= 3 && pool.length > 1) {
    // Prefer probes that split the candidate set into small feedback buckets.
    const targets = pool.slice(0, level === 4 ? 48 : 16)
    let best = Infinity
    for (const probe of shuffle(pool).slice(0, level === 4 ? 12 : 5)) {
      const bins = new Map()
      let cost = 0
      for (const target of targets) {
        const key = eqFeedback(probe, target).join("")
        const size = bins.get(key) || 0
        cost += 2 * size + 1
        bins.set(key, size + 1)
      }
      if (cost < best) {
        best = cost
        syms = probe
      }
    }
  }
  if (!syms || (level === 1 && history.length > 2)) {
    // A hand-made secret need not be in the pool. Retain greens and systematically
    // test every remaining symbol at each unresolved position (guesses are probes).
    syms = Array.from(
      { length: 9 },
      (_, i) =>
        history.find((g) => g.fb[i] === "g")?.syms[i] ?? EQ_SYMBOLS[(history.length + i) % EQ_SYMBOLS.length],
    )
  }
  return { type: "eqGuess", syms }
}
function wordBot(s, pid, level) {
  if (s.hwPhase === "pick" && !s.hwMyPick)
    return { type: "hwPick", word: pick(s.hwMyEnvelope.filter((w) => !s.hwUsedWords[pid].includes(w))) }
  if (s.hwPhase === "hint" && s.hwMySecret) {
    const word = s.hwMySecret
    const safe = HW_BANK_MAP[word].assoc
      .filter(([w]) => !hwLeaks(word, w) && !s.hwBatchHints.includes(w))
      .sort((a, b) => a[1] - b[1])
    if (s.hwBatchHints.length >= Math.max(1, 4 - level) || (!safe.length && s.hwBatchHints.length))
      return { type: "hwEndHints" }
    return { type: "hwHint", word: (level > 1 ? safe[0] : pick(safe))?.[0] || "một điều quen thuộc" }
  }
  if (s.hwPhase === "guess" && !s.hwMySecret && !s.hwSubmitted[pid]) {
    const hints = s.hwHints.slice(-[1, 1, 2, 4, 30][level])
    const pool = HW_BANK.map((x) => x.word).filter((w) => !s.hwRevealed.some((g) => g.answers.includes(w)))
    const rank = shuffle(pool)
      .map((w) => ({
        w,
        score: hints.reduce((sum, h) => {
          const score = hwScore(w, h.word)
          return sum + score + (level > 2 && h.pct != null ? 30 - Math.abs(h.pct - score) : 0)
        }, 0),
      }))
      .sort((a, b) => b.score - a.score)
    return { type: "hwGuess", words: [pick(rank.slice(0, [99, 8, 4, 2, 1][level])).w] }
  }
}
export function decide(s, pid, level) {
  if (s.finished) return []
  const i = s.order.indexOf(pid)
  let action
  switch (s.kind) {
    case "wallgo":
      action = wallBot(s, i, level)
      break
    case "colorlink":
      action = colorBot(s, i, level)
      break
    case "hitstay":
      action = hitBot(s, pid, level)
      break
    case "equation":
      action = equationBot(s, pid, level)
      break
    case "hiddenword":
      action = wordBot(s, pid, level)
      break
    case "cubes": {
      if (s.answers[s.round]?.[pid]) break
      const columns = s.stacks[s.round - 1].heights.flat()
      // Count perceived columns. A second pass reduces missed columns on hard.
      const value =
        level === 0
          ? rand(50)
          : columns.reduce((a, h) => a + (Math.random() < [0, 0.18, 0.07, 0.025, 0][level] ? 0 : h), 0)
      action = { type: "answer", value }
      break
    }
  }
  return !action ? [] : Array.isArray(action) ? action : [action]
}
