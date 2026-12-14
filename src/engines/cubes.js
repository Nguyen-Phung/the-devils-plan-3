import { CB_CONFIGS } from "../rules/cubes.js"
import { GAMES } from "../catalog.js"
import { NF } from "../shared.js"
/* ---------- COUNT THE CUBES engine ---------- */
export function cbApply(room, state, pid, action) {
  const round = state.round || 1
  const cfg = CB_CONFIGS[round - 1]
  const answers = (state.answers = state.answers || {})
  const key = String(round)
  const roundAnswers = (answers[key] = answers[key] || {})
  if (action.type === "answer") {
    if (!Number.isSafeInteger(action.value) || action.value < 0 || action.value > 999)
      throw new Error("Cần số nguyên từ 0 đến 999.")
    if (Date.now() >= state.roundStartedAt + cfg.time * 1000) throw new Error("Đã hết giờ.")
    if (roundAnswers[pid]) throw new Error("Bạn đã trả lời câu này rồi.")
    const stack = (state.stacks || [])[round - 1]
    if (!stack) throw new Error("Câu hỏi không tồn tại.")
    const elapsed = (Date.now() - (state.roundStartedAt || Date.now())) / 1000
    const remaining = Math.max(0, cfg.time - elapsed)
    const correct = action.value !== null && action.value !== undefined && action.value === stack.total
    const points = correct ? 100 + Math.ceil(remaining) * 2 : 0
    roundAnswers[pid] = { value: action.value ?? null, correct, points }
    const scores = (state.cbScores = state.cbScores || {})
    scores[pid] = (scores[pid] || 0) + points
  } else if (action.type === "expire") {
    const elapsed = (Date.now() - (state.roundStartedAt || Date.now())) / 1000
    if (elapsed < cfg.time) return { ...NF, message: "Chưa hết giờ." }
    for (const m of room.players)
      if (state.order.includes(m.pid) && !roundAnswers[m.pid])
        roundAnswers[m.pid] = { value: null, correct: false, points: 0 }
    for (const t of state.order)
      if (!roundAnswers[t]) roundAnswers[t] = { value: null, correct: false, points: 0 }
  } else throw new Error("Hành động không hợp lệ.")
  const allAnswered = state.order.every((t) => roundAnswers[t])
  if (!allAnswered) return { ...NF, message: "Đã ghi nhận đáp án." }
  if (round >= CB_CONFIGS.length) {
    state.finished = true
    const scores = state.cbScores || {}
    const best = Math.max(...state.order.map((t) => scores[t] || 0))
    const winnerTokens = state.order.filter((t) => (scores[t] || 0) === best)
    state.winnerTokens = winnerTokens
    state.draw = winnerTokens.length > 1
    state.message = `Đua đếm khối kết thúc — điểm cao nhất ${best}.`
    return { finished: true, winnerTokens, winPieces: GAMES.cubes.winPieces, message: state.message }
  }
  state.round = round + 1
  state.roundStartedAt = Date.now()
  return { ...NF, message: `Sang câu ${round + 1}.` }
}

/* ---------- HIDDEN WORD engine ---------- */
