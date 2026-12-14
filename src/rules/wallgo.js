import { rand } from "../shared.js"
/* ================= WALL GO II — luật dùng chung ================= */
export const WG_N = 7,
  WG_TURN_MS = 90000
export const wgKeyH = (r, c) => `H${r},${c}`,
  wgKeyV = (r, c) => `V${r},${c}`
export const WG_DIRS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
]
export function wgEdgeKey(r, c, dir) {
  if (dir === 0) return r === 0 ? null : wgKeyH(r, c)
  if (dir === 1) return r === WG_N - 1 ? null : wgKeyH(r + 1, c)
  if (dir === 2) return c === 0 ? null : wgKeyV(r, c)
  return c === WG_N - 1 ? null : wgKeyV(r, c + 1)
}
export function wgBlocked(walls, r, c, dir) {
  const k = wgEdgeKey(r, c, dir)
  return k === null || walls.has(k)
}
export function wgOccupied(pieces, exceptId) {
  const s = new Set()
  for (const p of pieces) {
    if (exceptId !== undefined && p.id === exceptId) continue
    s.add(`${p.pos[0]},${p.pos[1]}`)
  }
  return s
}
export function wgPathsFor(walls, piece, pieces, breaksLeft) {
  const occupied = wgOccupied(pieces, piece.id)
  const [sr, sc] = piece.pos
  const out = []
  const seen = new Set()
  const push = (cells, breakWall) => {
    const key = cells.map(([r, c]) => `${r},${c}`).join("|") + "#" + (breakWall ?? "")
    if (seen.has(key)) return
    seen.add(key)
    out.push({ cells, breakWall })
  }
  const step = (r, c, dir, breakWall) => {
    const key = wgEdgeKey(r, c, dir)
    if (key === null) return null
    const nr = r + WG_DIRS[dir][0],
      nc = c + WG_DIRS[dir][1]
    if (occupied.has(`${nr},${nc}`)) return null
    if (walls.has(key)) {
      if (breakWall !== null || breaksLeft <= 0) return null
      return { nr, nc, breakWall: key }
    }
    return { nr, nc, breakWall }
  }
  const start = [sr, sc]
  for (let d = 0; d < 4; d++) {
    const s1 = step(sr, sc, d, null)
    if (!s1) continue
    const mid = [s1.nr, s1.nc]
    push([start, mid], s1.breakWall)
    if (piece.kind === "square") {
      const s2 = step(s1.nr, s1.nc, d, s1.breakWall)
      if (s2) push([start, mid, [s2.nr, s2.nc]], s2.breakWall)
    } else {
      const perp = d < 2 ? [2, 3] : [0, 1]
      for (const d2 of perp) {
        const s2 = step(s1.nr, s1.nc, d2, s1.breakWall)
        if (s2) push([start, mid, [s2.nr, s2.nc]], s2.breakWall)
      }
    }
  }
  return out
}
export function wgParseWall(w) {
  const [r, c] = w.slice(1).split(",").map(Number)
  return { horiz: w[0] === "H", r, c }
}
export function wgWallOptions(walls, pos) {
  const [r, c] = pos
  const out = []
  if (r > 0 && !walls.has(wgKeyH(r, c))) out.push(wgKeyH(r, c))
  if (r < WG_N - 1 && !walls.has(wgKeyH(r + 1, c))) out.push(wgKeyH(r + 1, c))
  if (c > 0 && !walls.has(wgKeyV(r, c))) out.push(wgKeyV(r, c))
  if (c < WG_N - 1 && !walls.has(wgKeyV(r, c + 1))) out.push(wgKeyV(r, c + 1))
  return out
}
export function wgLegalTurns(walls, pieces, owner, breaksLeft) {
  const out = []
  for (const piece of pieces) {
    if (piece.owner !== owner) continue
    for (const path of wgPathsFor(walls, piece, pieces, breaksLeft)) {
      const w2 = new Set(walls)
      if (path.breakWall) w2.delete(path.breakWall)
      for (const wall of wgWallOptions(w2, path.cells[path.cells.length - 1]))
        out.push({ pieceId: piece.id, pieceIdx: pieces.indexOf(piece), path, wall })
    }
  }
  return out
}
export const wgHasLegalTurn = (walls, pieces, owner, b) =>
  pieces.some((piece) => piece.owner === owner && wgPathsFor(walls, piece, pieces, b).length > 0)
