import { GAMES } from "../catalog.js"
import { NF, nameOf } from "../shared.js"
import { eqFeedback, eqGenSecret, eqValidateGuess, eqValidateSecret } from "../rules/equation.js"
/* ---------- EQUATION engine ---------- */
export function eqFinish(state, winner) {
  state.finished = true
  state.eqPhase = "done"
  state.eqDeadline = undefined
  state.winnerToken = winner
  state.winnerTokens = [winner]
  state.message = "Đã có người giải đúng phương trình của đối thủ — ván đấu kết thúc!"
  return {
    finished: true,
    winnerTokens: [winner],
    winPieces: GAMES.equation.winPieces,
    message: state.message,
  }
}
export function eqResolveCreate(room, state) {
  const secrets = (state.eqSecrets = state.eqSecrets || {}),
    auto = (state.eqAuto = state.eqAuto || {})
  const autoNames = []
  for (const t of state.order)
    if (!secrets[t]) {
      secrets[t] = eqGenSecret()
      auto[t] = true
      autoNames.push(nameOf(room, t))
    }
  state.eqPhase = "guess"
  state.eqRound = 1
  state.eqPending = {}
  state.eqDeadline = Date.now() + 5 * 60 * 1000
  state.message = autoNames.length
    ? `Hết giờ tạo đề — hệ thống đã tự tạo một phương trình hợp lệ cho ${autoNames.join(", ")}. Bắt đầu lượt đoán 1!`
    : "Cả hai đã khóa đề — bắt đầu lượt đoán 1!"
}
export function eqResolveRound(state) {
  const [a, b] = state.order
  const secrets = state.eqSecrets || {},
    pend = state.eqPending || {},
    guesses = (state.guesses = state.guesses || {})
  const correct = {}
  for (const t of state.order) {
    const list = (guesses[t] = guesses[t] || [])
    const opp = t === a ? b : a
    const g = pend[t]
    if (!g) {
      list.push({ timeout: true })
      correct[t] = false
    } else {
      const fb = eqFeedback(g, secrets[opp] || [])
      list.push({ syms: g, fb })
      correct[t] = fb.every((f) => f === "g")
    }
  }
  state.eqPending = {}
  const round = state.eqRound || 1
  if (correct[a] && correct[b]) {
    state.eqVan = (state.eqVan || 1) + 1
    state.eqPhase = "create"
    state.eqSecrets = {}
    state.eqAuto = {}
    state.eqRound = 1
    state.guesses = Object.fromEntries(state.order.map((t) => [t, []]))
    state.eqDeadline = Date.now() + 5 * 60 * 1000
    state.message = `Cả hai cùng giải đúng ở lượt ${round} — hòa ván! Đấu lại ván ${state.eqVan}: mỗi người tạo một đề mới (5 phút).`
    return null
  }
  if (correct[a]) return eqFinish(state, a)
  if (correct[b]) return eqFinish(state, b)
  state.eqRound = round + 1
  state.eqDeadline = Date.now() + 5 * 60 * 1000
  state.message = `Lượt ${round} đã có kết quả — sang lượt ${round + 1}.`
  return null
}
export function eqAdvanceIfExpired(room, state) {
  let result = null,
    guard = 0
  while (!state.finished && state.eqDeadline && Date.now() >= state.eqDeadline && guard++ < 6) {
    if (state.eqPhase === "create") eqResolveCreate(room, state)
    else if (state.eqPhase === "guess") result = eqResolveRound(state) || result
    else break
  }
  return result
}
export function eqApply(room, state, pid, action) {
  const phaseBefore = state.eqPhase,
    roundBefore = state.eqRound
  const expired = eqAdvanceIfExpired(room, state)
  if (state.finished)
    return (
      expired || {
        finished: true,
        winnerTokens: state.winnerTokens || [],
        winPieces: GAMES.equation.winPieces,
        message: state.message,
      }
    )
  if (action.type === "tick") return { ...NF, message: state.message || "Đã cập nhật đồng hồ." }
  if (action.type === "eqSecret") {
    if (phaseBefore !== "create" || state.eqPhase !== "create")
      throw new Error("Đã hết giờ tạo đề — hệ thống đã tự tạo một đề hợp lệ cho bạn.")
    const secrets = (state.eqSecrets = state.eqSecrets || {})
    if (secrets[pid]) throw new Error("Bạn đã khóa phương trình của mình rồi — đề không đổi được nữa.")
    const chk = eqValidateSecret(action.syms || [])
    if (!chk.ok) throw new Error(chk.error)
    secrets[pid] = [...action.syms]
    if (state.order.every((t) => secrets[t])) {
      state.eqPhase = "guess"
      state.eqRound = 1
      state.eqPending = {}
      state.eqDeadline = Date.now() + 5 * 60 * 1000
      state.message = "Cả hai đã khóa đề — bắt đầu lượt đoán 1!"
    } else state.message = "Đã khóa đề của bạn — đang chờ đối thủ khóa đề…"
    return { ...NF, message: state.message }
  }
  if (action.type === "eqGuess") {
    if (state.eqPhase !== "guess") throw new Error("Chưa tới giai đoạn đoán.")
    if (phaseBefore !== "guess" || roundBefore !== state.eqRound)
      throw new Error("Đã hết giờ của lượt trước — chuỗi đoán này không được ghi nhận.")
    const pend = (state.eqPending = state.eqPending || {})
    if (pend[pid]) throw new Error("Bạn đã gửi chuỗi đoán của lượt này rồi — hãy chờ kết quả lượt.")
    const chk = eqValidateGuess(action.syms || [])
    if (!chk.ok) throw new Error(chk.error)
    pend[pid] = [...action.syms]
    if (state.order.every((t) => pend[t])) {
      const res = eqResolveRound(state)
      if (res) return res
      return { ...NF, message: state.message }
    }
    return { ...NF, message: "Đã gửi. Đang chờ kết quả lượt." }
  }
  throw new Error("Hành động không hợp lệ.")
}

/* ---------- COLOR LINK engine ---------- */
