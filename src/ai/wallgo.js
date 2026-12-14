import { WG_DIRS, wgEdgeKey, wgLegalTurns, wgRemainingKinds, wgWallOptions } from "../rules/wallgo.js"
import { shuffle } from "../shared.js"
// Estimate control with a multi-source flood from each side. Unreachable and tied
// cells remain neutral. The branching factor determines the width of the reply beam.
const neighbors = Array.from({ length: 49 }, (_, i) => {
  const r = Math.floor(i / 7),
    c = i % 7
  return WG_DIRS.flatMap(([dr, dc], d) => {
    const key = wgEdgeKey(r, c, d)
    return key ? [[i + 7 * dr + dc, key]] : []
  })
})
const cell = ([r, c]) => r * 7 + c
function evaluate(walls, pieces, side) {
  const diff = new Int8Array(49),
    q = new Uint8Array(49)
  for (const mine of [true, false]) {
    const d = new Uint8Array(49).fill(60)
    let n = 0
    for (const p of pieces)
      if ((p.owner === side) === mine) {
        let i = cell(p.pos)
        d[i] = 0
        q[n++] = i
      }
    for (let j = 0; j < n; j++) {
      const u = q[j]
      for (const [v, key] of neighbors[u])
        if (d[v] === 60 && !walls.has(key)) {
          d[v] = d[u] + 1
          q[n++] = v
        }
    }
    for (let i = 0; i < 49; i++) diff[i] += mine ? -d[i] : d[i]
  }
  return diff.reduce((s, x) => s + Math.sign(x) * (Math.abs(x) > 48 ? 5 : 1), 0)
}
function after(walls, pieces, t) {
  const next = new Set(walls),
    ps = pieces.slice()
  if (t.path.breakWall) next.delete(t.path.breakWall)
  next.add(t.wall)
  ps[t.pieceIdx] = { ...ps[t.pieceIdx], pos: t.path.cells.at(-1) }
  return [next, ps]
}
export function wallBot(s, i, level) {
  if (s.turnIdx !== i) return
  const walls = new Set(s.walls)
  if (s.phase === "place") {
    const free = shuffle(Array.from({ length: 49 }, (_, i) => [Math.floor(i / 7), i % 7])).filter(
      (p) => !s.pieces.some((q) => cell(q.pos) === cell(p)),
    )
    if (level > 1)
      free.sort(([a, b], [c, d]) => Math.abs(a - 3) + Math.abs(b - 3) - Math.abs(c - 3) - Math.abs(d - 3))
    const [r, c] = free[0]
    return { type: "place", r, c, kind: wgRemainingKinds(s.pieces, i, s.order.length)[0] }
  }
  if (s.phase === "wall") return { type: "wall", wall: wgWallOptions(walls, s.pieces[s.movedPiece].pos)[0] }
  const moves = shuffle(wgLegalTurns(walls, s.pieces, i, s.breaks[i]))
  const width = [1, 3, 9, 18, 32][level] + (level >= 3 && s.walls.length > 40 ? 8 : 0)
  const beam = moves
    .slice(0, width)
    .map((t) => {
      const [w, ps] = after(walls, s.pieces, t)
      const [r, c] = ps[t.pieceIdx].pos
      const score =
        level < 2 ? -Math.abs(3 - r) - Math.abs(3 - c) : evaluate(w, ps, i) - (t.path.breakWall ? 1 : 0)
      return { w, ps, score, t }
    })
    .sort((a, b) => b.score - a.score)
  if (level >= 3) {
    const enemy = (i + 1) % s.order.length
    const shortlist = beam.slice(0, level === 4 ? 5 : 2)
    for (const m of shortlist) {
      const responses = shuffle(wgLegalTurns(m.w, m.ps, enemy, s.breaks[enemy])).slice(
        0,
        level === 4 ? 10 : 4,
      )
      const worst = Math.min(m.score, ...responses.map((t) => evaluate(...after(m.w, m.ps, t), i)))
      m.score = 0.4 * m.score + 0.6 * worst
    }
    beam[0] = shortlist.sort((a, b) => b.score - a.score)[0]
  }
  const t = beam[0].t
  return [
    { type: "move", piece: t.pieceIdx, path: t.path.cells },
    { type: "wall", wall: t.wall },
  ]
}