export function wgRandomTurn(walls, pieces, owner, breaksLeft) {
  const turns = wgLegalTurns(walls, pieces, owner, breaksLeft)
  if (!turns.length) return null
  const keep = turns.filter((t) => !t.path.breakWall)
  const pool = keep.length ? keep : turns
  return pool[rand(pool.length)]
}
export function wgRegions(walls, pieces) {
  const seen = Array.from({ length: WG_N }, () => Array(WG_N).fill(-1))
  const ownerAt = new Map()
  for (const p of pieces) ownerAt.set(`${p.pos[0]},${p.pos[1]}`, p.owner)
  const regs = []
  for (let r = 0; r < WG_N; r++)
    for (let c = 0; c < WG_N; c++) {
      if (seen[r][c] !== -1) continue
      const id = regs.length
      const cells = []
      const owners = new Set()
      const stack = [[r, c]]
      seen[r][c] = id
      while (stack.length) {
        const cur = stack.pop()
        cells.push(cur)
        const ow = ownerAt.get(`${cur[0]},${cur[1]}`)
        if (ow !== undefined) owners.add(ow)
        WG_DIRS.forEach(([dr, dc], d) => {
          const nr = cur[0] + dr,
            nc = cur[1] + dc
          if (nr < 0 || nc < 0 || nr >= WG_N || nc >= WG_N) return
          if (seen[nr][nc] !== -1) return
          if (wgBlocked(walls, cur[0], cur[1], d)) return
          seen[nr][nc] = id
          stack.push([nr, nc])
        })
      }
      regs.push({ cells, owners: [...owners] })
    }
  return regs
}
export function wgTerritory(walls, pieces, n) {
  const totals = Array(n).fill(0),
    largest = Array(n).fill(0)
  let neutral = 0
  for (const reg of wgRegions(walls, pieces)) {
    if (reg.owners.length === 1) {
      const o = reg.owners[0]
      totals[o] += reg.cells.length
      largest[o] = Math.max(largest[o], reg.cells.length)
    } else neutral += reg.cells.length
  }
  return { totals, largest, neutral }
}
export const wgPartitioned = (walls, pieces) =>
  wgRegions(walls, pieces).every((reg) => reg.owners.length <= 1)
export function wgWinners(totals, largest) {
  let best = -1
  for (let i = 0; i < totals.length; i++)
    if (best === -1 || totals[i] > totals[best] || (totals[i] === totals[best] && largest[i] > largest[best]))
      best = i
  if (best === -1) return []
  return totals
    .map((t, i) => (t === totals[best] && largest[i] === largest[best] ? i : -1))
    .filter((i) => i >= 0)
}
export const WG_PLACE_ORDER_2 = [0, 1, 1, 0],
  WG_PLACE_ORDER_3 = [0, 1, 2, 2, 1, 0]
export function wgInitialPieces2P() {
  return [
    { id: "p0-circle-1", owner: 0, kind: "circle", pos: [1, 1] },
    { id: "p0-circle-2", owner: 0, kind: "circle", pos: [5, 5] },
    { id: "p1-circle-1", owner: 1, kind: "circle", pos: [1, 5] },
    { id: "p1-circle-2", owner: 1, kind: "circle", pos: [5, 1] },
  ]
}
export const wgBreaksFor = (n) => (n === 3 ? 1 : 0)
export function wgRemainingKinds(pieces, owner, n) {
  const need = n === 3 ? ["circle", "square"] : ["square", "square"]
  const rem = [...need]
  for (const p of pieces) {
    if (p.owner !== owner) continue
    const i = rem.indexOf(p.kind)
    if (i >= 0) rem.splice(i, 1)
  }
  return rem
}
export function wgMakePieceId(owner, kind, pieces) {
  return `p${owner}-${kind}-${pieces.filter((p) => p.owner === owner && p.kind === kind).length + 1}`
}
export const wgCellName = (r, c) => `${"ABCDEFG"[c]}${r + 1}`
