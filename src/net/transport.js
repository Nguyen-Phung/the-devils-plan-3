import { cleanName, roomCode, randomId, safePacket, acceptEnvelope, turnKey, freshView } from "./protocol.js"
import { read, save } from "../storage.js"
const prefix = "astra2-"
const send = (link, data) => {
  if (link?.open)
    try {
      link.send(data)
    } catch {
      link.close()
    }
}
export class Transport {
  constructor(callbacks) {
    Object.assign(this, callbacks)
    this.seats = new Map()
    this.links = new Map()
    this.retries = 0
    this.rev = -1
  }
  async connect(room, code, name) {
    this.room = room
    this.code = code
    this.name = name
    // ICE close events can be delayed for minutes on a sleeping device.
    this.pulse = setInterval(() => {
      if (room || !this.link?.open) return
      if (Date.now() - this.heard > 14000) {
        this.link.close()
        this.retry()
        return
      }
      send(this.link, { t: "ping" })
    }, 3000)
    this.watchdog()
    try {
      const { Peer } = await import("./peer.js")
      if (this.closed) return
      const p = (this.peer = new Peer(room ? prefix + code : undefined, { debug: 0 }))
      p.on("open", () => {
        if (this.closed) return
        if (room) {
          clearTimeout(this.timer)
          this.broadcast()
        } else if (!this.link?.open) this.join()
      })
      p.on("connection", (link) => (room && !this.closed ? this.incoming(link) : link.close()))
      p.on("disconnected", () => {
        if (this.closed || p.destroyed) return
        this.notice("Đang kết nối lại dịch vụ tìm phòng…")
        this.signal = setTimeout(() => {
          if (!p.destroyed && p.disconnected) p.reconnect()
        }, 1500)
      })
      p.on("error", (err) => {
        if (this.closed) return
        if (
          room &&
          err.type === "unavailable-id" &&
          this.rev < 0 &&
          (this.attempts = (this.attempts || 0) + 1) < 5
        ) {
          clearInterval(this.pulse)
          p.destroy()
          room.code = roomCode()
          this.connect(room, room.code, name)
          return
        }
        if (!room && err.type === "peer-unavailable" && this.rev >= 0) this.retry()
        else if (!room || this.rev < 0)
          this.error(
            err.type === "peer-unavailable"
              ? "Không tìm thấy phòng. Hãy kiểm tra mã."
              : "Chưa kết nối được PeerJS (" + err.type + "). Vui lòng thử lại.",
          )
        else this.notice("Dịch vụ tìm phòng bị gián đoạn.")
      })
    } catch {
      this.error("Không tải được PeerJS. Hãy thử lại.")
    }
  }
  watchdog() {
    clearTimeout(this.timer)
    this.timer = setTimeout(() => this.error("Quá 20 giây chưa kết nối được phòng."), 20000)
  }
  publish(pid, view) {
    this.rev = view.rev
    send(this.links.get(pid), { t: "view", view })
  }
  incoming(link) {
    const room = this.room
    let pid,
      session = { seq: 0 },
      start = 0,
      messages = 0,
      lastSeen = Date.now()
    const monitor = setInterval(() => {
      if (Date.now() - lastSeen > 24000) {
        clearInterval(monitor)
        link.close()
      }
    }, 5000)
    const timer = setTimeout(() => {
      if (!pid) link.close()
    }, 10000)
    const reject = (msg) => {
      send(link, { t: "reject", msg })
      setTimeout(() => link.close(), 200)
    }
    link.on("data", (packet) => {
      if (this.closed || !safePacket(packet)) return
      lastSeen = Date.now()
      if (Date.now() - start > 1000) {
        start = Date.now()
        messages = 0
      }
      if (++messages > 40) {
        link.close()
        return
      }
      if (!pid) {
        const name = cleanName(packet.name)
        if (packet.t !== "hello" || !name) return reject("Tên không hợp lệ.")
        let member = this.seats.get(packet.token)
        if (!member) {
          if (room.status !== "lobby") return reject("Trận đã bắt đầu. Hãy chờ chủ phòng về sảnh.")
          if (room.players.length >= 6) return reject("Phòng đã đủ 6 người.")
          member = { pid: "p" + randomId(), name, online: true }
          room.players.push(member)
        } else {
          this.seats.delete(packet.token)
          member.online = true
          member.name = name
        }
        clearTimeout(timer)
        pid = member.pid
        const old = this.links.get(pid)
        this.links.set(pid, link)
        old?.close()
        const token = randomId()
        this.seats.set(token, member)
        send(link, { t: "welcome", pid, token })
        this.broadcast()
        return
      }
      if (this.links.get(pid) !== link) return
      if (packet.t === "ping") {
        send(link, { t: "pong" })
        return
      }
      if (packet.t === "bye" && room.status === "lobby") {
        this.evict(pid)
        return
      }
      if (
        packet.t !== "action" ||
        room.status !== "playing" ||
        !acceptEnvelope(session, packet, room.match, turnKey(room.state))
      ) {
        send(link, { t: "error", msg: "Lượt đã thay đổi hoặc dữ liệu không hợp lệ." })
        return
      }
      this.onAction(pid, packet.action)
    })
    const offline = () => {
      clearInterval(monitor)
      clearTimeout(timer)
      if (this.closed || !pid || this.links.get(pid) !== link) return
      this.links.delete(pid)
      const member = room.players.find((p) => p.pid === pid)
      if (member) member.online = false
      this.broadcast()
    }
    link.on("close", offline)
    link.on("error", offline)
  }
  evict(pid) {
    if (this.room.status !== "lobby" || pid === this.room.hostPid) return
    for (const [key, p] of this.seats) if (p.pid === pid) this.seats.delete(key)
    this.room.players = this.room.players.filter((p) => p.pid !== pid)
    const link = this.links.get(pid)
    this.links.delete(pid)
    link?.close()
    this.broadcast()
  }
  join() {
    clearTimeout(this.retryTimer)
    this.retryTimer = null
    this.watchdog()
    const link = (this.link = this.peer.connect(prefix + this.code, {
      reliable: true,
      serialization: "json",
    }))
    const active = () => !this.closed && link === this.link
    this.seq = 0
    this.heard = Date.now()
    link.on("open", () => {
      if (active()) send(link, { t: "hello", name: this.name, token: read(this.code, true) })
    })
    link.on("data", (data) => {
      if (!active() || !safePacket(data, 260000)) return
      this.heard = Date.now()
      if (data.t === "pong") return
      if (data.t === "welcome" && /^p[a-f0-9]{32}$/.test(data.pid) && /^[a-f0-9]{32}$/.test(data.token)) {
        this.pid = data.pid
        save(this.code, data.token, true)
      } else if (data.t === "view" && this.pid && freshView(data.view, this.code, this.pid, this.rev)) {
        this.rev = data.view.rev
        this.retries = 0
        clearTimeout(this.timer)
        try {
          this.onView(data.view, this.pid)
        } catch {
          this.error("Dữ liệu phòng không hợp lệ.")
        }
      } else if (data.t === "reject") this.error(String(data.msg))
      else if (data.t === "error") this.notice(String(data.msg))
    })
    const lost = () => {
      if (active()) this.retry()
    }
    link.on("close", lost)
    link.on("error", lost)
  }
  retry() {
    if (this.retryTimer || this.closed) return
    if (++this.retries > 4) {
      this.error("Mất kết nối với chủ phòng. Có thể nhập lại mã nếu phòng còn mở.")
      return
    }
    this.notice("Mất kết nối. Đang nối lại (" + this.retries + "/4)…")
    this.retryTimer = setTimeout(() => this.join(), this.retries * 700)
  }
  submit(action, view) {
    if (!this.link?.open) return this.notice("Đang chờ kết nối lại.")
    send(this.link, { t: "action", seq: ++this.seq, match: view.match, turn: view.turn, action })
  }
  warn(pid, msg) {
    send(this.links.get(pid), { t: "error", msg })
  }
  close() {
    this.closed = true
    clearInterval(this.pulse)
    clearTimeout(this.timer)
    clearTimeout(this.signal)
    clearTimeout(this.retryTimer)
    if (!this.room) send(this.link, { t: "bye" })
    this.peer?.destroy()
  }
}
