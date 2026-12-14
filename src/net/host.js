import { sanitizeState } from "./view.js"
import { turnKey, validAction } from "./protocol.js"
import { applyGameAction, initGameState } from "../game.js"
import { CB_CONFIGS } from "../rules/cubes.js"
import { GAMES } from "../catalog.js"
import { hwCheckHint, HW_BANK_MAP, hwLeaks, HW_MAX_HINTS } from "../rules/hiddenword.js"
import { hwSetterPid } from "../engines/hiddenword.js"
import { Model } from "../ai/model.js"

export function deadline(s) {
  return s.kind === "cubes"
    ? s.roundStartedAt + CB_CONFIGS[s.round - 1].time * 1000
    : s.turnDeadline || s.hsDeadline || s.eqDeadline || s.hwDeadline || s.clDeadline
}
export function timeoutAction(s) {
  if (s.kind === "wallgo") return { type: "timeout" }
  if (s.kind === "cubes") return { type: "expire" }
  if (s.kind !== "hitstay") return { type: "tick" }
  if (s.phase === "roundEnd") return { type: "next" }
  if (s.phase === "reveal") return { type: "reveal", piece: 0 }
  if (s.phase === "hitstay") return { type: "stay" }
  return { type: s.hsPlayers[s.order[s.turnIdx]].betRound < s.currentBet ? "fold" : "check" }
}
export function credit(room, result) {
  const s = room.state
  if (s.recorded) return
  s.recorded = true
  room.status = "finished"
  for (const pid of s.order) {
    const p = room.players.find((x) => x.pid === pid)
    const entry = (room.lb[pid] ??= { name: p.name, pieces: 0, wins: 0, matches: 0 })
    entry.name = p.name
    entry.matches++
    entry.pieces -= s.hwSpent?.[pid] || 0
    if (result.winnerTokens.includes(pid)) {
      entry.pieces += result.winPieces
      entry.wins++
    }
  }
}
export class Host {
  constructor(code, pid, name, onView, notice) {
    this.room = {
      code,
      hostPid: pid,
      players: [{ pid, name, online: true }],
      match: 0,
      rev: 0,
      game: null,
      state: {},
      status: "lobby",
      lb: {},
    }
    this.notice = notice
    this.onView = onView
    this.model = new Model((status) => {
      if (this.room.state.kind === "hiddenword" && this.room.status === "playing") {
        this.room.state.hwModelStatus = status
        this.broadcast()
      }
    })
    this.timer = setInterval(() => this.tick(), 300)
  }
  view(pid) {
    const { code, status, game, players, state, lb, hostPid, match, rev } = this.room
    return {
      code,
      status,
      game,
      match,
      rev,
      now: Date.now(),
      turn: turnKey(state),
      isHost: pid === hostPid,
      players: players.map((p) => ({ ...p, isHost: p.pid === hostPid, isMe: p.pid === pid })),
      state: state.kind ? sanitizeState(state, pid, status === "finished") : {},
      lb: Object.entries(lb)
        .map(([pid, v]) => ({ pid, ...v }))
        .sort((a, b) => b.pieces - a.pieces || b.wins - a.wins),
    }
  }
  broadcast() {
    if (this.closed) return
    this.room.rev++
    for (const p of this.room.players)
      if (p.online && p.pid !== this.room.hostPid && p.pid !== "bot")
        this.net?.publish(p.pid, this.view(p.pid))
    this.onView(this.view(this.room.hostPid))
  }
  start() {
    const r = this.room
    if (r.status === "playing" || !GAMES[r.game]) return
    if (r.players.some((p) => !p.online))
      return this.notice("Chờ người chơi kết nối lại hoặc xóa ghế vắng trong sảnh.")
    r.state = initGameState(
      r.game,
      r.players.map((p) => p.pid),
      r,
    )
    r.status = "playing"
    r.match++
    if (r.game === "hiddenword") {
      r.state.hwModelStatus = this.model.status
      this.retryModel()
    }
    this.broadcast()
    this.schedule()
  }
  retryModel() {
    this.model.load().catch(() => this.schedule())
  }
  lobby() {
    this.cancelBot()
    this.room.state = {}
    this.room.status = "lobby"
    this.broadcast()
  }
  close() {
    this.closed = true
    clearInterval(this.timer)
    this.cancelBot()
    this.model.worker?.terminate()
  }
  cancelBot() {
    clearTimeout(this.botTimer)
    this.worker?.terminate()
    this.worker = null
    this.job = null
  }
  schedule() {
    const { state: s, code, status } = this.room
    if (this.closed || code !== "SOLO" || status !== "playing" || s.hwPendingHint) return
    const key = this.room.match + ":" + turnKey(s)
    if (key === this.job) return
    clearTimeout(this.botTimer)
    this.job = key
    const delay =
      s.kind === "cubes"
        ? [0, 10500, 8500, 6500, 5000][this.level]
        : s.phase === "roundEnd" || s.clPhase === "roundEnd"
          ? 3500
          : 650
    this.botTimer = setTimeout(() => {
      this.worker ??= new Worker(new URL("./bot.js", import.meta.url), { type: "module" })
      this.worker.onerror = () => {
        this.cancelBot()
        this.notice("Bot bị gián đoạn. Đang thử lại…")
        this.schedule()
      }
      this.worker.onmessage = ({ data }) => {
        if (this.closed || this.job !== data.id || this.room.state !== s) return
        this.job = null
        for (const action of data.actions) {
          if (this.room.state !== s || s.finished) break
          this.handle("bot", action)
        }
      }
      this.worker.postMessage({ state: sanitizeState(s, "bot", false), id: key, level: this.level })
    }, delay)
  }
  commit(pid, action) {
    const r = this.room,
      res = applyGameAction(r, r.state, pid, action)
    if (res.message) r.state.message = res.message
    if (res.finished) credit(r, res)
    this.broadcast()
    this.schedule()
  }
  tick() {
    const { state: s, status } = this.room
    if (status !== "playing" || !deadline(s) || Date.now() < deadline(s)) return false
    s.hwPendingHint = null
    const pid =
      s.kind === "hitstay" && s.phase === "reveal"
        ? s.order.find((t) => !s.hsPlayers[t].out && s.hsPlayers[t].publicIdx < 0)
        : s.order[s.turnIdx || 0]
    this.commit(pid, timeoutAction(s))
    return true
  }
  async handle(pid, action) {
    const r = this.room,
      s = r.state
    if (r.status !== "playing" || !validAction(action) || this.tick()) return
    const fail = (message) =>
      pid === r.hostPid || pid === "bot" ? this.notice(message) : this.net.warn(pid, message)
    let lock
    try {
      if (s.kind !== "hiddenword" || !["hwHint", "hwEndHints"].includes(action.type))
        return this.commit(pid, action)
      if (s.hwPendingHint || s.hwPhase !== "hint" || hwSetterPid(s) !== pid)
        throw Error("Chưa thể gửi gợi ý lúc này.")
      const ending = action.type === "hwEndHints"
      const word = ending ? "" : hwCheckHint(s, pid, action.word)
      if (ending && !s.hwBatchHints.length) throw Error("Hãy gửi ít nhất một gợi ý.")
      lock = s.hwPendingHint = { word, by: pid }
      this.broadcast()
      const current = () => !this.closed && r.state === s && s.hwPendingHint === lock && !this.tick()
      const unscored = this.model.status.status === "error"
      let pct = null,
        auto = null
      if (!unscored) {
        if (!ending) pct = await this.model.score(s.hwSecret, word)
        if (!current()) return
        if (ending || (s.hwBatchHints.length === HW_MAX_HINTS - 1 && pct < 95)) {
          for (const [candidate] of HW_BANK_MAP[s.hwSecret].assoc) {
            if (
              hwLeaks(s.hwSecret, candidate) ||
              candidate === word ||
              s.hwHints.some((h) => h.word === candidate)
            )
              continue
            const score = await this.model.score(s.hwSecret, candidate)
            if (!current()) return
            if (!auto || auto.pct < score) auto = { word: candidate, pct: score }
          }
        }
      }
      if (!current()) return
      s.hwPendingHint = null
      this.commit(pid, { type: action.type, word, _pct: pct, _unscored: unscored, _autoPick: auto })
    } catch (err) {
      if (this.closed || s !== r.state) return
      if (lock && s.hwPendingHint === lock) {
        s.hwPendingHint = null
        this.broadcast()
        this.schedule()
      }
      fail(err.message)
    }
  }
}
