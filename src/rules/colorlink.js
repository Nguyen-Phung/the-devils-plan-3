/* ================= COLOR LINK — bàn + kiểm chứng ================= */
export const CL_SYMS = "ABCDEFGHIJKLMN".split("")
export const CL_MIN_PATH = 6,
  CL_WIN_SCORE = 3,
  CL_MAX_ROUNDS = 5
export const CL_COLOR_MAP = {
  A: ["#e74c3c", "#fff"],
  B: ["#3f8cff", "#fff"],
  C: ["#2ecc71", "#fff"],
  D: ["#f5c542", "#231a04"],
  E: ["#a06cd5", "#fff"],
  F: ["#ff8c42", "#231a04"],
  G: ["#fd79a8", "#231a04"],
  H: ["#1abc9c", "#fff"],
  I: ["#dfe6e9", "#231a04"],
  J: ["#84cc16", "#231a04"],
  K: ["#06b6d4", "#231a04"],
  L: ["#94a3b8", "#231a04"],
  M: ["#6366f1", "#fff"],
  N: ["#b07d4f", "#fff"],
  X: ["#f8fafc", "#111827"],
  Y: ["#23202e", "#f0d48a"],
}
export const CL_BOARD_DEFS = [
  { name: "Sảnh Chính", rows: 7, cols: 7, blocked: [], fixed: [] },
  {
    name: "Hai Cột Đá",
    rows: 7,
    cols: 7,
    blocked: [
      [2, 3],
      [3, 3],
      [4, 3],
    ],
    fixed: [
      { sym: "X", a: [0, 0], b: [0, 6] },
      { sym: "Y", a: [6, 0], b: [6, 6] },
    ],
  },
  {
    name: "Thánh Giá",
    rows: 7,
    cols: 7,
    blocked: [
      [2, 3],
      [3, 2],
      [3, 3],
      [3, 4],
      [4, 3],
    ],
    fixed: [{ sym: "X", a: [0, 3], b: [6, 3] }],
  },
  {
    name: "Hành Lang Kép",
    rows: 6,
    cols: 7,
    blocked: [
      [2, 2],
      [2, 3],
      [2, 4],
      [3, 2],
      [3, 3],
      [3, 4],
    ],
    fixed: [{ sym: "Y", a: [0, 0], b: [5, 6] }],
  },
]
export const clKey = (r, c) => `${r},${c}`
export const clParseKey = (k) => k.split(",").map(Number)
export const clBlockedSet = (def) => new Set(def.blocked.map(([r, c]) => clKey(r, c)))
export const clIsPlayable = (def, blocked, r, c) =>
  Number.isInteger(r) &&
  Number.isInteger(c) &&
  r >= 0 &&
  c >= 0 &&
  r < def.rows &&
  c < def.cols &&
  !blocked.has(clKey(r, c))
