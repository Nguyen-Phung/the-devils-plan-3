import { GAMES } from "../catalog.js"
import {
  HW_BATCHES,
  HW_HINT_THRESHOLD,
  HW_MAX_HINTS,
  HW_MAX_INPUT,
  hwAutoHint,
  hwCheckHint,
  hwGuesserPoints,
  hwIsCorrect,
  hwNorm,
  hwSetterPoints,
} from "../rules/hiddenword.js"
import { NF, nameOf, rand, shuffle } from "../shared.js"
export const hwSetterPid = (state) => (state.hwOrder || [])[state.hwSetterIdx || 0] || ""
export function hwStartTurn(room, state) {
  const setter = hwSetterPid(state)
  state.hwSecret = (state.hwPicks || {})[setter]
  state.hwBatch = 1
  state.hwHints = []
  state.hwBatchHints = []
  state.hwSubmissions = {}
  state.hwRevealed = []
  state.hwExtraUsed = {}
  state.hwTurnSetterPoints = 0
  state.hwPhase = "hint"
  state.hwDeadline = Date.now() + 15 * 60 * 1000
  state.message = `Lượt ra đề của ${nameOf(room, setter)} — đợt 1: người ra đề gửi tối đa ${HW_MAX_HINTS} gợi ý; gợi ý đạt từ ${HW_HINT_THRESHOLD}% sẽ kết thúc ngay giai đoạn gợi ý.`
}
export function hwEndHintPhase(state, byThreshold, autoPick) {
  const secret = state.hwSecret || ""
  if (!byThreshold) {
    const published = (state.hwHints || []).map((h) => h.word)
    if (autoPick && autoPick.word && !published.includes(autoPick.word))
      (state.hwHints = state.hwHints || []).push({
        word: autoPick.word,
        pct: autoPick.pct,
        auto: true,
        batch: state.hwBatch || 1,
      })
    else {
      const auto = hwAutoHint(secret, published)
      if (auto)
        (state.hwHints = state.hwHints || []).push({
          word: auto,
          pct: null,
          source: "bank",
          auto: true,
          batch: state.hwBatch || 1,
        })
    }
  }
  state.hwPhase = "guess"
  state.hwSubmissions = {}
  state.hwDeadline = Date.now() + 5 * 60 * 1000
  state.message = byThreshold
    ? `Một gợi ý đã đạt từ ${HW_HINT_THRESHOLD}% — giai đoạn gợi ý kết thúc sớm! Mọi người (trừ người ra đề) nộp đáp án của đợt ${state.hwBatch}.`
    : `Giai đoạn gợi ý của đợt ${state.hwBatch} kết thúc — hãy xem các gợi ý công khai. Mọi người (trừ người ra đề) nộp đáp án.`
}
export function hwEndTurn(room, state) {
  const setter = hwSetterPid(state)
  state.hwLastTurn = {
    revealed: state.hwRevealed,
    setter,
    word: state.hwSecret || "",
    correct: (state.hwRevealed || []).filter((r) => r.correct).map((r) => r.token),
    setterPoints: state.hwTurnSetterPoints || 0,
    batches: state.hwBatch || 1,
  }
  const order = state.hwOrder || []
  const nextIdx = (state.hwSetterIdx || 0) + 1
  if (nextIdx < order.length) {
    state.hwSetterIdx = nextIdx
    hwStartTurn(room, state)
    return null
  }
  if ((state.hwVong || 1) >= 2) {
    state.hwPhase = "matchEnd"
    state.finished = true
    const scores = state.hwScores || {}
    const best = Math.max(...state.order.map((t) => scores[t] || 0))
    const winners = state.order.filter((t) => (scores[t] || 0) === best)
    state.winnerTokens = winners
    state.draw = winners.length > 1
    state.hwDeadline = 0
    state.message = `Trận Hidden Word kết thúc sau 2 vòng — điểm cao nhất ${best} thuộc về ${winners.map((t) => nameOf(room, t)).join(", ")}${winners.length > 1 ? " (đồng hạng)" : ""}.`
    return {
      finished: true,
      winnerTokens: winners,
      winPieces: GAMES.hiddenword.winPieces,
      message: state.message,
    }
  }
  state.hwVong = 2
  state.hwOrder = shuffle(state.order)
  state.hwSetterIdx = 0
  state.hwPicks = {}
  state.hwPhase = "pick"
  state.hwDeadline = Date.now() + 180000
  state.message =
    "Vòng 2 bắt đầu — mỗi người chọn một từ KHÁC trong những từ còn lại của phong bì. Điểm đoán đúng và điểm giữ bí mật ở vòng 2 gấp đôi vòng 1."
  return null
}
export function hwResolveBatch(room, state) {
  const secret = state.hwSecret || "",
    setter = hwSetterPid(state),
    subs = state.hwSubmissions || {}
  const revealed = []
  const correctTokens = []
  for (const t of state.order) {
    if (t === setter) continue
    const answers = subs[t]
    if (!answers || !answers.length) {
      revealed.push({ token: t, answers: [], correct: false, missed: true })
      continue
    }
    const correct = answers.some((a) => hwIsCorrect(secret, a))
    if (correct) correctTokens.push(t)
    revealed.push({ token: t, answers, correct, missed: false })
  }
  state.hwRevealed = revealed
  const scores = (state.hwScores = state.hwScores || {})
  const vong = state.hwVong || 1,
    batch = state.hwBatch || 1
  if (correctTokens.length) {
    const pts = hwGuesserPoints(vong)
    for (const t of correctTokens) scores[t] = (scores[t] || 0) + pts
    state.message = `${correctTokens.map((t) => nameOf(room, t)).join(", ")} đoán đúng “${secret}” ở đợt ${batch} (+${pts} điểm mỗi người). Lượt ra đề kết thúc.`
    return hwEndTurn(room, state)
  }
  const sp = hwSetterPoints(vong, batch)
  scores[setter] = (scores[setter] || 0) + sp
  state.hwTurnSetterPoints = (state.hwTurnSetterPoints || 0) + sp
  if (batch >= HW_BATCHES) {
    state.message = `Không ai đoán đúng sau 3 đợt — ${nameOf(room, setter)} giữ được bí mật “${secret}” và nhận thêm ${sp} điểm ở đợt 3.`
    return hwEndTurn(room, state)
  }
  state.hwBatch = batch + 1
  state.hwBatchHints = []
  state.hwSubmissions = {}
  state.hwPhase = "hint"
  state.hwDeadline = Date.now() + 15 * 60 * 1000
  state.message = `Đợt ${batch} chưa ai đúng — ${nameOf(room, setter)} nhận ${sp} điểm giữ bí mật. Sang đợt ${batch + 1}: người ra đề gửi thêm gợi ý (các gợi ý cũ vẫn được giữ).`
  return null
}
export function hwAutoPickMissing(state) {
  const picks = (state.hwPicks = state.hwPicks || {}),
    used = state.hwUsedWords || {},
    envelopes = state.hwEnvelopes || {}
  for (const t of state.order) {
    if (picks[t]) continue
    const remaining = (envelopes[t] || []).filter((w) => !(used[t] || []).includes(w))
    const pick = remaining[rand(remaining.length)]
    if (pick) {
      picks[t] = pick
      ;((state.hwUsedWords = state.hwUsedWords || {})[t] = (state.hwUsedWords || {})[t] || []).push(pick)
    }
  }
}
export function hwAdvanceIfExpired(room, state, autoPick) {
  let result = null,
    guard = 0
  while (!state.finished && state.hwDeadline && Date.now() >= state.hwDeadline && guard++ < 4) {
    if (state.hwPhase === "pick") {
      hwAutoPickMissing(state)
      state.message = "Hết giờ chọn từ — hệ thống đã tự chọn một từ trong phong bì cho người chưa chọn."
      if (state.order.every((t) => (state.hwPicks || {})[t])) hwStartTurn(room, state)
      else break
    } else if (state.hwPhase === "hint") hwEndHintPhase(state, false, autoPick)
    else if (state.hwPhase === "guess") result = hwResolveBatch(room, state) || result
    else break
  }
  return result
}
export function hwApply(room, state, pid, action) {
  const expired = hwAdvanceIfExpired(room, state, action && action._autoPick)
  if (state.finished)
    return (
      expired || {
        finished: true,
        winnerTokens: state.winnerTokens || [],
        winPieces: GAMES.hiddenword.winPieces,
        message: state.message,
      }
    )
  if (action.type === "tick") return { ...NF, message: state.message || "Đã cập nhật đồng hồ." }
  if (!state.order.includes(pid)) throw new Error("Bạn không ở trong trận này.")
  const setter = hwSetterPid(state)
  if (action.type === "hwPick") {
    if (state.hwPhase !== "pick") throw new Error("Chưa tới giai đoạn chọn từ.")
    const picks = (state.hwPicks = state.hwPicks || {})
    if (picks[pid]) throw new Error("Bạn đã khóa từ của vòng này rồi.")
    const word = hwNorm(action.word || "")
    const envelope = (state.hwEnvelopes || {})[pid] || [],
      used = (state.hwUsedWords || {})[pid] || []
    if (!envelope.includes(word)) throw new Error("Từ này không nằm trong phong bì của bạn.")
    if (used.includes(word))
      throw new Error("Từ này đã dùng ở vòng trước — hãy chọn một từ khác trong phong bì.")
    picks[pid] = word
    ;((state.hwUsedWords = state.hwUsedWords || {})[pid] = (state.hwUsedWords || {})[pid] || []).push(word)
    if (state.order.every((t) => picks[t])) hwStartTurn(room, state)
    else state.message = `${nameOf(room, pid)} đã khóa từ bí mật — đang chờ những người còn lại chọn từ…`
    return { ...NF, message: state.message }
  }
  if (action.type === "hwHint") {
    /* semanticSimilarity do lớp host-flow chấm bằng mô hình và truyền vào qua action._pct.
     * Điểm là số nguyên đã làm tròn — hiển thị bao nhiêu thì kiểm tra ngưỡng bấy nhiêu. */
    const word = hwCheckHint(state, pid, action.word)
    const secret = state.hwSecret || ""
    const batchHints = (state.hwBatchHints = state.hwBatchHints || [])
    const hints = (state.hwHints = state.hwHints || [])
    const usedThisBatch = hints.filter((h) => h.batch === (state.hwBatch || 1) && !h.auto).length
    const pct = action._pct
    if (!(pct === null && action._unscored) && (!Number.isInteger(pct) || pct < 0 || pct > 100))
      throw new Error("Chưa có điểm từ mô hình.")
    hints.push({ word, pct, batch: state.hwBatch || 1 })
    batchHints.push(word)
    if (pct >= HW_HINT_THRESHOLD) hwEndHintPhase(state, true)
    else if (usedThisBatch + 1 >= HW_MAX_HINTS) hwEndHintPhase(state, false, action._autoPick)
    else if (pct === null) state.message = "Đã gửi gợi ý không chấm điểm. Mô hình chưa sẵn sàng."
    else
      state.message = `Gợi ý “${word}” đạt ${pct}% tương đồng. Đã dùng ${usedThisBatch + 1}/${HW_MAX_HINTS} gợi ý của đợt ${state.hwBatch}. Điểm tương đồng do mô hình ước lượng.`
    return { ...NF, message: state.message }
  }
  if (action.type === "hwEndHints") {
    if (state.hwPhase !== "hint") throw new Error("Chưa tới giai đoạn gợi ý.")
    if (pid !== setter) throw new Error("Chỉ người ra đề mới kết thúc giai đoạn gợi ý.")
    if (state.hwPendingHint) throw new Error("Đang chấm gợi ý — chờ điểm công bố rồi hãy kết thúc.")
    if (!(state.hwBatchHints || []).length) throw new Error("Hãy gửi ít nhất 1 gợi ý trước khi kết thúc.")
    hwEndHintPhase(state, false, action._autoPick)
    return { ...NF, message: state.message }
  }
  if (action.type === "hwGuess") {
    if (state.hwPhase !== "guess") throw new Error("Chưa tới giai đoạn đoán.")
    if (pid === setter) throw new Error("Người ra đề không nộp đáp án.")
    const subs = (state.hwSubmissions = state.hwSubmissions || {})
    if (subs[pid]) throw new Error("Bạn đã nộp đáp án của đợt này rồi — đáp án đã khóa, hãy chờ công bố.")
    const words = (action.words || []).map((w) => hwNorm(w))
    if (words.length < 1 || words.length > 2)
      throw new Error("Hãy nộp 1 đáp án (hoặc 2 nếu dùng quyền thêm đáp án).")
    /* answerMatch tách khỏi semanticSimilarity: đáp án nhập tự do, nhưng chỉ tính ĐÚNG khi
     * khớp keyword chuẩn hoặc biến thể đã duyệt sẵn (hwIsCorrect) — điểm tương đồng cao
     * không tự động tính là đoán đúng, và danh sách đáp án không tự mở rộng theo lượt gửi. */
    for (const w of words) {
      if (!w) throw new Error("Đáp án trống — hãy nhập một từ hoặc cụm từ tiếng Việt.")
      if (w.length > HW_MAX_INPUT)
        throw new Error(`Đáp án quá dài — tối đa ${HW_MAX_INPUT} ký tự mỗi đáp án.`)
    }
    if (words.length === 2 && words[0] === words[1]) throw new Error("Hai đáp án phải khác nhau.")
    if (words.length === 2) {
      const extraUsed = (state.hwExtraUsed = state.hwExtraUsed || {})
      if (extraUsed[pid])
        throw new Error(
          "Bạn đã dùng quyền thêm đáp án cho từ bí mật này rồi (mỗi người một lần cho mỗi từ bí mật).",
        )
      const pieces = (state.hwPieces = state.hwPieces || {})
      if ((pieces[pid] || 0) < 1) throw new Error("Bạn không còn Piece để mua đáp án thêm.")
      pieces[pid] = (pieces[pid] || 0) - 1
      ;(state.hwSpent = state.hwSpent || {})[pid] = ((state.hwSpent || {})[pid] || 0) + 1
      extraUsed[pid] = true
    }
    subs[pid] = words
    const guessers = state.order.filter((t) => t !== setter)
    if (guessers.every((t) => subs[t])) {
      const done = hwResolveBatch(room, state)
      return done || { ...NF, message: state.message }
    }
    state.message = `${nameOf(room, pid)} đã nộp đáp án — đang chờ công bố khi mọi người cùng nộp hoặc hết giờ.`
    return { ...NF, message: state.message }
  }
  throw new Error("Hành động không hợp lệ.")
}
