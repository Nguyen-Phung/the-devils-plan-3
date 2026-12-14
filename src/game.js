import { CB_CONFIGS, cbGenStack } from "./rules/cubes.js"
import { CL_BOARD_DEFS, clFixedPieces } from "./rules/colorlink.js"
import { GAMES } from "./catalog.js"
import { HS_START_CHIPS } from "./rules/hitstay.js"
import { HW_SCORER_VERSION, hwDealEnvelopes } from "./rules/hiddenword.js"
import { NF, rand, shuffle } from "./shared.js"
import {
  WG_PLACE_ORDER_2,
  WG_PLACE_ORDER_3,
  WG_TURN_MS,
  wgBreaksFor,
  wgInitialPieces2P,
} from "./rules/wallgo.js"
import { cbApply } from "./engines/cubes.js"
import { clApply } from "./engines/colorlink.js"
import { eqApply } from "./engines/equation.js"
import { hsApply, hsStartHand } from "./engines/hitstay.js"
import { hwApply } from "./engines/hiddenword.js"
import { wgApply } from "./engines/wallgo.js"
export function initGameState(game, order, room) {
  if (
    !Object.hasOwn(GAMES, game) ||
    order.length < GAMES[game].min ||
    order.length > GAMES[game].max ||
    new Set(order).size !== order.length
  )
    throw new Error("Danh sách người chơi không hợp lệ.")
  const base = { kind: game, order, finished: false, recorded: false, message: "" }
  if (game === "wallgo") {
    const n = order.length,
      is2 = n === 2
    return {
      ...base,
      pieces: is2 ? wgInitialPieces2P() : [],
      walls: [],
      breaks: order.map(() => wgBreaksFor(n)),
      turnIdx: 0,
      phase: "place",
      placeSeq: [...(is2 ? WG_PLACE_ORDER_2 : WG_PLACE_ORDER_3)],
      placeIdx: 0,
      round: 1,
      scores: order.map(() => 0),
      largest: order.map(() => 0),
      neutral: 49,
      turnDeadline: Date.now() + WG_TURN_MS,
      log: [
        is2
          ? "Trận 2 người: quân tròn đã đặt sẵn — A ở B2 & F6, B ở F2 & B6. Đặt quân vuông theo thứ tự A → B → B → A. Trận này không có lượt phá tường."
          : "Trận 3 người: đặt quân theo thứ tự A → B → C → C → B → A; mỗi người 1 quân tròn + 1 quân vuông và 1 lượt phá tường cho cả ván.",
      ],
      message: is2
        ? "Giai đoạn đặt quân vuông: người chơi A đặt quân vuông đầu tiên lên một ô trống."
        : "Giai đoạn đặt quân: người chơi A chọn một loại quân (tròn hoặc vuông) và một ô trống để đặt.",
    }
  }
  if (game === "hitstay") {
    const hsPlayers = {}
    for (const pid of order)
      hsPlayers[pid] = {
        chips: HS_START_CHIPS + ((room.lb[pid] && room.lb[pid].pieces) || 0),
        hand: [],
        publicIdx: -1,
        folded: false,
        stayed: false,
        out: false,
        betRound: 0,
        betTotal: 0,
        acted: false,
      }
    const st = {
      ...base,
      round: 1,
      pot: 0,
      phase: "reveal",
      hsDeadline: Date.now() + 90000,
      hsPlayers,
      eliminated: [],
      log: [
        "Bàn Hit, Stay bắt đầu — chip khởi đầu của mỗi người = 30 chip + số Piece họ mang vào trận (Piece tích lũy trong phòng). Trận đấu tới khi chỉ còn một người còn chip.",
      ],
    }
    hsStartHand(st)
    return st
  }
  if (game === "equation") {
    return {
      ...base,
      eqPhase: "create",
      eqSecrets: {},
      eqAuto: {},
      eqPending: {},
      eqRound: 1,
      eqVan: 1,
      eqDeadline: Date.now() + 5 * 60 * 1000,
      guesses: Object.fromEntries(order.map((t) => [t, []])),
      message:
        "Giai đoạn tạo đề (5 phút): mỗi người tự tạo một phương trình bí mật đúng 9 ô cho đối thủ đoán. Hết giờ mà chưa có đề hợp lệ, hệ thống sẽ tự tạo một đề hợp lệ cho người đó.",
    }
  }
  if (game === "colorlink") {
    const boardIdx = rand(CL_BOARD_DEFS.length)
    const def = CL_BOARD_DEFS[boardIdx]
    const first = rand(2)
    return {
      ...base,
      clPhase: "place",
      clRound: 1,
      clScores: [0, 0],
      clBoardIdx: boardIdx,
      clPieces: clFixedPieces(def),
      clProofPieces: {},
      clPaths: {},
      clTurnIdx: first,
      clFirstIdx: first,
      clTurnCount: 0,
      clLastPlacer: null,
      clChallenger: null,
      clProver: null,
      clChooser: null,
      clDeadline: Date.now() + 180000,
      clRoundWinner: null,
      clRoundReason: "",
      clLog: [`Ván 1 trên bàn “${def.name}”. Tung đồng xu chọn người đi trước; lượt mở đầu đặt đúng 1 quân.`],
      message: `Ván 1 — bàn “${def.name}”. Người thắng tung đồng xu đi trước và đặt 1 quân mở đầu (3 phút).`,
    }
  }
  if (game === "cubes") {
    return {
      ...base,
      round: 1,
      stacks: CB_CONFIGS.map((cfg) => cbGenStack(cfg)),
      roundStartedAt: Date.now(),
      answers: {},
      cbScores: Object.fromEntries(order.map((t) => [t, 0])),
      message: "Đếm thật nhanh — đúng và nhanh tay nhất sẽ giành điểm cao nhất.",
    }
  }
  if (game === "hiddenword") {
    const envelopes = hwDealEnvelopes(order.length)
    const shuffled = shuffle(order)
    return {
      ...base,
      hwPhase: "pick",
      hwVong: 1,
      hwOrder: shuffled,
      hwSetterIdx: 0,
      hwBatch: 1,
      hwEnvelopes: Object.fromEntries(order.map((t, i) => [t, envelopes[i]])),
      hwUsedWords: Object.fromEntries(order.map((t) => [t, []])),
      hwPicks: {},
      hwHints: [],
      hwBatchHints: [],
      hwSubmissions: {},
      hwRevealed: [],
      hwScores: Object.fromEntries(order.map((t) => [t, 0])),
      hwPieces: Object.fromEntries(order.map((t) => [t, (room.lb[t] && room.lb[t].pieces) || 0])),
      hwSpent: Object.fromEntries(order.map((t) => [t, 0])),
      hwExtraUsed: {},
      hwTurnSetterPoints: 0,
      hwLastTurn: null,
      hwDeadline: Date.now() + 180000,
      hwScorer: HW_SCORER_VERSION,
      hwPendingHint: null,
      hwModelStatus: { status: "idle", progress: 0, error: "" },
      message:
        "Vòng 1 — mỗi người nhận một phong bì riêng gồm 5 danh từ. Hãy chọn 1 từ trong phong bì của bạn làm từ bí mật cho lượt ra đề của mình (chỉ bạn thấy phong bì của mình).",
    }
  }
  return base
}

export function applyGameAction(room, state, pid, action) {
  if (state.finished) return NF
  if (!state.order.includes(pid) || !action || typeof action.type !== "string")
    throw new Error("Sai người chơi hoặc hành động.")
  switch (state.kind) {
    case "wallgo":
      return wgApply(room, state, pid, action)
    case "hitstay": {
      const result = hsApply(room, state, pid, action)
      state.hsDeadline = state.finished ? 0 : Date.now() + 90000
      return result
    }
    case "equation":
      return eqApply(room, state, pid, action)
    case "colorlink":
      return clApply(room, state, pid, action)
    case "cubes":
      return cbApply(room, state, pid, action)
    case "hiddenword":
      return hwApply(room, state, pid, action)
    default:
      throw new Error("Game không hợp lệ.")
  }
}
