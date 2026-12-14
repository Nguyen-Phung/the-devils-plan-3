import { GAMES } from "./catalog.js"
import { read, save } from "./storage.js"
import { Host } from "./net/host.js"
import { Transport } from "./net/transport.js"
import { randomId, roomCode, cleanName } from "./net/protocol.js"
import { library } from "./ui/library.js"
import { openRules } from "./ui/rules.js"
import { mountGame, newUI } from "./ui/boards.js"
import { audioButton, sfx } from "./ui/audio.js"
import { $, $$, toast, esc, showErr, openModal } from "./ui/components.js"
let view,
  host,
  net,
  myPid,
  ui,
  offset = 0,
  lb = []
const friends = $("#friends")
const levels = ["Mới chơi", "Thường", "Khó", "Cao thủ"]
const level = () => ([1, 2, 3, 4].includes(+read("level")) ? +read("level") : 2)
function difficulty(container) {
  container.innerHTML = `<label>Độ khó của bot &nbsp;<select id="level">${levels.map((name, i) => `<option value="${i + 1}" ${level() === i + 1 ? "selected" : ""}>${name}</option>`).join("")}</select></label>`
  $("select", container).onchange = (e) => {
    save("level", e.target.value)
    if (host) host.level = +e.target.value
  }
}
function updateClock() {
  $$("[data-countdown]").forEach((el) => {
    const s = Math.ceil(Math.max(0, +el.dataset.ts - Date.now() - offset) / 1000)
    el.textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0")
    el.classList.toggle("urgent", s <= 10)
  })
}
setInterval(updateClock, 300)
function select(game) {
  if (!host || host.room.status !== "lobby") return
  host.room.game = game
  host.broadcast()
  sfx.click()
}
function renderLobby() {
  const solo = view.code === "SOLO"
  $("#room-label").textContent = solo ? "Chế độ một người" : "Mã mời"
  $("#lobby-code").textContent = solo ? "Luyện tập" : view.code
  $("#copy-code-btn").hidden = solo
  $("#lobby-players").innerHTML = view.players
    .map(
      (p) =>
        `<div class="player-row"><span class="dot ${p.online ? "" : "off"}"></span><span class="nm">${esc(p.name)}${p.isMe ? " (bạn)" : ""}</span>${p.isHost && !solo ? '<span class="tag">Chủ phòng</span>' : ""}${p.online ? "" : view.isHost ? `<button class="btn small dark" data-evict="${p.pid}">Xóa ghế vắng</button>` : "Mất kết nối"}</div>`,
    )
    .join("")
  $$("[data-evict]").forEach((b) => (b.onclick = () => net.evict(b.dataset.evict)))
  $("#difficulty").innerHTML = ""
  if (solo) difficulty($("#difficulty"))
  $("#lobby-status").textContent =
    (view.game ? GAMES[view.game].desc + " " : "") +
    (view.isHost
      ? solo
        ? "Chọn trò rồi bấm Bắt đầu."
        : "Chia sẻ mã mời và giữ tab này mở."
      : "Chờ chủ phòng bắt đầu trận.")
}
function receive(v, pid = myPid) {
  if (v) {
    friends.close()
    if (!view) $("#toast").classList.remove("show")
  }
  const change = v?.status !== view?.status
  const before = view?.state,
    after = v?.state
  if (
    change ||
    v?.match !== view?.match ||
    before?.clRound !== after?.clRound ||
    before?.round !== after?.round ||
    before?.hwPhase !== after?.hwPhase
  )
    ui = newUI()
  if (before?.turnIdx !== after?.turnIdx) ui.wgSel = null
  if (change && v?.status === "finished") v.state.winnerTokens.includes(pid) ? sfx.win() : sfx.lose()
  if (v) {
    offset = v.now - Date.now()
    lb = v.lb
  }
  view = v
  myPid = pid
  const lobby = v?.status === "lobby"
  const playing = v && !lobby
  $("#view-home").classList.toggle("hidden", !!v)
  $("#view-lobby").classList.toggle("hidden", !lobby)
  $("#view-game").classList.toggle("hidden", !playing)
  $("#library").classList.toggle("hidden", !!playing)
  $("#my-pieces").textContent = lb.find((p) => p.pid === pid)?.pieces || 0
  if (lobby) renderLobby()
  if (!playing) library(v, (game) => (v ? select(game) : solo(game)), openRules)
  else
    mountGame({
      view,
      myPid,
      ui,
      act: (a) => {
        sfx.click()
        if (host) host.handle(pid, a)
        else net.submit(a, v)
      },
      rematch: () => host.start(),
      lobby: () => host.lobby(),
      hwRetryModel: () => host.retryModel(),
      updateClock,
    })
  if (change) {
    $("#modal-overlay").close()
    window.scrollTo(0, 0)
  }
}
function reset() {
  host?.close()
  net?.close()
  host = null
  net = null
  receive(null)
}
function solo(game) {
  reset()
  myPid = "p" + randomId()
  host = new Host("SOLO", myPid, cleanName(read("name")) || "Người chơi", receive, toast)
  host.room.players.push({ pid: "bot", name: "Bot", online: true })
  host.level = level()
  host.room.game = game || null
  host.broadcast()
}
function connect(create) {
  const name = cleanName($("#name-input").value)
  const code = create ? roomCode() : $("#join-code").value.trim().toUpperCase()
  const err = (msg) => showErr("#connect-error", msg)
  if (!name) return err("Hãy nhập tên hiển thị.")
  if (!/^[A-HJKMNP-Z2-9]{6}$/.test(code)) return err("Mã gồm 6 chữ hoặc số, loại trừ I, L, O, 0, 1.")
  save("name", name)
  reset()
  err("")
  myPid = "p" + randomId()
  if (create) host = new Host(code, myPid, name, receive, toast)
  const current = (net = new Transport({
    onView: receive,
    notice: toast,
    broadcast: () => host?.broadcast(),
    onAction: (pid, a) => host?.handle(pid, a),
    error: (message) => {
      if (current !== net) return
      reset()
      if (friends.open) err(message)
      else showErr("#home-err", message)
    },
  }))
  if (create) host.net = net
  toast("Đang kết nối…", 1200)
  net.connect(host?.room, code, name)
}
audioButton($("#sound-btn"))
$("#friends-btn").onclick = () => {
  showErr("#home-err", "")
  showErr("#connect-error", "")
  $("#name-input").value = read("name") || ""
  friends.showModal()
}
friends.onclose = () => {
  if (!view && net) reset()
}
$("#create-btn").onclick = () => connect(true)
$("#join-btn").onclick = () => connect(false)
$("#join-code").onkeydown = (e) => {
  if (e.key === "Enter") connect(false)
}
$("#solo-btn").onclick = () => solo()
$("#leave-btn").onclick = reset
$("#start-btn").onclick = () => host.start()
$("#copy-code-btn").onclick = async () => {
  try {
    await navigator.clipboard.writeText(view.code)
    toast("Đã sao chép mã phòng")
  } catch {
    toast("Mã phòng " + view.code)
  }
}
$("#game-help-btn").onclick = () => openRules(view.game)
$("#game-back-btn").onclick = () => {
  const leave = () => (host ? host.lobby() : reset())
  if (view.status === "finished") return leave()
  openModal(
    "Trận đang diễn ra",
    host ? "Trở về sảnh?" : "Rời phòng?",
    host
      ? "Trận hiện tại sẽ kết thúc mà không ghi điểm."
      : "Bạn có thể nối lại bằng mã " + view.code + " trong cùng tab.",
    "",
    [{ label: "Chơi tiếp" }, { label: host ? "Về sảnh" : "Rời phòng", cls: "btn danger", fn: leave }],
  )
}
$("#scores").onclick = () =>
  openModal(
    "Kết quả",
    "Bảng Piece",
    "Kết quả trong phòng hiện tại hoặc phòng vừa rời.",
    lb.length
      ? `<table class="lb-table"><tr><th>Tên</th><th>Piece</th><th>Thắng</th><th>Trận</th></tr>${lb.map((p) => `<tr><td>${esc(p.name)}</td><td>${esc(p.pieces)}</td><td>${esc(p.wins)}</td><td>${esc(p.matches)}</td></tr>`).join("")}</table>`
      : "Chưa có trận nào hoàn tất.",
  )
$("#settings").onclick = () => {
  openModal(
    "Tùy chỉnh",
    "Cài đặt",
    "Lựa chọn được lưu trên thiết bị này.",
    '<div id="options"></div><p class="note">Bật hoặc tắt âm thanh bằng biểu tượng loa. Chuyển động theo cài đặt hệ thống.</p>',
    [
      {
        label: "Xong",
        fn: () => {
          if (view?.status === "lobby") renderLobby()
        },
      },
    ],
  )
  difficulty($("#options"))
}
document.addEventListener("keydown", (e) => {
  if ($("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey) return
  if (e.key === "Enter" && e.target.id === "cb-input") $("[data-cbanswer]")?.click()
  if (view?.game !== "equation" || view.status !== "playing") return
  const key = e.key === "Backspace" ? "del" : e.key
  const btn = $$("[data-eqkey]").find((b) => b.dataset.eqkey === key)
  if (btn) {
    e.preventDefault()
    btn.click()
  }
})
receive(null)
