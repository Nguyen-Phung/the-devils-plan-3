import { GAMES } from "../catalog.js"
import { NF, nameOf, rand } from "../shared.js"
import {
  hsAnteForRound,
  hsBuildDeck,
  hsHandSum,
  hsRollLimit,
  hsShowdownWinners,
  hsSplitPot,
} from "../rules/hitstay.js"
export function hsContenders(state) {
  return state.order.filter((t) => {
    const p = state.hsPlayers[t]
    return p && !p.out && !p.folded
  })
}
export function hsFindActor(state, fromIdx) {
  const order = state.order,
    n = order.length,
    cur = state.currentBet || 0
  for (let k = 0; k < n; k++) {
    const i = (fromIdx + k) % n
    const p = state.hsPlayers[order[i]]
    if (!p || p.out || p.folded || p.chips <= 0) continue
    if (p.acted && p.betRound === cur) continue
    return i
  }
  return -1
}
export function hsBettingSettled(state) {
  const cur = state.currentBet || 0
  return hsContenders(state).every((t) => {
    const p = state.hsPlayers[t]
    return p.chips <= 0 || (p.acted && p.betRound === cur)
  })
}
export function hsNextHitActor(state, afterIdx) {
  const order = state.order,
    n = order.length
  for (let k = 1; k <= n; k++) {
    const i = (afterIdx + k) % n
    const p = state.hsPlayers[order[i]]
    if (p && !p.out && !p.folded && !p.stayed) return i
  }
  return -1
}
export function hsStartHand(state) {
  const order = state.order,
    players = state.hsPlayers,
    n = order.length,
    round = state.round || 1
  if (round <= 1 || state.dealerIdx === undefined) {
    const alive = order.map((t, i) => (players[t] && !players[t].out ? i : -1)).filter((i) => i >= 0)
    state.dealerIdx = alive[rand(alive.length)] ?? 0
  } else {
    let d = state.dealerIdx
    for (let k = 0; k < n; k++) {
      d = (d + 1) % n
      if (players[order[d]] && !players[order[d]].out) break
    }
    state.dealerIdx = d
  }
  state.log = state.log.slice(-32)
  state.currentBet = 0
  state.betCap = 0
  const ante = hsAnteForRound(round)
  state.limit = hsRollLimit()
  const deck = hsBuildDeck()
  state.pot = 0
  for (const tok of order) {
    const p = players[tok]
    p.hand = []
    p.publicIdx = -1
    p.folded = false
    p.stayed = false
    p.betRound = 0
    p.betTotal = 0
    p.acted = false
    if (p.out) continue
    const pay = Math.min(ante, p.chips)
    p.chips -= pay
    p.betTotal += pay
    state.pot += pay
    p.hand = [deck.pop(), deck.pop(), deck.pop()]
  }
  state.deck = deck
  state.showdownDone = false
  state.phase = "reveal"
  state.turnIdx = state.dealerIdx
  ;(state.log = state.log || []).push(
    `— Ván ${round}: góp bắt buộc ${ante} chip · 🎲 xúc xắc ra ${state.limit} (giới hạn của ván) · pot ${state.pot} chip. Mỗi người xem 3 lá của mình và chọn 1 lá công khai.`,
  )
}
export function hsBeginBetting(room, state, which) {
  const players = state.hsPlayers,
    contenders = hsContenders(state)
  for (const t of contenders) {
    players[t].betRound = 0
    players[t].acted = false
  }
  state.currentBet = 0
  const stacks = contenders.map((t) => players[t].chips).filter((c) => c > 0)
  state.betCap = stacks.length ? Math.min(...stacks) : 0
  state.phase = which
  const actor = hsFindActor(state, state.dealerIdx || 0)
  if (actor < 0 || stacks.length < 2) {
    ;(state.log = state.log || []).push(
      which === "bet1"
        ? "Không đủ hai người còn chip để cược — bỏ qua vòng cược 1."
        : "Không đủ hai người còn chip để cược — bỏ qua vòng cược 2.",
    )
    return which === "bet1" ? hsBeginHitStay(room, state) : hsShowdown(room, state)
  }
  state.turnIdx = actor
  return { ...NF, message: which === "bet1" ? "Sang vòng cược 1." : "Sang vòng cược 2." }
}
export function hsBeginHitStay(room, state) {
  for (const t of hsContenders(state)) state.hsPlayers[t].stayed = false
  state.phase = "hitstay"
  if (!(state.deck || []).length) {
    ;(state.log = state.log || []).push(
      "Bộ bài đã hết ngay đầu giai đoạn rút — chuyển thẳng sang vòng cược 2.",
    )
    return hsBeginBetting(room, state, "bet2")
  }
  state.turnIdx = hsNextHitActor(state, (state.dealerIdx || 0) - 1)
  return { ...NF, message: "Sang giai đoạn Hit / Stay." }
}
export function hsAfterBet(room, state) {
  if (hsContenders(state).length === 1) return hsAwardUncontested(room, state)
  if (hsBettingSettled(state))
    return state.phase === "bet1" ? hsBeginHitStay(room, state) : hsShowdown(room, state)
  const next = hsFindActor(state, (state.turnIdx || 0) + 1)
  if (next >= 0) state.turnIdx = next
  return { ...NF, message: "Đã ghi nhận hành động cược." }
}
export function hsAfterHit(room, state) {
  if (!(state.deck || []).length) {
    ;(state.log = state.log || []).push("Bộ bài đã hết — kết thúc giai đoạn rút bài, sang vòng cược 2.")
    return hsBeginBetting(room, state, "bet2")
  }
  const next = hsNextHitActor(state, state.turnIdx || 0)
  if (next < 0) return hsBeginBetting(room, state, "bet2")
  state.turnIdx = next
  return { ...NF, message: "Đã ghi nhận." }
}
export function hsAwardUncontested(room, state) {
  const winner = hsContenders(state)[0]
  const pot = state.pot || 0
  state.hsPlayers[winner].chips += pot
  state.pot = 0
  ;(state.log = state.log || []).push(
    `Mọi người khác đều Fold — ${nameOf(room, winner)} nhận toàn bộ pot ${pot} chip, ván kết thúc ngay.`,
  )
  return hsEndHand(room, state)
}
export function hsShowdown(room, state) {
  state.showdownDone = true
  const players = state.hsPlayers,
    order = state.order,
    log = (state.log = state.log || [])
  const contenders = hsContenders(state)
  const entries = contenders.map((t) => ({
    idx: order.indexOf(t),
    sum: hsHandSum(players[t].hand),
    count: players[t].hand.length,
  }))
  const limit = state.limit || 0
  for (const e of entries) {
    const t = order[e.idx]
    log.push(
      `So bài — ${nameOf(room, t)}: tổng ${e.sum} với ${e.count} lá${e.sum > limit ? ` (vượt giới hạn ${limit})` : ""}: [${players[t].hand.map((c) => c.v).join(", ")}].`,
    )
  }
  const payouts = hsPayouts(players, order, entries, limit, state.dealerIdx)
  for (const [idx, amt] of payouts) players[order[idx]].chips += amt
  log.push(
    "Chia pot theo mức góp: " + [...payouts].map(([i, v]) => nameOf(room, order[i]) + " +" + v).join(", "),
  )
  state.pot = 0
  return hsEndHand(room, state)
}
export function hsEndHand(room, state) {
  const players = state.hsPlayers,
    order = state.order,
    log = (state.log = state.log || [])
  const newlyOut = order.filter((t) => !players[t].out && players[t].chips <= 0)
  for (const t of newlyOut) {
    players[t].out = true
    log.push(`${nameOf(room, t)} đã hết chip và rời bàn.`)
  }
  if (newlyOut.length) {
    const dealer = state.dealerIdx || 0
    const dist = (t) => (order.indexOf(t) - dealer + order.length) % order.length
    const sorted = [...newlyOut].sort((a, b) => dist(b) - dist(a))
    state.eliminated = [...(state.eliminated || []), ...sorted]
  }
  const alive = order.filter((t) => !players[t].out)
  if (alive.length > 1) {
    state.phase = "roundEnd"
    return { ...NF, message: "Ván kết thúc." }
  }
  state.finished = true
  state.phase = "finished"
  state.ranking = [...alive, ...[...(state.eliminated || [])].reverse()]
  state.winnerTokens = alive.filter((t) => room.players.some((m) => m.pid === t))
  state.draw = false
  state.message = alive.length
    ? `${nameOf(room, alive[0])} là người cuối cùng còn chip — thắng cả bàn Hit, Stay!`
    : "Cả bàn cùng hết chip — không còn người thắng."
  log.push(state.message)
  return {
    finished: true,
    winnerTokens: state.winnerTokens,
    winPieces: GAMES.hitstay.winPieces,
    message: state.message,
  }
}
export function hsApply(room, state, pid, action) {
  const players = state.hsPlayers,
    me = players[pid]
  if (!me) throw new Error("Bạn không có ở bàn này.")
  const order = state.order,
    log = (state.log = state.log || []),
    phase = state.phase || ""
  if (phase === "reveal") {
    if (action.type === "skip") {
      const absent = order.find((t) => {
        const p = players[t]
        return !p.out && p.publicIdx < 0 && !room.players.some((m) => m.pid === t && m.online)
      })
      if (!absent) throw new Error("Không có ai vắng mặt cần chọn hộ.")
      const p = players[absent]
      p.publicIdx = p.hand.reduce((bi, c, i) => (c.v > p.hand[bi].v ? i : bi), 0)
      log.push(`${nameOf(room, absent)} vắng mặt — hệ thống chọn hộ lá công khai.`)
      if (order.every((t) => players[t].out || players[t].publicIdx >= 0))
        return hsBeginBetting(room, state, "bet1")
      return { ...NF, message: "Đã chọn hộ lá công khai." }
    }
    if (action.type !== "reveal") throw new Error("Đang chờ mọi người chọn lá công khai.")
    if (me.out) throw new Error("Bạn đã bị loại khỏi trận.")
    if (me.publicIdx >= 0) throw new Error("Bạn đã chọn lá công khai rồi.")
    const idx = action.piece ?? -1
    if (!Number.isInteger(idx) || idx < 0 || idx > 2 || !me.hand[idx])
      throw new Error("Hãy chọn 1 trong 3 lá của bạn để công khai.")
    me.publicIdx = idx
    log.push(`${nameOf(room, pid)} đã chọn lá công khai.`)
    if (order.every((t) => players[t].out || players[t].publicIdx >= 0))
      return hsBeginBetting(room, state, "bet1")
    return { ...NF, message: "Đã ghi nhận lá công khai — chờ mọi người chọn xong." }
  }
  if (phase === "bet1" || phase === "bet2") {
    const turnPid = order[state.turnIdx ?? -1]
    if (action.type === "skip") {
      if (!turnPid || room.players.some((m) => m.pid === turnPid && m.online))
        throw new Error("Người tới lượt vẫn đang ở trong phòng.")
      const tp = players[turnPid]
      const toCall = (state.currentBet || 0) - tp.betRound
      if (toCall <= 0) {
        tp.acted = true
        log.push(`${nameOf(room, turnPid)} vắng mặt — tự động Check.`)
      } else {
        tp.folded = true
        log.push(`${nameOf(room, turnPid)} vắng mặt — tự động Fold.`)
      }
      return hsAfterBet(room, state)
    }
    if (turnPid !== pid) throw new Error("Chưa tới lượt cược của bạn.")
    if (me.folded || me.out) throw new Error("Bạn không còn tranh pot ở ván này.")
    if (me.chips <= 0) throw new Error("Bạn đã all-in — không cần hành động thêm.")
    const cur = state.currentBet || 0,
      toCall = cur - me.betRound
    if (action.type === "check") {
      if (toCall > 0) throw new Error(`Cần theo thêm ${toCall} chip — hãy Call, Raise hoặc Fold.`)
      me.acted = true
      log.push(`${nameOf(room, pid)} Check.`)
    } else if (action.type === "call") {
      if (toCall <= 0) throw new Error("Không cần theo thêm — hãy Check.")
      const pay = Math.min(toCall, me.chips)
      me.chips -= pay
      me.betRound += pay
      me.betTotal += pay
      state.pot = (state.pot || 0) + pay
      me.acted = true
      log.push(`${nameOf(room, pid)} Call +${pay} chip${me.chips <= 0 ? " (all-in)" : ""}.`)
    } else if (action.type === "raise") {
      const raiseTo = action.amount || 0,
        cap = state.betCap || 0
      if (!Number.isSafeInteger(raiseTo) || raiseTo <= cur)
        throw new Error("Raise phải cao hơn mức cược hiện tại của vòng.")
      if (raiseTo > cap)
        throw new Error(
          `Trần cược vòng này là ${cap} chip — chốt theo người ít chip nhất còn tranh pot lúc đầu vòng.`,
        )
      const cost = raiseTo - me.betRound
      if (cost > me.chips) throw new Error("Bạn không đủ chip cho mức Raise này.")
      me.chips -= cost
      me.betRound = raiseTo
      me.betTotal += cost
      state.pot = (state.pot || 0) + cost
      state.currentBet = raiseTo
      for (const t of hsContenders(state)) players[t].acted = t === pid
      log.push(
        `${nameOf(room, pid)} Raise — tổng cược vòng này lên ${raiseTo} chip (trả thêm ${cost})${me.chips <= 0 ? " (all-in)" : ""}.`,
      )
    } else if (action.type === "fold") {
      me.folded = true
      log.push(`${nameOf(room, pid)} Fold — chip đã góp vẫn nằm trong pot.`)
    } else throw new Error("Hành động cược không hợp lệ.")
    return hsAfterBet(room, state)
  }
  if (phase === "hitstay") {
    const turnPid = order[state.turnIdx ?? -1]
    if (action.type === "skip") {
      if (!turnPid || room.players.some((m) => m.pid === turnPid && m.online))
        throw new Error("Người tới lượt vẫn đang ở trong phòng.")
      players[turnPid].stayed = true
      log.push(`${nameOf(room, turnPid)} vắng mặt — tự động Stay.`)
      return hsAfterHit(room, state)
    }
    if (turnPid !== pid) throw new Error("Chưa tới lượt rút bài của bạn.")
    if (action.type === "hit") {
      const deck = state.deck || []
      if (!deck.length) throw new Error("Bộ bài đã hết.")
      const card = deck.pop()
      me.hand.push(card)
      log.push(`${nameOf(room, pid)} Hit — nhận lá ${card.v} (lá ngửa, mọi người đều thấy).`)
    } else if (action.type === "stay") {
      me.stayed = true
      log.push(`${nameOf(room, pid)} Stay — dừng rút bài trong ván này.`)
    } else throw new Error("Hãy chọn Hit hoặc Stay.")
    return hsAfterHit(room, state)
  }
  if (phase === "roundEnd") {
    if (action.type !== "next") throw new Error("Ván đã kết thúc — hãy bấm sang ván tiếp theo.")
    state.round = (state.round || 1) + 1
    hsStartHand(state)
    return { ...NF, message: `Sang ván ${state.round}.` }
  }
  throw new Error("Hành động không hợp lệ.")
}

// Side pots include folded contributions. If everyone at a tier folded, return unmatched chips.
export function hsPayouts(players, order, entries, limit, dealer) {
  const totals = order.map((t) => players[t].betTotal)
  const result = new Map()
  let previous = 0
  for (const level of [...new Set(totals)].sort((a, b) => a - b)) {
    if (!level) continue
    const paid = totals.flatMap((v, i) => (v >= level ? [i] : []))
    const eligible = entries.filter((e) => paid.includes(e.idx))
    const winners = eligible.length ? hsShowdownWinners(eligible, limit) : paid
    for (const [i, amount] of hsSplitPot((level - previous) * paid.length, winners, dealer, order.length)) {
      result.set(i, (result.get(i) || 0) + amount)
    }
    previous = level
  }
  return result
}
