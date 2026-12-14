import { GAMES } from "../catalog.js"
import { NF, rand } from "../shared.js"
import {
  WG_TURN_MS,
  wgBreaksFor,
  wgHasLegalTurn,
  wgMakePieceId,
  wgOccupied,
  wgPartitioned,
  wgPathsFor,
  wgRandomTurn,
  wgRemainingKinds,
  wgTerritory,
  wgWallOptions,
  wgWinners,
} from "../rules/wallgo.js"
/* ---------- WALL GO engine ---------- */
export function wgParts(state) {
  const walls = new Set(state.walls || [])
  const pieces = (state.pieces || []).map((p) => ({ ...p, pos: [...p.pos] }))
  state.pieces = pieces
  return {
    order: state.order,
    walls,
    pieces,
    breaks: state.breaks || state.order.map(() => wgBreaksFor(state.order.length)),
  }
}
export function wgSyncScores(state) {
  const { walls, pieces } = wgParts(state)
  const t = wgTerritory(walls, pieces, state.order.length)
  state.scores = t.totals
  state.largest = t.largest
  state.neutral = t.neutral
  return t
}
export function wgLog(state, msg) {
  state.log = [...(state.log || []), msg].slice(-30)
}
export function wgFinish(room, state, reason) {
  const t = wgSyncScores(state)
  const order = state.order
  state.finished = true
  state.phase = "over"
  state.endReason = reason
  state.turnDeadline = undefined
  const winners = wgWinners(t.totals, t.largest)
  state.winnerTokens = winners.map((i) => order[i]).filter((tok) => room.players.some((m) => m.pid === tok))
  state.draw = winners.length > 1
  const scoreTxt = order
    .map((_, i) => `${"ABC"[i]}: ${t.totals[i]} ô (vùng lớn nhất ${t.largest[i]})`)
    .join(" · ")
  state.message =
    winners.length > 1
      ? `${reason} Hòa ở ngôi đầu sau cả hai tiêu chí. ${scoreTxt}.`
      : `${reason} Người chơi ${"ABC"[winners[0] || 0]} thắng! ${scoreTxt}.`
  return {
    finished: true,
    winnerTokens: state.winnerTokens,
    winPieces: GAMES.wallgo.winPieces,
    message: state.message,
  }
}
export function wgAdvanceTurn(room, state) {
  const { walls, pieces, breaks } = wgParts(state)
  state.movedPiece = undefined
  state.movedFrom = undefined
  state.pendingBreak = null
  if (wgPartitioned(walls, pieces))
    return wgFinish(room, state, "Mọi vùng có quân đều chỉ còn quân của một người.")
  const n = state.order.length
  let found = false
  let idx = state.turnIdx || 0
  for (let step = 0; step < n; step++) {
    idx = (idx + 1) % n
    if (idx === 0) state.round = (state.round || 1) + 1
    if (wgHasLegalTurn(walls, pieces, idx, breaks[idx] || 0)) {
      found = true
      break
    }
    wgLog(state, `Người chơi ${"ABC"[idx]} không còn lượt đi hoàn chỉnh — tự động bỏ lượt.`)
  }
  if (!found) return wgFinish(room, state, "Bế tắc. Không còn lượt đi hợp lệ.")
  state.turnIdx = idx
  state.phase = "move"
  state.turnDeadline = Date.now() + WG_TURN_MS
  wgSyncScores(state)
  return { ...NF, message: `Đến lượt người chơi ${"ABC"[idx]}.` }
}
export function wgCompleteWall(room, state, wall) {
  const walls = new Set(state.walls || [])
  walls.add(wall)
  state.walls = [...walls]
  if (state.pendingBreak) {
    const breaks = state.breaks
    breaks[state.turnIdx || 0] = Math.max(0, (breaks[state.turnIdx || 0] || 0) - 1)
    state.breaks = breaks
    wgLog(state, `Người chơi ${"ABC"[state.turnIdx || 0]} đã dùng lượt phá tường của mình.`)
    state.pendingBreak = null
  }
  return wgAdvanceTurn(room, state)
}
export function wgAdvancePlace(room, state) {
  const next = (state.placeIdx || 0) + 1
  state.placeIdx = next
  state.turnDeadline = Date.now() + WG_TURN_MS
  if (next >= (state.placeSeq || []).length) {
    state.phase = "move"
    state.turnIdx = 0
    state.round = 1
    wgSyncScores(state)
    return { ...NF, message: "Đặt quân xong — bắt đầu chơi! Người chơi A đi trước." }
  }
  state.turnIdx = state.placeSeq[next]
  const kind =
    state.order.length === 2
      ? "vuông"
      : wgRemainingKinds(state.pieces || [], state.turnIdx, state.order.length)
          .map((k) => (k === "circle" ? "tròn" : "vuông"))
          .join(" hoặc ")
  return { ...NF, message: `Đặt quân: tới lượt người chơi ${"ABC"[state.turnIdx]} đặt quân ${kind}.` }
}
export function wgTimeoutApply(room, state) {
  const { walls, pieces, breaks } = wgParts(state)
  const turnIdx = state.turnIdx || 0
  if (state.phase === "place") {
    wgLog(state, `Hết giờ đặt quân: hệ thống đặt ngẫu nhiên cho người chơi ${"ABC"[turnIdx]}.`)
    const remaining = wgRemainingKinds(pieces, turnIdx, state.order.length)
    const kind = remaining[rand(remaining.length)] || "square"
    const taken = wgOccupied(pieces)
    const empties = []
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) if (!taken.has(`${r},${c}`)) empties.push([r, c])
    const cell = empties[rand(empties.length)]
    if (cell) {
      pieces.push({ id: wgMakePieceId(turnIdx, kind, pieces), owner: turnIdx, kind, pos: cell })
      state.pieces = pieces
    }
    return wgAdvancePlace(room, state)
  }
  if (state.phase === "wall") {
    const moved = pieces[state.movedPiece ?? -1]
    if (moved) {
      const opts = wgWallOptions(walls, moved.pos)
      if (opts.length) {
        wgLog(state, `Hết giờ: hệ thống dựng ngẫu nhiên một tường cho người chơi ${"ABC"[turnIdx]}.`)
        return wgCompleteWall(room, state, opts[rand(opts.length)])
      }
    }
    return wgAdvanceTurn(room, state)
  }
  const turn = wgRandomTurn(walls, pieces, turnIdx, breaks[turnIdx] || 0)
  if (!turn) {
    wgLog(state, `Hết giờ: người chơi ${"ABC"[turnIdx]} không còn nước đi — bỏ lượt.`)
    return wgAdvanceTurn(room, state)
  }
  const w2 = new Set(walls)
  if (turn.path.breakWall) w2.delete(turn.path.breakWall)
  w2.add(turn.wall)
  const dest = turn.path.cells[turn.path.cells.length - 1]
  state.pieces = pieces.map((p) => (p.id === turn.pieceId ? { ...p, pos: [...dest] } : p))
  state.walls = [...w2]
  if (turn.path.breakWall) {
    breaks[turnIdx] = Math.max(0, (breaks[turnIdx] || 0) - 1)
    state.breaks = breaks
  }
  wgLog(state, `Hết giờ: hệ thống đi ngẫu nhiên một lượt hoàn chỉnh cho người chơi ${"ABC"[turnIdx]}.`)
  return wgAdvanceTurn(room, state)
}
export function wgApply(room, state, pid, action) {
  const order = state.order
  const turnIdx = state.turnIdx || 0
  if (order[turnIdx] !== pid) {
    if (action.type === "timeout") {
      if (Date.now() < (state.turnDeadline || 0)) throw new Error("Chưa hết giờ của lượt này.")
      return wgTimeoutApply(room, state)
    }
    if (action.type === "skip") {
      const tt = order[turnIdx]
      const online = room.players.some((m) => m.pid === tt && m.online)
      if (tt && !online) return wgTimeoutApply(room, state)
      throw new Error("Người tới lượt vẫn đang ở trong phòng.")
    }
    throw new Error("Chưa tới lượt của bạn.")
  }
  if (action.type === "timeout") {
    if (Date.now() < (state.turnDeadline || 0)) throw new Error("Chưa hết giờ của lượt này.")
    return wgTimeoutApply(room, state)
  }
  if (action.type === "skip") throw new Error("Đang là lượt của bạn — hãy đi tiếp.")
  const { walls, pieces, breaks } = wgParts(state)
  if (state.phase === "place") {
    if (action.type !== "place")
      throw new Error("Đang ở giai đoạn đặt quân — hãy chọn một ô trống để đặt quân.")
    const { r, c } = action
    if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || c < 0 || r > 6 || c > 6)
      throw new Error("Ô đặt quân không hợp lệ.")
    if (wgOccupied(pieces).has(`${r},${c}`)) throw new Error("Ô đó đã có quân — hãy chọn ô trống khác.")
    const remaining = wgRemainingKinds(pieces, turnIdx, order.length)
    let kind
    if (order.length === 2) kind = "square"
    else if (action.kind === "circle" || action.kind === "square") {
      kind = action.kind
      if (!remaining.includes(kind)) throw new Error("Bạn đã đặt loại quân đó rồi — hãy đặt loại còn lại.")
    } else kind = remaining[0] || "square"
    pieces.push({ id: wgMakePieceId(turnIdx, kind, pieces), owner: turnIdx, kind, pos: [r, c] })
    state.pieces = pieces
    return wgAdvancePlace(room, state)
  }
  if (action.type === "move") {
    if (state.phase !== "move")
      throw new Error("Bạn đã di chuyển rồi — hãy dựng tường, hoặc hủy nước đi để chọn lại.")
    if (action.piece === undefined || !action.path || action.path.length < 2)
      throw new Error("Thiếu quân hoặc đường đi.")
    const entry = pieces
      .map((p, i) => ({ p, i }))
      .find(({ p, i }) => i === action.piece && p.owner === turnIdx)
    if (!entry) throw new Error("Đó không phải quân của bạn.")
    const start = entry.p.pos
    const path = action.path
    if (path[0][0] !== start[0] || path[0][1] !== start[1])
      throw new Error("Đường đi phải bắt đầu từ ô quân đang đứng.")
    const match = wgPathsFor(walls, entry.p, pieces, breaks[turnIdx] || 0).find(
      (p) =>
        p.cells.length === path.length &&
        p.cells.every((cell, i) => cell[0] === path[i][0] && cell[1] === path[i][1]),
    )
    if (!match)
      throw new Error(
        entry.p.kind === "circle"
          ? "Đường đi không hợp lệ: quân tròn đi 1 bước thẳng hoặc 2 bước rẽ 90°, không qua ô có quân, không qua tường (trừ khi phá)."
          : "Đường đi không hợp lệ: quân vuông đi 1–2 bước theo cùng một hướng thẳng, không qua ô có quân, không qua tường (trừ khi phá).",
      )
    const wAfter = new Set(walls)
    if (match.breakWall) wAfter.delete(match.breakWall)
    const dest = match.cells[match.cells.length - 1]
    if (!wgWallOptions(wAfter, dest).length)
      throw new Error("Đi tới đó sẽ không còn cạnh nào của ô đích để dựng tường — hãy chọn nước đi khác.")
    if (match.breakWall) {
      walls.delete(match.breakWall)
      state.walls = [...walls]
    }
    entry.p.pos = [dest[0], dest[1]]
    state.pieces = pieces
    state.movedPiece = entry.i
    state.movedFrom = [start[0], start[1]]
    state.pendingBreak = match.breakWall
    state.phase = "wall"
    return {
      ...NF,
      message: match.breakWall
        ? "Đã phá 1 tường trên đường đi và di chuyển xong — giờ dựng 1 tường trên cạnh của ô đích (quyền phá chỉ bị trừ khi dựng tường xong), hoặc Hủy để chọn lại."
        : "Đã di chuyển — giờ dựng 1 tường trên một cạnh của ô đích, hoặc Hủy để chọn lại.",
    }
  }
  if (action.type === "wall") {
    if (state.phase !== "wall") throw new Error("Hãy di chuyển trước.")
    const moved = pieces[state.movedPiece ?? -1]
    if (!moved) throw new Error("Chưa có quân nào di chuyển.")
    if (!action.wall || !wgWallOptions(walls, moved.pos).includes(action.wall))
      throw new Error(
        "Chỉ dựng tường được trên 1 trong 4 cạnh của chính ô quân vừa di chuyển đang đứng, và cạnh đó phải chưa có tường.",
      )
    return wgCompleteWall(room, state, action.wall)
  }
  if (action.type === "cancel") {
    if (state.phase !== "wall") throw new Error("Chưa có nước đi nào để hủy.")
    const moved = pieces[state.movedPiece ?? -1]
    if (moved && state.movedFrom) moved.pos = [state.movedFrom[0], state.movedFrom[1]]
    if (state.pendingBreak) {
      walls.add(state.pendingBreak)
      state.walls = [...walls]
    }
    state.pieces = pieces
    state.movedPiece = undefined
    state.movedFrom = undefined
    state.pendingBreak = null
    state.phase = "move"
    return {
      ...NF,
      message:
        "Đã hủy nước đi — vị trí quân, tường đã phá và quyền phá tường đã được khôi phục. Hãy chọn lại.",
    }
  }
  throw new Error("Hành động không hợp lệ.")
}

/* ---------- HIT, STAY engine ---------- */
