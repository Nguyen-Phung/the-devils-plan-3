import {
  CL_BOARD_DEFS,
  CL_MAX_ROUNDS,
  CL_SYMS,
  CL_WIN_SCORE,
  clBlockedSet,
  clCanCompleteTurn,
  clCounts,
  clFixedPieces,
  clIsPlayable,
  clKey,
  clValidatePlacementTurn,
  clValidateProof,
} from "../rules/colorlink.js"
import { GAMES } from "../catalog.js"
import { NF, nameOf } from "../shared.js"
export const clName = (room, state, idx) => nameOf(room, state.order[idx])
export function clStartProve(state, challenger, prover) {
  state.clPhase = "prove"
  state.clChallenger = challenger
  state.clProver = prover
  state.clProofPieces = {}
  state.clPaths = {}
  state.clDeadline = Date.now() + 300000
}
export function clAwardPoint(room, state, winnerIdx, reason) {
  const scores = (state.clScores = state.clScores || [0, 0])
  scores[winnerIdx] = (scores[winnerIdx] || 0) + 1
  state.clRoundWinner = winnerIdx
  state.clRoundReason = reason
  state.clDeadline = 0
  const log = (state.clLog = state.clLog || [])
  const round = state.clRound || 1
  const winnerName = clName(room, state, winnerIdx)
  if ((scores[winnerIdx] || 0) >= CL_WIN_SCORE || round >= CL_MAX_ROUNDS) {
    state.clPhase = "matchEnd"
    state.finished = true
    const winnerToken = state.order[winnerIdx]
    state.winnerTokens = [winnerToken]
    state.message = `${winnerName} thắng ván ${round} (${reason}) và thắng cả trận với tỷ số ${scores[0]}–${scores[1]}!`
    log.push(`Ván ${round}: ${winnerName} ghi điểm — ${reason}. Trận kết thúc ${scores[0]}–${scores[1]}.`)
    return {
      finished: true,
      winnerTokens: [winnerToken],
      winPieces: GAMES.colorlink.winPieces,
      message: state.message,
    }
  }
  state.clPhase = "roundEnd"
  state.message = `${winnerName} thắng ván ${round}: ${reason} Tỷ số trận ${scores[0]}–${scores[1]}.`
  log.push(`Ván ${round}: ${winnerName} ghi điểm — ${reason}. Tỷ số ${scores[0]}–${scores[1]}.`)
  return null
}
export function clAdvanceIfExpired(room, state) {
  let result = null,
    guard = 0
  while (!state.finished && state.clDeadline && Date.now() >= state.clDeadline && guard++ < 4) {
    if (state.clPhase === "choose") {
      const chooser = state.clChooser ?? 0
      const first = Math.random() < 0.5 ? chooser : 1 - chooser
      state.clFirstIdx = first
      state.clTurnIdx = first
      state.clPhase = "place"
      state.clDeadline = Date.now() + 180000
      state.message = `Hết 3 phút chọn thứ tự — hệ thống chọn ngẫu nhiên ${clName(room, state, first)} đi trước.`
    } else if (state.clPhase === "place") {
      const loser = state.clTurnIdx || 0
      result =
        clAwardPoint(
          room,
          state,
          1 - loser,
          `${clName(room, state, loser)} hết 3 phút mà chưa hoàn thành lượt đặt quân.`,
        ) || result
    } else if (state.clPhase === "prove") {
      result =
        clAwardPoint(
          room,
          state,
          state.clChallenger ?? 0,
          "hết 5 phút chứng minh mà chưa nối hợp lệ được toàn bộ các cặp.",
        ) || result
    } else break
  }
  return result
}
export function clApply(room, state, pid, action) {
  const expired = clAdvanceIfExpired(room, state)
  if (state.finished)
    return (
      expired || {
        finished: true,
        winnerTokens: state.winnerTokens || [],
        winPieces: GAMES.colorlink.winPieces,
        message: state.message,
      }
    )
  if (action.type === "tick") return { ...NF, message: state.message || "Đã cập nhật đồng hồ." }
  const order = state.order
  const myIdx = order.indexOf(pid)
  if (myIdx < 0) throw new Error("Bạn không ở trong trận này.")
  const def = CL_BOARD_DEFS[state.clBoardIdx || 0]
  const pieces = (state.clPieces = state.clPieces || {})
  if (action.type === "clChoose") {
    if (state.clPhase !== "choose") throw new Error("Chưa tới giai đoạn chọn thứ tự.")
    if (myIdx !== state.clChooser) throw new Error("Chỉ người thua ván trước mới được chọn thứ tự đi.")
    const chooser = state.clChooser || 0
    const first = action.value === 1 ? chooser : 1 - chooser
    state.clFirstIdx = first
    state.clTurnIdx = first
    state.clPhase = "place"
    state.clDeadline = Date.now() + 180000
    state.message = `Ván ${state.clRound}: ${clName(room, state, first)} đi trước — đặt 1 quân mở đầu (3 phút).`
    return { ...NF, message: state.message }
  }
  if (action.type === "clPlace") {
    if (state.clPhase !== "place") throw new Error("Chưa tới giai đoạn đặt quân.")
    if (myIdx !== state.clTurnIdx) throw new Error("Chưa tới lượt đặt quân của bạn.")
    const need = (state.clTurnCount || 0) === 0 ? 1 : 2
    const placements = action.placements || []
    const chk = clValidatePlacementTurn(def, pieces, placements, need)
    if (!chk.ok) throw new Error(chk.error)
    for (const p of placements) pieces[clKey(p.r, p.c)] = p.sym
    state.clLastPlacer = myIdx
    state.clTurnCount = (state.clTurnCount || 0) + 1
    const next = 1 - myIdx
    if (!clCanCompleteTurn(def, pieces, 2)) {
      clStartProve(state, next, myIdx)
      state.message = `Kho/ô trống không còn đủ cho một lượt 2 quân khác màu — ${clName(room, state, myIdx)} (người đặt gần nhất) phải chứng minh bố cục hiện tại trong 5 phút.`
      return { ...NF, message: state.message }
    }
    state.clTurnIdx = next
    state.clDeadline = Date.now() + 180000
    state.message = `${clName(room, state, myIdx)} đã đặt quân. Tới lượt ${clName(room, state, next)}: đặt 2 quân khác màu, hoặc tuyên bố “Không thể nối”.`
    return { ...NF, message: state.message }
  }
  if (action.type === "clChallenge") {
    if (state.clPhase !== "place") throw new Error("Chỉ tuyên bố được trong giai đoạn đặt quân.")
    if (myIdx !== state.clTurnIdx) throw new Error("Chưa tới lượt của bạn.")
    if (state.clLastPlacer === null || state.clLastPlacer === undefined || state.clLastPlacer === myIdx)
      throw new Error("Chỉ tuyên bố “Không thể nối” được ngay sau một lượt đặt hoàn tất của đối thủ.")
    clStartProve(state, myIdx, state.clLastPlacer)
    state.message = `${clName(room, state, myIdx)} tuyên bố “Không thể nối”! ${clName(room, state, state.clLastPlacer)} phải chứng minh bằng cách nối toàn bộ các cặp trong 5 phút.`
    return { ...NF, message: state.message }
  }
  if (action.type === "clAddPiece" || action.type === "clRemovePiece") {
    if (state.clPhase !== "prove") throw new Error("Chưa tới giai đoạn chứng minh.")
    if (myIdx !== state.clProver) throw new Error("Chỉ người chứng minh mới được bổ sung quân.")
    const proof = (state.clProofPieces = state.clProofPieces || {}),
      paths = (state.clPaths = state.clPaths || {})
    if (action.type === "clRemovePiece") {
      const k = clKey(action.r ?? -1, action.c ?? -1)
      const sym = proof[k]
      if (!sym)
        throw new Error(
          "Chỉ gỡ được quân bổ sung trong giai đoạn chứng minh — quân đã thách đấu giữ nguyên vị trí.",
        )
      delete proof[k]
      delete paths[sym]
      state.message = `Đã gỡ quân ${sym} bổ sung (đường của màu ${sym} đã được xóa theo).`
      return { ...NF, message: state.message }
    }
    const sym = action.sym || ""
    if (!CL_SYMS.includes(sym)) throw new Error("Quân bổ sung phải lấy từ kho A–N.")
    const merged = { ...pieces, ...proof }
    const counts = clCounts(merged)
    if ((counts[sym] || 0) !== 1)
      throw new Error(
        `Chỉ bổ sung được quân thứ hai cho màu đang lẻ — màu ${sym} hiện có ${counts[sym] || 0} quân.`,
      )
    const r = action.r ?? -1,
      c = action.c ?? -1,
      k = clKey(r, c)
    if (
      !Number.isInteger(r) ||
      !Number.isInteger(c) ||
      r < 0 ||
      c < 0 ||
      r >= def.rows ||
      c >= def.cols ||
      merged[k] ||
      clBlockedSet(def).has(k)
    )
      throw new Error("Ô đặt quân bổ sung phải là ô chơi được và đang trống.")
    proof[k] = sym
    state.message = `Đã bổ sung quân ${sym}. Hãy vẽ đường nối cho mọi cặp.`
    return { ...NF, message: state.message }
  }
  if (action.type === "clPaths") {
    if (state.clPhase !== "prove") throw new Error("Chưa tới giai đoạn chứng minh.")
    if (myIdx !== state.clProver) throw new Error("Chỉ người chứng minh mới được vẽ đường.")
    const clean = {}
    for (const [sym, path] of Object.entries(action.proofPaths || {})) {
      if (
        ![...CL_SYMS, "X", "Y"].includes(sym) ||
        !Array.isArray(path) ||
        path.length > 49 ||
        !path.every(
          (cell) => Array.isArray(cell) && cell.length === 2 && clIsPlayable(def, clBlockedSet(def), ...cell),
        )
      )
        throw new Error("Đường vẽ không hợp lệ.")
      clean[sym] = path.map(([r, c]) => [r, c])
    }
    state.clPaths = clean
    return { ...NF, message: "Đã lưu bản vẽ chứng minh." }
  }
  if (action.type === "clSubmitProof") {
    if (state.clPhase !== "prove") throw new Error("Chưa tới giai đoạn chứng minh.")
    if (myIdx !== state.clProver) throw new Error("Chỉ người chứng minh mới được nộp chứng minh.")
    const merged = { ...pieces, ...(state.clProofPieces || {}) }
    const res = clValidateProof(def, merged, state.clPaths || {})
    if (!res.ok) throw new Error(res.error || "Bản chứng minh chưa hợp lệ — hãy sửa lại rồi nộp tiếp.")
    const done = clAwardPoint(
      room,
      state,
      myIdx,
      `chứng minh thành công — nối hợp lệ đồng thời cả ${res.total} cặp trên bàn.`,
    )
    return done || { ...NF, message: state.message }
  }
  if (action.type === "clConcede") {
    if (state.clPhase !== "prove") throw new Error("Chưa tới giai đoạn chứng minh.")
    if (myIdx !== state.clProver) throw new Error("Chỉ người chứng minh mới được chấp nhận thua.")
    const done = clAwardPoint(room, state, state.clChallenger ?? 0, "người chứng minh chấp nhận thua.")
    return done || { ...NF, message: state.message }
  }
  if (action.type === "clNext") {
    if (state.clPhase !== "roundEnd") throw new Error("Ván chưa kết thúc.")
    const loser = 1 - (state.clRoundWinner ?? 0)
    state.clRound = (state.clRound || 1) + 1
    state.clBoardIdx = ((state.clBoardIdx || 0) + 1) % CL_BOARD_DEFS.length
    const ndef = CL_BOARD_DEFS[state.clBoardIdx]
    state.clPieces = clFixedPieces(ndef)
    state.clProofPieces = {}
    state.clPaths = {}
    state.clTurnCount = 0
    state.clLastPlacer = null
    state.clChallenger = null
    state.clProver = null
    state.clRoundWinner = null
    state.clRoundReason = ""
    state.clPhase = "choose"
    state.clChooser = loser
    state.clDeadline = Date.now() + 180000
    ;(state.clLog = state.clLog || []).push(
      `Ván ${state.clRound} trên bàn “${ndef.name}”. ${clName(room, state, loser)} thua ván trước nên được chọn thứ tự đi.`,
    )
    state.message = `Ván ${state.clRound} — bàn “${ndef.name}”. ${clName(room, state, loser)} (người thua ván trước) chọn đi trước hay đi sau trong 3 phút.`
    return { ...NF, message: state.message }
  }
  throw new Error("Hành động không hợp lệ.")
}