export function clFixedPieces(def) {
  const out = {}
  for (const f of def.fixed) {
    out[clKey(f.a[0], f.a[1])] = f.sym
    out[clKey(f.b[0], f.b[1])] = f.sym
  }
  return out
}
export function clCounts(pieces) {
  const out = {}
  for (const s of Object.values(pieces)) out[s] = (out[s] || 0) + 1
  return out
}
export function clStockLeft(pieces) {
  const counts = clCounts(pieces)
  const out = {}
  for (const s of CL_SYMS) out[s] = 2 - (counts[s] || 0)
  return out
}
export function clPairCells(pieces) {
  const out = {}
  for (const [k, sym] of Object.entries(pieces)) (out[sym] = out[sym] || []).push(clParseKey(k))
  return out
}
export function clValidatePlacementTurn(def, pieces, placements, need) {
  const blocked = clBlockedSet(def)
  if (!Array.isArray(placements) || placements.length !== need)
    return { ok: false, error: `Lượt này phải đặt đúng ${need} quân (đang chọn ${placements.length}).` }
  const counts = clCounts(pieces)
  const seenCells = new Set(),
    seenSyms = new Set()
  for (const p of placements) {
    if (!p || !CL_SYMS.includes(p.sym))
      return { ok: false, error: "Chỉ được đặt quân từ kho A–N (X/Y là cặp đặt sẵn cố định)." }
    if (!clIsPlayable(def, blocked, p.r, p.c)) return { ok: false, error: "Ô đó không phải ô chơi được." }
    const k = clKey(p.r, p.c)
    if (pieces[k])
      return { ok: false, error: "Ô này đã có quân — quân đã xác nhận không thể di chuyển hay ghi đè." }
    if (seenCells.has(k)) return { ok: false, error: "Không thể đặt hai quân vào cùng một ô." }
    seenCells.add(k)
    if (need === 2 && seenSyms.has(p.sym))
      return { ok: false, error: `Một lượt phải đặt 2 quân KHÁC MÀU — không được đặt cả hai quân ${p.sym}.` }
    seenSyms.add(p.sym)
    if ((counts[p.sym] || 0) >= 2) return { ok: false, error: `Màu ${p.sym} đã hết quân trong kho.` }
  }
  return { ok: true }
}
export function clCanCompleteTurn(def, pieces, need) {
  const blocked = clBlockedSet(def)
  let empty = 0
  for (let r = 0; r < def.rows; r++)
    for (let c = 0; c < def.cols; c++) if (clIsPlayable(def, blocked, r, c) && !pieces[clKey(r, c)]) empty++
  if (empty < need) return false
  const stock = clStockLeft(pieces)
  return CL_SYMS.filter((s) => (stock[s] || 0) > 0).length >= need
}
export function clValidatePath(def, pieces, sym, path, usedOthers) {
  const blocked = clBlockedSet(def)
  const cells = clPairCells(pieces)[sym] || []
  if (cells.length !== 2) return { ok: false, error: `Màu ${sym} chưa đủ một cặp trên bàn.` }
  if (
    !Array.isArray(path) ||
    !path.length ||
    path.length > 49 ||
    !path.every((cell) => Array.isArray(cell) && cell.length === 2 && cell.every(Number.isInteger))
  )
    return { ok: false, error: `Chưa vẽ đường cho màu ${sym}.` }
  if (path.length < CL_MIN_PATH)
    return {
      ok: false,
      error: `Đường màu ${sym} mới có ${path.length} ô — cần ít nhất ${CL_MIN_PATH} ô (tính cả hai ô chứa quân).`,
    }
  const endKeys = new Set(cells.map(([r, c]) => clKey(r, c)))
  const first = clKey(path[0][0], path[0][1]),
    last = clKey(path[path.length - 1][0], path[path.length - 1][1])
  if (!endKeys.has(first) || !endKeys.has(last) || first === last)
    return { ok: false, error: `Đường màu ${sym} phải bắt đầu và kết thúc ở đúng hai quân ${sym}.` }
  const seen = new Set()
  for (let i = 0; i < path.length; i++) {
    const [r, c] = path[i]
    const k = clKey(r, c)
    if (!clIsPlayable(def, blocked, r, c))
      return { ok: false, error: `Đường màu ${sym} đi qua ô bị chặn hoặc ra ngoài bàn.` }
    if (seen.has(k))
      return { ok: false, error: `Đường màu ${sym} lặp lại một ô — đường nối không được tự cắt.` }
    seen.add(k)
    if (usedOthers.has(k))
      return { ok: false, error: `Đường màu ${sym} dùng chung ô với đường của màu khác.` }
    const isEnd = i === 0 || i === path.length - 1
    if (!isEnd && pieces[k]) return { ok: false, error: `Đường màu ${sym} đi qua quân của màu ${pieces[k]}.` }
    if (i > 0) {
      const [pr, pc] = path[i - 1]
      if (Math.abs(pr - r) + Math.abs(pc - c) !== 1)
        return { ok: false, error: `Đường màu ${sym} có bước nhảy hoặc đi chéo — chỉ được đi qua ô kề cạnh.` }
    }
  }
  return { ok: true }
}
export function clValidateProof(def, pieces, paths) {
  const bySym = clPairCells(pieces)
  const required = Object.keys(bySym).sort()
  const perSym = {}
  const used = new Set()
  let connected = 0,
    firstError
  for (const sym of required) {
    const cells = bySym[sym]
    if (cells.length !== 2) {
      perSym[sym] = `Màu ${sym} đang lẻ — hãy bổ sung quân ${sym} thứ hai từ kho trước khi nối.`
      firstError = firstError || perSym[sym]
      continue
    }
    const path = paths[sym]
    if (
      !Array.isArray(path) ||
      !path.length ||
      path.length > 49 ||
      !path.every((cell) => Array.isArray(cell) && cell.length === 2 && cell.every(Number.isInteger))
    ) {
      perSym[sym] = `Chưa vẽ đường cho màu ${sym}.`
      firstError = firstError || perSym[sym]
      continue
    }
    const v = clValidatePath(def, pieces, sym, path, used)
    if (!v.ok) {
      perSym[sym] = v.error
      firstError = firstError || v.error
      continue
    }
    perSym[sym] = null
    connected++
    for (const [r, c] of path) used.add(clKey(r, c))
  }
  return {
    ok: required.length > 0 && connected === required.length,
    error: firstError,
    connected,
    total: required.length,
    perSym,
  }
}
