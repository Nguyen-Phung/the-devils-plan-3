import {
  CL_BOARD_DEFS,
  CL_MIN_PATH,
  CL_SYMS,
  clBlockedSet,
  clKey,
  clPairCells,
  clStockLeft,
} from "../rules/colorlink.js"
import { rand, shuffle } from "../shared.js"
// Backtrack across pairs, including the choice of each missing endpoint.
// A node cutoff is unknown, never evidence that the challenger is right.
export function solve(def, pieces, budget = 10000) {
  const pairs = Object.entries(clPairCells(pieces)).sort((a, b) => b[1].length - a[1].length)
  const n = def.rows * def.cols,
    pos = ([r, c]) => r * def.cols + c,
    coord = (k) => [Math.floor(k / def.cols), k % def.cols]
  const free = n - def.blocked.length
  if (pairs.length * CL_MIN_PATH > free) return { status: "impossible", nodes: 0 }
  const used = new Uint8Array(n)
  for (const p of def.blocked) used[pos(p)] = 1
  for (const pair of Object.values(clPairCells(pieces))) for (const p of pair) used[pos(p)] = 1
  const adj = Array.from({ length: n }, (_, k) =>
    [
      k - def.cols,
      k + def.cols,
      ...(k % def.cols ? [k - 1] : []),
      ...((k + 1) % def.cols ? [k + 1] : []),
    ].filter((v) => v >= 0 && v < n),
  )
  const paths = {},
    extras = []
  let nodes = 0
  function connect(i, space) {
    if (i === pairs.length) return true
    const [sym, [start, end]] = pairs[i],
      target = end ? pos(end) : -1
    const path = [pos(start)]
    const maxLen = space - (pairs.length - i - 1) * CL_MIN_PATH
    const dist = (k) =>
      end ? Math.abs(Math.floor(k / def.cols) - end[0]) + Math.abs((k % def.cols) - end[1]) : 0
    function walk(k) {
      if (++nodes > budget) return false
      if (path.length >= CL_MIN_PATH && (target < 0 || k === target)) {
        if (connect(i + 1, space - path.length)) {
          paths[sym] = path.map(coord)
          if (!end) {
            const [r, c] = coord(k)
            extras.push({ type: "clAddPiece", r, c, sym })
          }
          return true
        }
      }
      if (k === target || path.length + dist(k) > maxLen || path.length >= maxLen) return false
      let choices = adj[k].filter((v) => !used[v] || (v === target && path.length + 1 >= CL_MIN_PATH))
      if (end) choices.sort((a, b) => dist(a) - dist(b))
      for (const v of choices) {
        if (nodes > budget) break
        if (v !== target) used[v] = 1
        path.push(v)
        if (walk(v)) return true
        path.pop()
        if (v !== target) used[v] = 0
      }
      return false
    }
    return walk(path[0])
  }
  return connect(0, free)
    ? { status: "solved", paths, extras, nodes }
    : { status: nodes > budget ? "timeout" : "impossible", nodes }
}
export function colorBot(s, i, level) {
  const def = CL_BOARD_DEFS[s.clBoardIdx],
    pieces = s.clPieces
  const budget = [40, 100, 350, 1300, 6000][level]
  if (s.clPhase === "roundEnd") return { type: "clNext" }
  if (s.clPhase === "choose" && i === s.clChooser) return { type: "clChoose", value: level > 1 ? 0 : rand(2) }
  if (s.clPhase === "prove" && s.clProver === i) {
    const solution = solve(def, { ...pieces, ...s.clProofPieces }, budget * 3)
    if (solution.status !== "solved") return { type: "clConcede", reason: solution.status }
    return [...solution.extras, { type: "clPaths", proofPaths: solution.paths }, { type: "clSubmitProof" }]
  }
  if (s.clPhase !== "place" || s.clTurnIdx !== i) return
  if (s.clTurnCount > 0) {
    if (level <= 1) {
      if (Math.random() < 0.18) return { type: "clChallenge" }
    } else {
      const result = solve(def, pieces, budget)
      if (result.status === "impossible" || (result.status === "timeout" && s.clTurnCount >= 4))
        return { type: "clChallenge" }
    }
  }
  const empty = [],
    blocked = clBlockedSet(def)
  for (let r = 0; r < def.rows; r++)
    for (let c = 0; c < def.cols; c++)
      if (!pieces[clKey(r, c)] && !blocked.has(clKey(r, c))) empty.push({ r, c })
  const stock = clStockLeft(pieces)
  let placements
  for (let j = 0; j < [1, 1, 1, 2, 4][level]; j++) {
    const syms = shuffle(CL_SYMS.filter((s) => stock[s] > 0))
    if (level >= 2) syms.sort((a, b) => stock[a] - stock[b])
    placements = shuffle(empty)
      .slice(0, s.clTurnCount ? 2 : 1)
      .map((p, k) => ({ ...p, sym: syms[k] }))
    if (level <= 2) break
    const test = { ...pieces }
    for (const p of placements) test[clKey(p.r, p.c)] = p.sym
    if (solve(def, test, budget).status === "solved") break
  }
  return { type: "clPlace", placements }
}
