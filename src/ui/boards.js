import { CB_CONFIGS } from "../rules/cubes.js"
import {
  CL_BOARD_DEFS,
  CL_COLOR_MAP,
  CL_MIN_PATH,
  CL_SYMS,
  clBlockedSet,
  clKey,
  clPairCells,
  clStockLeft,
} from "../rules/colorlink.js"
import { GAMES } from "../catalog.js"
import {
  HW_HINT_THRESHOLD,
  HW_MAX_HINTS,
  HW_MAX_INPUT,
  hwDiacriticCandidates,
  hwNorm,
} from "../rules/hiddenword.js"
import {
  WG_N,
  wgCellName,
  wgParseWall,
  wgPathsFor,
  wgRegions,
  wgRemainingKinds,
  wgTerritory,
  wgWallOptions,
} from "../rules/wallgo.js"
import { clone } from "../shared.js"
import { eqDisp, eqGenSecret, eqValidateGuess, eqValidateSecret } from "../rules/equation.js"
import { hsHandSum } from "../rules/hitstay.js"
import { $, $$, esc, toast, openModal } from "./components.js"
import { sfx } from "./audio.js"
export function newUI() {
  return {
    wgKind: "circle",
    wgSel: null,
    eqBuf: [],
    eqKey: "",
    clSelSym: null,
    clPending: [],
    clProofSym: null,
    clLocalPaths: {},
    hsRaise: "",
    cbVal: "",
    hwWord: "",
    hwGuess: "",
    hwGuess2: "",
    hwUseExtra: false,
    hwSuggest: null,
  }
}
export function mountGame({ view, myPid, ui, act, rematch, lobby, hwRetryModel, updateClock }) {
  const PCOLORS = ["#d8b45a", "#7cc4ff", "#ff8a7a", "#9be07a", "#d39bf0", "#ffb86b"]
  const pName = (pid) => {
    const p = view.players.find((x) => x.pid === pid)
    return p ? p.name : "Người chơi"
  }
  const myIdx = () => (view.state.order || []).indexOf(myPid)

  function renderGame() {
    const focused = document.activeElement
    const cursor = focused?.selectionStart
    const refocus = focused?.id
    const button = focused?.getAttributeNames().find((key) => key.startsWith("data-"))
    const previous = button && focused.getAttribute(button)

    const st = view.state || {}
    const meta = GAMES[view.game]
    $("#game-title").textContent = meta ? meta.name : "Game"
    $("#game-status").textContent = st.message || ""
    // HUD: điểm theo từng game
    let hud = ""
    const order = st.order || view.players.map((p) => p.pid)
    const scoreOf = (pid, i) => {
      if (st.kind === "wallgo") return ` · ${st.scores ? st.scores[i] : 0} ô`
      if (st.kind === "hitstay" && st.hsPlayers)
        return ` · ${st.hsPlayers[pid] ? st.hsPlayers[pid].chips : 0} chip`
      if (st.kind === "colorlink") return ` · ${st.clScores ? st.clScores[i] : 0} điểm`
      if (st.kind === "cubes") return ` · ${st.cbScores ? st.cbScores[pid] || 0 : 0} điểm`
      if (st.kind === "hiddenword") return ` · ${st.hwScores ? st.hwScores[pid] || 0 : 0} điểm`
      return ""
    }
    hud = order
      .map(
        (pid, i) =>
          `<span class="stat ${pid === myPid ? "me" : ""}">${view.game === "wallgo" || view.game === "colorlink" ? `<b style="color:${PCOLORS[i]}">${"ABCDEF"[i]}</b> ` : ""}<b>${esc(pName(pid))}</b>${scoreOf(pid, i)}${pid === myPid ? " · bạn" : ""}</span>`,
      )
      .join("")
    if (st.hsDeadline)
      hud += `<span class="stat">Lượt <b data-countdown data-ts="${st.hsDeadline}">--</b></span>`
    if (st.kind === "hitstay")
      hud += `<span class="stat">Pot: <b class="gold">${st.pot || 0}</b></span><span class="stat">Giới hạn: <b>🎲 ${st.limit || "?"}</b></span><span class="stat">Ván: <b>${st.round || 1}</b></span>`
    if (st.kind === "cubes" && !st.finished)
      hud += `<span class="stat">Câu: <b>${st.round || 1}/5</b></span><span class="stat">Còn: <b data-countdown data-ts="${(st.roundStartedAt || 0) + (CB_CONFIGS[(st.round || 1) - 1] || { time: 0 }).time * 1000}">--</b></span>`
    if (st.kind === "equation" && st.eqDeadline)
      hud += `<span class="stat">Hạn: <b data-countdown data-ts="${st.eqDeadline}">--</b></span>`
    if (st.kind === "wallgo" && st.turnDeadline)
      hud += `<span class="stat">Lượt: <b data-countdown data-ts="${st.turnDeadline}">--</b></span>`
    if (st.kind === "colorlink" && st.clDeadline)
      hud += `<span class="stat">Hạn: <b data-countdown data-ts="${st.clDeadline}">--</b></span>`
    if (st.kind === "hiddenword" && st.hwDeadline)
      hud += `<span class="stat">Hạn: <b data-countdown data-ts="${st.hwDeadline}">--</b></span>`
    $("#game-hud").innerHTML = hud
    updateClock()
    const body = $("#game-body")
    if (st.kind === "wallgo") body.innerHTML = renderWallGo(st)
    else if (st.kind === "equation") body.innerHTML = renderEquation(st)
    else if (st.kind === "colorlink") body.innerHTML = renderColorLink(st)
    else if (st.kind === "hitstay") body.innerHTML = renderHitStay(st)
    else if (st.kind === "cubes") body.innerHTML = renderCubes(st)
    else if (st.kind === "hiddenword") body.innerHTML = renderHiddenWord(st)
    else body.innerHTML = `<p class="note" style="text-align:center">Đang chờ chủ phòng bắt đầu…</p>`
    bindGameEvents(st)
    // actions dưới cùng
    const acts = []
    if (view.status === "finished") {
      $("#game-status").textContent = ""
      const won = st.winnerTokens.includes(myPid)
      acts.push(
        `<div class="result"><h2>${st.draw ? "Đồng hạng" : won ? "Bạn đã thắng" : "Bạn đã thua"}</h2><p>${esc(st.message)}</p><p>${st.winnerTokens.map((t) => esc(pName(t))).join(", ")} · +${meta.winPieces} Piece</p></div>`,
      )
      if (view.isHost)
        acts.push(
          `<button class="btn" data-act="rematch">↻ Chơi lại game này</button><button class="btn ghost" data-act="lobby">Về sảnh chờ</button>`,
        )
      else acts.push(`<p class="note">Chờ chủ phòng chọn chơi lại hoặc về sảnh…</p>`)
    }
    $("#game-actions").innerHTML = acts.join("")
    $$("#game-actions [data-act]").forEach((b) => (b.onclick = b.dataset.act === "rematch" ? rematch : lobby))
    $$("[data-clcell]").forEach((b) =>
      b.setAttribute("aria-label", "Ô " + b.dataset.clcell + " " + b.textContent),
    )
    $$("[data-hspick],.wg-piece,.wg-dest,.wg-wallopt,.wg-place").forEach((el, i) => {
      el.setAttribute("role", "button")
      el.setAttribute("tabindex", "0")
      el.setAttribute(
        "aria-label",
        el.dataset.wall
          ? "Tường " + el.dataset.wall
          : el.dataset.r
            ? "Ô " + wgCellName(+el.dataset.r, +el.dataset.c)
            : el.dataset.i
              ? "Quân " + (Number(el.dataset.i) + 1)
              : "Mở lá " + el.textContent,
      )
      el.onkeydown = (e) => {
        if (["Enter", " "].includes(e.key)) {
          e.preventDefault()
          el.dispatchEvent(new MouseEvent("click"))
        }
      }
    })
    $$("input", body).forEach((el) => el.setAttribute("aria-label", el.placeholder))
    if (refocus && document.getElementById(refocus)) {
      const input = document.getElementById(refocus)
      input.focus({ preventScroll: true })
      if (cursor != null && input.setSelectionRange) input.setSelectionRange(cursor, cursor)
    } else if (button)
      Array.from(body.querySelectorAll("[" + button + "]"))
        .find((el) => el.getAttribute(button) === previous)
        ?.focus({ preventScroll: true })
    const log = st.log || st.clLog
    const logBox = $("#game-log")
    if (log && log.length) {
      logBox.classList.remove("hidden")
      logBox.innerHTML = log.map((l) => `<div>${esc(l)}</div>`).join("")
      logBox.scrollTop = logBox.scrollHeight
    } else logBox.classList.add("hidden")
  }
  function bindGameEvents(st) {
    if (st.kind === "wallgo") bindWallGo(st)
    else if (st.kind === "equation") bindEquation(st)
    else if (st.kind === "colorlink") bindColorLink(st)
    else if (st.kind === "hitstay") bindHitStay(st)
    else if (st.kind === "cubes") bindCubes(st)
    else if (st.kind === "hiddenword") bindHiddenWord(st)
  }

  /* ---------- WALL GO render ---------- */
  function renderWallGo(st) {
    const walls = new Set(st.walls || [])
    const pieces = st.pieces || []
    const idx = myIdx()
    const myTurn = (st.order || [])[st.turnIdx || 0] === myPid && !st.finished
    const terr = wgTerritory(walls, pieces, (st.order || []).length)
    const cellOwner = {}
    for (const reg of wgRegions(walls, pieces))
      if (reg.owners.length === 1) for (const [r, c] of reg.cells) cellOwner[`${r},${c}`] = reg.owners[0]
    const CELL = 50,
      OFF = 26,
      SZ = WG_N * CELL + OFF * 2
    let svg = `<svg viewBox="0 0 ${SZ} ${SZ}" role="group" aria-label="Bàn Wall Go 7x7">`
    for (let r = 0; r < WG_N; r++)
      for (let c = 0; c < WG_N; c++) {
        const o = cellOwner[`${r},${c}`]
        svg += `<rect ${myTurn && st.phase === "place" && !pieces.some((p) => p.pos[0] === r && p.pos[1] === c) ? 'class="wg-place" data-r="' + r + '" data-c="' + c + '"' : ""} x="${OFF + c * CELL}" y="${OFF + r * CELL}" width="${CELL}" height="${CELL}" fill="${o !== undefined ? PCOLORS[o] + "2e" : "#151518"}" stroke="#444038" stroke-width="1"/>`
        svg += `<text x="${OFF + c * CELL + 4}" y="${OFF + r * CELL + 12}" font-size="8" fill="#a0998c">${wgCellName(r, c)}</text>`
      }
    // ô đích khả thi khi đã chọn quân
    let dests = []
    if (ui.wgSel) dests = ui.wgSel.paths.map((p) => p.cells[p.cells.length - 1].join(","))
    for (const d of new Set(dests)) {
      const [r, c] = d.split(",").map(Number)
      svg += `<rect class="wg-dest" data-r="${r}" data-c="${c}" x="${OFF + c * CELL + 3}" y="${OFF + r * CELL + 3}" width="${CELL - 6}" height="${CELL - 6}" rx="8" fill="rgba(240,212,138,.30)" stroke="#f0d48a" stroke-width="2" style="cursor:pointer"/>`
    }
    // tường đã dựng
    for (const w of walls) {
      const { horiz, r, c } = wgParseWall(w)
      if (horiz)
        svg += `<line x1="${OFF + c * CELL - 2}" y1="${OFF + r * CELL}" x2="${OFF + (c + 1) * CELL + 2}" y2="${OFF + r * CELL}" stroke="#d8b45a" stroke-width="6" stroke-linecap="round"/>`
      else
        svg += `<line x1="${OFF + c * CELL}" y1="${OFF + r * CELL - 2}" x2="${OFF + c * CELL}" y2="${OFF + (r + 1) * CELL + 2}" stroke="#d8b45a" stroke-width="6" stroke-linecap="round"/>`
    }
    // cạnh tường có thể dựng (phase wall)
    if (myTurn && st.phase === "wall") {
      const moved = pieces[st.movedPiece ?? -1]
      if (moved)
        for (const w of wgWallOptions(walls, moved.pos)) {
          const { horiz, r, c } = wgParseWall(w)
          if (horiz)
            svg += `<line class="wg-wallopt" data-wall="${w}" x1="${OFF + c * CELL}" y1="${OFF + r * CELL}" x2="${OFF + (c + 1) * CELL}" y2="${OFF + r * CELL}" stroke="#3fbf72" stroke-width="12" opacity="0.45" style="cursor:pointer"/>`
          else
            svg += `<line class="wg-wallopt" data-wall="${w}" x1="${OFF + c * CELL}" y1="${OFF + r * CELL}" x2="${OFF + c * CELL}" y2="${OFF + (r + 1) * CELL}" stroke="#3fbf72" stroke-width="12" opacity="0.45" style="cursor:pointer"/>`
        }
    }
    // quân
    pieces.forEach((p, i) => {
      const [r, c] = p.pos
      const x = OFF + c * CELL + CELL / 2,
        y = OFF + r * CELL + CELL / 2
      const col = PCOLORS[p.owner]
      const sel = ui.wgSel && ui.wgSel.pieceIdx === i
      if (p.kind === "circle")
        svg += `<circle class="wg-piece" data-i="${i}" cx="${x}" cy="${y}" r="16" fill="${col}" stroke="${sel ? "#fff" : "#07070c"}" stroke-width="${sel ? 3 : 2}" style="cursor:pointer"/>`
      else
        svg += `<rect class="wg-piece" data-i="${i}" x="${x - 15}" y="${y - 15}" width="30" height="30" rx="6" fill="${col}" stroke="${sel ? "#fff" : "#07070c"}" stroke-width="${sel ? 3 : 2}" style="cursor:pointer"/>`
      svg += `<text x="${x}" y="${y + 4}" font-size="11" font-weight="800" text-anchor="middle" fill="#14100a" pointer-events="none">${"ABC"[p.owner]}</text>`
    })
    svg += `</svg>`
    let extra = ""
    if (st.phase === "place" && myTurn && (st.order || []).length === 3) {
      const rem = wgRemainingKinds(pieces, idx, 3)
      if (!rem.includes(ui.wgKind)) ui.wgKind = rem[0]
      extra = `<div class="controls-row"><span class="note">Loại quân sẽ đặt:</span>${rem.map((k) => `<button class="btn small ${ui.wgKind === k ? "" : "dark"}" data-wgkind="${k}">${k === "circle" ? "● Tròn" : "■ Vuông"}</button>`).join("")}</div>`
    }
    if (st.phase === "move" && myTurn)
      extra = `<p class="note" style="text-align:center">Chạm vào một quân của bạn, rồi chạm ô đích được tô sáng. Quân tròn: 1 bước thẳng hoặc 2 bước rẽ 90°. Quân vuông: 1–2 bước thẳng một hướng.${(st.breaks || [])[idx] ? ` Bạn còn ${st.breaks[idx]} lượt phá tường.` : ""}</p>`
    if (st.phase === "wall" && myTurn)
      extra = `<div class="controls-row"><span class="note">Chạm vào một cạnh xanh quanh ô đích để dựng tường.</span><button class="btn small danger" data-wgcancel="1">Hủy nước đi</button></div>`
    if (st.phase === "place" && myTurn)
      extra += `<p class="note" style="text-align:center">Chạm một ô trống để đặt quân.</p>`
    return `<div class="wg-wrap">${svg}</div>${extra}
    <div class="hud" style="margin-top:10px">${(st.order || []).map((pid, i) => `<span class="stat"><b style="color:${PCOLORS[i]}">${"ABC"[i]}</b> ${esc(pName(pid))}: <b>${terr.totals[i]}</b> ô · vùng lớn nhất ${terr.largest[i]}</span>`).join("")}<span class="stat">Trung lập: <b>${terr.neutral}</b> ô</span></div>`
  }
  function bindWallGo(st) {
    const idx = myIdx()
    const myTurn = (st.order || [])[st.turnIdx || 0] === myPid && !st.finished
    $$("[data-wgkind]").forEach((b) => {
      b.onclick = () => {
        ui.wgKind = b.dataset.wgkind
        renderGame()
      }
    })
    const cancel = $("[data-wgcancel]")
    if (cancel)
      cancel.onclick = () => {
        ui.wgSel = null
        act({ type: "cancel" })
      }
    $$(".wg-wallopt").forEach((el) => {
      el.onclick = () => {
        ui.wgSel = null
        act({ type: "wall", wall: el.dataset.wall })
      }
    })
    $$(".wg-dest").forEach((el) => {
      el.onclick = () => {
        if (!ui.wgSel) return
        const routes = ui.wgSel.paths.filter(
          (p) =>
            p.cells[p.cells.length - 1][0] === Number(el.dataset.r) &&
            p.cells[p.cells.length - 1][1] === Number(el.dataset.c),
        )
        const pi = ui.wgSel.pieceIdx
        const move = (path) => {
          ui.wgSel = null
          act({ type: "move", piece: pi, path: path.cells })
        }
        if (routes.length > 1 && routes.some((r) => r.breakWall)) {
          openModal(
            "Đường đi",
            "Chọn lộ trình",
            "Bạn có một lượt phá tường.",
            "",
            routes.map((path) => ({
              label:
                "Qua " +
                wgCellName(...path.cells[1]) +
                (path.breakWall ? " · phá " + path.breakWall : " · giữ lượt phá"),
              fn: () => move(path),
            })),
          )
        } else if (routes.length) move(routes[0])
      }
    })
    $$(".wg-piece").forEach((el) => {
      el.onclick = () => {
        if (!myTurn) return
        const i = Number(el.dataset.i)
        const pieces = st.pieces || []
        if (st.phase === "move") {
          const p = pieces[i]
          if (!p || p.owner !== idx) {
            toast("Hãy chọn quân của bạn.")
            return
          }
          const paths = wgPathsFor(new Set(st.walls || []), p, pieces, (st.breaks || [])[idx] || 0)
          // chỉ giữ đường đi mà sau đó còn cạnh dựng tường
          const walls = new Set(st.walls || [])
          const usable = paths.filter((pa) => {
            const w2 = new Set(walls)
            if (pa.breakWall) w2.delete(pa.breakWall)
            return wgWallOptions(w2, pa.cells[pa.cells.length - 1]).length > 0
          })
          if (!usable.length) {
            toast("Quân này không có nước đi hoàn chỉnh hợp lệ.")
            return
          }
          ui.wgSel = {
            pieceIdx: i,
            paths: usable.sort((a, b) => Number(!!a.breakWall) - Number(!!b.breakWall)),
          }
          sfx.click()
          renderGame()
        }
      }
    })
    if (st.phase === "place" && myTurn) {
      $$(".wg-place").forEach(
        (el) =>
          (el.onclick = () =>
            act({
              type: "place",
              r: +el.dataset.r,
              c: +el.dataset.c,
              kind: st.order.length === 3 ? ui.wgKind : "square",
            })),
      )
    }
  }

  /* ---------- EQUATION render ---------- */
  function eqTiles(syms, fb) {
    return `<div class="eq-slots">${Array.from({ length: 9 }, (_, i) => `<div class="eq-tile ${fb ? fb[i] : syms && syms[i] ? "filled" : ""}">${syms && syms[i] ? esc(eqDisp(syms[i])) : ""}</div>`).join("")}</div>`
  }
  function eqKeypadHtml() {
    const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "+", "-", "*", "/", "=", "^"]
    return `<div class="keypad">${keys.map((k) => `<button data-eqkey="${k}" class="${/[0-9]/.test(k) ? "" : "op"}">${esc(eqDisp(k))}</button>`).join("")}
    <button data-eqkey="del" class="op">⌫</button><button data-eqkey="clr" class="op">Xóa hết</button></div>`
  }
  function renderEquation(st) {
    const key = `${st.eqPhase}|${st.eqRound}|${st.eqVan}`
    if (ui.eqKey !== key) {
      ui.eqKey = key
      ui.eqBuf = []
    }
    const mine = st.guesses ? st.guesses[myPid] || [] : []
    const oppPid = (st.order || []).find((t) => t !== myPid)
    const opp = st.guesses && oppPid ? st.guesses[oppPid] || [] : []
    let html = ""
    if (st.eqPhase === "create") {
      if ((st.eqCreated || {})[myPid]) {
        html += `<div class="center-col"><p class="note">✅ Bạn đã khóa đề. Đề của bạn (chỉ bạn thấy):</p>${eqTiles(st.eqMySecret || [])}<p class="note">Đang chờ đối thủ khóa đề…</p></div>`
      } else {
        html += `<div class="center-col"><p class="note">Tạo phương trình bí mật <b style="color:var(--gold2)">đúng</b> gồm đúng 9 ô cho đối thủ đoán (các vế quanh dấu = phải bằng nhau, không chia cho 0, số không có 0 ở đầu).</p>${eqTiles(ui.eqBuf)}${eqKeypadHtml()}
      <div class="controls-row"><button class="btn" data-eqsubmit="secret" ${ui.eqBuf.length === 9 ? "" : "disabled"}>🔒 Khóa đề</button><button class="btn dark" data-eqrandom="1">🎲 Đề ngẫu nhiên hợp lệ</button></div>
      <p class="note" id="eq-local-msg"></p></div>`
      }
    } else if (st.eqPhase === "guess" || st.eqPhase === "done") {
      html += `<div class="center-col"><p class="note">Đề của bạn (đối thủ đang đoán):</p>${eqTiles(st.eqMySecret || [])}</div>`
      html += `<div class="center-col" style="margin-top:14px"><h3 style="font-size:1rem">Lượt đoán ${st.eqRound || 1} — bạn đoán đề của đối thủ</h3>`
      if (mine.length) {
        html += `<div class="eq-history">${mine.map((g) => (g.timeout ? `<div class="row"><span class="note">Hết giờ — không có đoán</span></div>` : `<div class="row">${g.syms.map((s, i) => `<div class="eq-tile ${g.fb[i]}">${esc(eqDisp(s))}</div>`).join("")}</div>`)).join("")}</div>`
      }
      if (st.eqPhase === "guess") {
        if ((st.eqSubmitted || {})[myPid])
          html += `<p class="note" style="margin-top:10px">Đã gửi đoán của lượt này — chờ đối thủ gửi để công bố màu…</p>`
        else
          html += `${eqTiles(ui.eqBuf)}${eqKeypadHtml()}<div class="controls-row"><button class="btn" data-eqsubmit="guess" ${ui.eqBuf.length === 9 ? "" : "disabled"}>Gửi đoán</button></div><p class="note" id="eq-local-msg"></p>`
      }
      html += `</div>`
      if (opp.length) {
        html += `<div class="center-col" style="margin-top:14px"><h3 style="font-size:1rem">Đối thủ đoán đề của bạn (chỉ thấy màu)</h3><div class="eq-history">${opp.map((g) => (g.timeout ? `<div class="row"><span class="note">Hết giờ</span></div>` : `<div class="row">${(g.fb || []).map((f) => `<div class="eq-tile ${f}">•</div>`).join("")}</div>`)).join("")}</div></div>`
      }
      if (st.eqPhase === "done" && st.eqReveal) {
        html += `<div class="center-col" style="margin-top:14px"><h3 style="font-size:1rem">Công khai hai đề để đối chiếu</h3>${(st.order || []).map((pid) => `<p class="note">${esc(pName(pid))}:</p>${eqTiles(st.eqReveal[pid] || [])}`).join("")}</div>`
      }
    }
    return html
  }
  function bindEquation(st) {
    $$("[data-eqkey]").forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.eqkey
        if (k === "del") ui.eqBuf = ui.eqBuf.slice(0, -1)
        else if (k === "clr") ui.eqBuf = []
        else if (ui.eqBuf.length < 9) ui.eqBuf = [...ui.eqBuf, k]
        sfx.click()
        renderGame()
      }
    })
    const rnd = $("[data-eqrandom]")
    if (rnd)
      rnd.onclick = () => {
        ui.eqBuf = eqGenSecret()
        renderGame()
      }
    const sub = $("[data-eqsubmit]")
    if (sub)
      sub.onclick = () => {
        if (sub.dataset.eqsubmit === "secret") {
          const chk = eqValidateSecret(ui.eqBuf)
          if (!chk.ok) {
            const m = $("#eq-local-msg")
            if (m) m.textContent = "⚠️ " + chk.error
            sfx.bad()
            return
          }
          act({ type: "eqSecret", syms: [...ui.eqBuf] })
        } else {
          const chk = eqValidateGuess(ui.eqBuf)
          if (!chk.ok) {
            const m = $("#eq-local-msg")
            if (m) m.textContent = "⚠️ " + chk.error
            sfx.bad()
            return
          }
          act({ type: "eqGuess", syms: [...ui.eqBuf] })
        }
        ui.eqBuf = []
      }
  }
  /* ---------- COLOR LINK render ---------- */
  function renderColorLink(st) {
    const def = CL_BOARD_DEFS[st.clBoardIdx || 0]
    const blocked = clBlockedSet(def)
    const pieces = { ...(st.clPieces || {}), ...(st.clProofPieces || {}) }
    const idx = myIdx()
    const myTurn = st.clTurnIdx === idx && st.clPhase === "place" && !st.finished
    const need = (st.clTurnCount || 0) === 0 ? 1 : 2
    const pathCells = {} // key -> sym (đường chứng minh)
    for (const [sym, path] of Object.entries(st.clPaths || {}))
      for (const [r, c] of path) pathCells[clKey(r, c)] = sym
    const localPaths = ui.clLocalPaths || {}
    for (const [sym, path] of Object.entries(localPaths))
      for (const [r, c] of path) pathCells[clKey(r, c)] = sym
    let cells = ""
    for (let r = 0; r < def.rows; r++)
      for (let c = 0; c < def.cols; c++) {
        const k = clKey(r, c)
        if (blocked.has(k)) {
          cells += `<div class="cl-cell blocked"></div>`
          continue
        }
        const sym = pieces[k]
        const pending = ui.clPending.find((p) => p.r === r && p.c === c)
        const pathSym = pathCells[k]
        const col = sym
          ? CL_COLOR_MAP[sym]
          : pending
            ? CL_COLOR_MAP[pending.sym]
            : pathSym
              ? CL_COLOR_MAP[pathSym]
              : null
        const isProofAdded = (st.clProofPieces || {})[k]
        cells += `<button class="cl-cell ${pathSym ? "path" : ""}" data-clcell="${r},${c}" style="${col ? `background:${col[0]};color:${col[1]};${pathSym && !sym && !pending ? "opacity:.45;" : ""}${isProofAdded ? "border:2px dashed #fff;" : ""}` : ""}">${sym || (pending ? pending.sym : "")}</button>`
      }
    let html = `<p class="note" style="text-align:center">Bàn “${esc(def.name)}” · Ván ${st.clRound || 1}/5 · Tỷ số <b style="color:var(--gold2)">${(st.clScores || [0, 0]).join(" – ")}</b> · Thắng 3 điểm trước, hoặc cao điểm hơn sau 5 ván</p>
  <div class="cl-board" style="grid-template-columns:repeat(${def.cols},1fr)">${cells}</div>`
    if (st.clPhase === "place") {
      const stock = clStockLeft(st.clPieces || {})
      html += `<div class="cl-stock" style="margin-top:14px">${CL_SYMS.map((s) => {
        const col = CL_COLOR_MAP[s]
        const left = stock[s] || 0
        return `<button class="cl-sym ${ui.clSelSym === s ? "sel" : ""}" data-clsym="${s}" style="background:${col[0]};color:${col[1]}" ${left <= 0 || !myTurn ? "disabled" : ""}>${s}<span class="left">×${left}</span></button>`
      }).join("")}</div>`
      if (myTurn) {
        html += `<p class="note" style="text-align:center;margin-top:10px">Lượt của bạn: chọn màu rồi chạm ô trống — cần đặt <b style="color:var(--gold2)">${need} quân</b>${need === 2 ? " khác màu" : ""} (đang chọn ${ui.clPending.length}/${need}).</p>
      <div class="controls-row"><button class="btn" data-clplace="1" ${ui.clPending.length === need ? "" : "disabled"}>Đặt quân</button><button class="btn dark" data-clclear="1">Xóa chọn</button>
      ${st.clLastPlacer !== null && st.clLastPlacer !== undefined && st.clLastPlacer !== idx ? `<button class="btn danger" data-clchallenge="1">🚩 Tuyên bố “Không thể nối”</button>` : ""}</div>`
      } else
        html += `<p class="note" style="text-align:center;margin-top:10px">Đang chờ ${esc(pName(st.order[st.clTurnIdx || 0]))} đặt quân…</p>`
    }
    if (st.clPhase === "choose") {
      if (st.clChooser === idx)
        html += `<div class="controls-row" style="margin-top:14px"><span class="note">Bạn thua ván trước — chọn thứ tự đi của ván này:</span><button class="btn" data-clchoose="1">Đi trước</button><button class="btn dark" data-clchoose="0">Đi sau</button></div>`
      else
        html += `<p class="note" style="text-align:center;margin-top:12px">${esc(pName(st.order[st.clChooser || 0]))} đang chọn thứ tự đi…</p>`
    }
    if (st.clPhase === "prove") {
      const prover = st.clProver,
        challenger = st.clChallenger
      html += `<p class="note" style="text-align:center;margin-top:12px">🚩 ${esc(pName(st.order[challenger || 0]))} tuyên bố “Không thể nối”. <b style="color:var(--gold2)">${esc(pName(st.order[prover || 0]))}</b> phải nối hợp lệ TẤT CẢ các cặp (mỗi đường ≥ ${CL_MIN_PATH} ô, không chung ô, không đi qua quân lạ).</p>`
      const bySym = clPairCells(pieces)
      const odd = Object.keys(bySym).filter((s) => bySym[s].length === 1)
      if (prover === idx) {
        if (odd.length)
          html += `<p class="note" style="text-align:center">Màu đang lẻ: ${odd.join(", ")} — chọn màu rồi chạm ô trống để bổ sung quân thứ hai:</p>
      <div class="cl-stock">${odd
        .map((s) => {
          const col = CL_COLOR_MAP[s]
          return `<button class="cl-sym ${ui.clSelSym === s ? "sel" : ""}" data-clsym="${s}" style="background:${col[0]};color:${col[1]}">${s}</button>`
        })
        .join("")}</div>`
        html += `<p class="note" style="text-align:center;margin-top:10px">Vẽ đường: chọn một màu có đủ cặp, rồi chạm lần lượt các ô của đường đi (chạm lại ô cuối để xóa bước). Quân bổ sung có viền đứt nét — bỏ chọn màu vẽ rồi chạm để gỡ.</p>
      <div class="cl-stock">${Object.keys(bySym)
        .filter((s) => bySym[s].length === 2)
        .map((s) => {
          const col = CL_COLOR_MAP[s]
          const done = (localPaths[s] || []).length
          return `<button class="cl-sym ${ui.clProofSym === s ? "sel" : ""}" data-clproofsym="${s}" style="background:${col[0]};color:${col[1]}">${s}<span class="left">${done} ô</span></button>`
        })
        .join("")}</div>
      <div class="controls-row" style="margin-top:12px"><button class="btn dark" data-clclearpath="1">Xóa đường màu đang chọn</button><button class="btn" data-clsubmitproof="1">Nộp chứng minh</button><button class="btn danger" data-clconcede="1">Chấp nhận thua</button></div>`
      } else html += `<p class="note" style="text-align:center">Đang chờ người chứng minh vẽ đường…</p>`
    }
    if (st.clPhase === "roundEnd") {
      html += `<div class="controls-row" style="margin-top:14px"><button class="btn" data-clnext="1">▶ Ván tiếp theo</button></div>`
    }
    return html
  }
  function bindColorLink(st) {
    const def = CL_BOARD_DEFS[st.clBoardIdx || 0]
    const idx = myIdx()
    const pieces = { ...(st.clPieces || {}), ...(st.clProofPieces || {}) }
    $$("[data-clsym]").forEach((b) => {
      b.onclick = () => {
        ui.clProofSym = null
        ui.clSelSym = b.dataset.clsym
        sfx.click()
        renderGame()
      }
    })
    $$("[data-clproofsym]").forEach((b) => {
      b.onclick = () => {
        ui.clSelSym = null
        ui.clProofSym = ui.clProofSym === b.dataset.clproofsym ? null : b.dataset.clproofsym
        if (!ui.clProofSym) {
          renderGame()
          return
        }
        ui.clLocalPaths[ui.clProofSym] = ui.clLocalPaths[ui.clProofSym] || [
          ...((st.clPaths || {})[ui.clProofSym] || []),
        ]
        sfx.click()
        renderGame()
      }
    })
    $$("[data-clcell]").forEach((b) => {
      b.onclick = () => {
        const [r, c] = b.dataset.clcell.split(",").map(Number)
        const k = clKey(r, c)
        if (st.clPhase === "place" && st.clTurnIdx === idx) {
          if (pieces[k]) {
            toast("Ô này đã có quân.")
            return
          }
          const ex = ui.clPending.findIndex((p) => p.r === r && p.c === c)
          if (ex >= 0) {
            ui.clPending.splice(ex, 1)
            renderGame()
            return
          }
          if (!ui.clSelSym) {
            toast("Hãy chọn một màu trong kho trước.")
            return
          }
          const need = (st.clTurnCount || 0) === 0 ? 1 : 2
          if (ui.clPending.length >= need) {
            toast(`Lượt này chỉ đặt ${need} quân.`)
            return
          }
          if (need === 2 && ui.clPending.some((p) => p.sym === ui.clSelSym)) {
            toast("Một lượt phải đặt 2 quân KHÁC MÀU.")
            return
          }
          ui.clPending.push({ sym: ui.clSelSym, r, c })
          sfx.click()
          renderGame()
          return
        }
        if (st.clPhase === "prove" && st.clProver === idx) {
          if ((st.clProofPieces || {})[k] && !ui.clProofSym) {
            delete ui.clLocalPaths[st.clProofPieces[k]]
            act({ type: "clRemovePiece", r, c })
            return
          }
          const bySym = clPairCells(pieces)
          const odd = Object.keys(bySym).filter((s) => bySym[s].length === 1)
          if (ui.clSelSym && odd.includes(ui.clSelSym) && !pieces[k]) {
            act({ type: "clAddPiece", sym: ui.clSelSym, r, c })
            ui.clSelSym = null
            return
          }
          const sym = ui.clProofSym
          if (!sym) {
            toast("Hãy chọn màu cần vẽ đường.")
            return
          }
          const path = (ui.clLocalPaths[sym] = ui.clLocalPaths[sym] || [...((st.clPaths || {})[sym] || [])])
          const last = path[path.length - 1]
          if (last && last[0] === r && last[1] === c) {
            path.pop()
          } else {
            if (path.length) {
              const [pr, pc] = path[path.length - 1]
              if (Math.abs(pr - r) + Math.abs(pc - c) !== 1) {
                toast("Đường đi phải qua ô kề cạnh ô cuối hiện tại.")
                return
              }
            } else {
              const cells = bySym[sym] || []
              if (!cells.some(([cr, cc]) => cr === r && cc === c)) {
                toast(`Đường phải bắt đầu từ một quân ${sym}.`)
                return
              }
            }
            if (path.some(([pr, pc]) => pr === r && pc === c)) {
              toast("Đường không được lặp ô.")
              return
            }
            path.push([r, c])
          }
          act({ type: "clPaths", proofPaths: clone(ui.clLocalPaths) })
          renderGame()
        }
      }
    })
    const place = $("[data-clplace]")
    if (place)
      place.onclick = () => {
        const p = [...ui.clPending]
        ui.clPending = []
        act({ type: "clPlace", placements: p })
      }
    const clear = $("[data-clclear]")
    if (clear)
      clear.onclick = () => {
        ui.clPending = []
        renderGame()
      }
    const chal = $("[data-clchallenge]")
    if (chal)
      chal.onclick = () => {
        ui.clPending = []
        act({ type: "clChallenge" })
      }
    $$("[data-clchoose]").forEach((b) => {
      b.onclick = () => act({ type: "clChoose", value: Number(b.dataset.clchoose) })
    })
    const cp = $("[data-clclearpath]")
    if (cp)
      cp.onclick = () => {
        if (ui.clProofSym) {
          ui.clLocalPaths[ui.clProofSym] = []
          act({ type: "clPaths", proofPaths: clone(ui.clLocalPaths) })
          renderGame()
        }
      }
    const sp = $("[data-clsubmitproof]")
    if (sp) sp.onclick = () => act({ type: "clSubmitProof" })
    const cc = $("[data-clconcede]")
    if (cc) cc.onclick = () => act({ type: "clConcede" })
    const nx = $("[data-clnext]")
    if (nx)
      nx.onclick = () => {
        ui.clLocalPaths = {}
        ui.clPending = []
        act({ type: "clNext" })
      }
  }

  /* ---------- HIT, STAY render ---------- */
  const HS_PHASE_LBL = {
    reveal: "Chọn lá công khai",
    bet1: "Vòng cược 1",
    hitstay: "Hit / Stay",
    bet2: "Vòng cược 2",
    roundEnd: "Kết thúc ván",
    finished: "Kết thúc trận",
  }
  function renderHitStay(st) {
    const players = st.hsPlayers || {}
    const order = st.order || []
    const turnPid = order[st.turnIdx ?? -1]
    const me = players[myPid]
    let html = `<p class="note" style="text-align:center">Giai đoạn: <b style="color:var(--gold2)">${HS_PHASE_LBL[st.phase] || st.phase}</b> · Bộ bài còn ${st.deckCount ?? "?"} lá · Trần cược vòng: ${st.betCap ?? "—"} chip</p><div class="hs-table">`
    for (const pid of order) {
      const p = players[pid]
      if (!p) continue
      const isTurn = turnPid === pid && (st.phase === "bet1" || st.phase === "bet2" || st.phase === "hitstay")
      const sum = p.hand.every((cd) => cd.v !== null) ? hsHandSum(p.hand.filter((cd) => cd.v !== null)) : null
      html += `<div class="hs-seat ${isTurn ? "turn" : ""} ${pid === myPid ? "me" : ""}">
      <div class="hd"><span class="nm">${esc(pName(pid))}${pid === myPid ? " (bạn)" : ""}</span>
      <span class="tag">${p.chips} chip</span>${p.betTotal ? `<span class="tag grey">đã góp ${p.betTotal}</span>` : ""}${st.phase !== "reveal" && p.betRound ? `<span class="tag grey">cược vòng ${p.betRound}</span>` : ""}
      ${p.out ? `<span class="tag" style="border-color:#7f1d2e;color:#fca5a5">Đã loại</span>` : ""}${p.folded ? `<span class="tag" style="border-color:#7f1d2e;color:#fca5a5">Fold</span>` : ""}${p.stayed ? `<span class="tag grey">Stay</span>` : ""}${isTurn ? `<span class="tag">Tới lượt</span>` : ""}</div>
      <div class="hs-cards">${p.hand
        .map((cd, i) => {
          const pub = cd.pub
          const pickable = st.phase === "reveal" && pid === myPid && p.publicIdx < 0
          if (cd.v === null)
            return `<div class="hs-card back ${pickable ? "pickable" : ""}" ${pickable ? `data-hspick="${i}"` : ""}>?<small>ÚP</small></div>`
          return `<div class="hs-card ${cd.v < 0 ? "neg" : ""} ${pickable ? "pickable" : ""}" ${pickable ? `data-hspick="${i}"` : ""}>${cd.v}<small>${pub ? "CÔNG KHAI" : pid === myPid ? "LÁ CỦA BẠN" : "ĐÃ LỘ"}</small></div>`
        })
        .join("")}</div>
      ${pid === myPid && sum !== null ? `<p class="note" style="margin-top:6px">Tổng bài của bạn: <b style="color:var(--gold2)">${hsHandSum(p.hand)} </b>(giới hạn ${st.limit})</p>` : ""}
    </div>`
    }
    html += `</div>`
    // điều khiển của tôi
    if (!st.finished && me && !me.out) {
      if (st.phase === "reveal" && me.publicIdx < 0)
        html += `<p class="note" style="text-align:center;margin-top:12px">Chạm vào 1 trong 3 lá của bạn để chọn lá CÔNG KHAI cho cả bàn thấy.</p>`
      if ((st.phase === "bet1" || st.phase === "bet2") && turnPid === myPid && !me.folded && me.chips > 0) {
        const cur = st.currentBet || 0,
          toCall = cur - me.betRound
        html += `<div class="controls-row" style="margin-top:14px">
        ${toCall <= 0 ? `<button class="btn" data-hsbet="check">Check</button>` : `<button class="btn" data-hsbet="call">Call +${toCall} chip</button>`}
        <input class="num-input" id="hs-raise" type="number" min="${cur + 1}" max="${st.betCap || 0}" value="${esc(ui.hsRaise)}" placeholder="Raise tới…" style="width:130px" />
        <button class="btn dark" data-hsbet="raise">Raise</button>
        <button class="btn danger" data-hsbet="fold">Fold</button></div>
        <p class="note" style="text-align:center">Raise = tổng cược của BẠN trong vòng này, tối thiểu ${cur + 1}, tối đa trần ${st.betCap} chip.</p>`
      }
      if (st.phase === "hitstay" && turnPid === myPid && !me.stayed && !me.folded) {
        html += `<div class="controls-row" style="margin-top:14px"><button class="btn" data-hshit="1">Hit — rút thêm lá</button><button class="btn dark" data-hshit="0">Stay — dừng</button></div>
      <p class="note" style="text-align:center">Tổng hiện tại của bạn: <b style="color:var(--gold2)">${hsHandSum(me.hand)}</b> / giới hạn ${st.limit}. Lá Hit sẽ lật ngửa cho cả bàn.</p>`
      }
      if (st.phase === "roundEnd")
        html += `<div class="controls-row" style="margin-top:14px"><button class="btn" data-hsnext="1">▶ Ván tiếp theo</button></div>`
    }
    // nút xử lý người vắng mặt (chủ phòng thao tác khi có người mất kết nối tới lượt)
    if (!st.finished) {
      const absentTurn =
        (st.phase === "bet1" || st.phase === "bet2" || st.phase === "hitstay") &&
        turnPid &&
        turnPid !== myPid &&
        view.players.some((p) => p.pid === turnPid && !p.online)
      const absentReveal =
        st.phase === "reveal" &&
        order.some((t) => {
          const p = players[t]
          return p && !p.out && p.publicIdx < 0 && view.players.some((pp) => pp.pid === t && !pp.online)
        })
      if (absentTurn || absentReveal)
        html += `<div class="controls-row" style="margin-top:12px"><button class="btn dark" data-hsskip="1">⏭ Xử lý lượt của người mất kết nối</button></div>`
    }
    return html
  }
  function bindHitStay(st) {
    $$("[data-hspick]").forEach((el) => {
      el.onclick = () => act({ type: "reveal", piece: Number(el.dataset.hspick) })
    })
    const raiseInput = $("#hs-raise")
    if (raiseInput)
      raiseInput.oninput = () => {
        ui.hsRaise = raiseInput.value
      }
    $$("[data-hsbet]").forEach((b) => {
      b.onclick = () => {
        const t = b.dataset.hsbet
        if (t === "raise") {
          const amt = Number(ui.hsRaise)
          if (!Number.isSafeInteger(amt) || amt < 1) {
            toast("Hãy nhập mức Raise.")
            return
          }
          act({ type: "raise", amount: amt })
        } else act({ type: t })
      }
    })
    $$("[data-hshit]").forEach((b) => {
      b.onclick = () => act({ type: b.dataset.hshit === "1" ? "hit" : "stay" })
    })
    const nx = $("[data-hsnext]")
    if (nx) nx.onclick = () => act({ type: "next" })
    const sk = $("[data-hsskip]")
    if (sk) sk.onclick = () => act({ type: "skip" })
  }

  /* ---------- COUNT THE CUBES render ---------- */
  function cubesSvg(heights) {
    const rows = heights.length,
      cols = heights[0].length
    const DX = 30,
      DY = 15,
      DZ = 27
    const maxH = Math.max(...heights.flat())
    const W = (cols + rows) * DX + 30,
      H = (cols + rows) * DY + maxH * DZ + 30
    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Chồng khối lập phương">`
    const cubes = []
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) for (let z = 0; z < heights[y][x]; z++) cubes.push([x, y, z])
    cubes.sort((a, b) => a[0] + a[1] - (b[0] + b[1]) || a[2] - b[2])
    for (const [x, y, z] of cubes) {
      const px = (x - y) * DX + rows * DX + 15,
        py = (x + y) * DY - z * DZ + maxH * DZ + 15
      const top = `${px},${py - DZ} ${px + DX},${py - DZ + DY} ${px},${py - DZ + 2 * DY} ${px - DX},${py - DZ + DY}`
      const left = `${px - DX},${py - DZ + DY} ${px},${py - DZ + 2 * DY} ${px},${py + 2 * DY} ${px - DX},${py + DY}`
      const right = `${px},${py - DZ + 2 * DY} ${px + DX},${py - DZ + DY} ${px + DX},${py + DY} ${px},${py + 2 * DY}`
      svg += `<polygon points="${left}" fill="#8a743a" stroke="#07070c" stroke-width="1"/><polygon points="${right}" fill="#c39f3d" stroke="#07070c" stroke-width="1"/><polygon points="${top}" fill="#f0d48a" stroke="#07070c" stroke-width="1"/>`
    }
    return svg + `</svg>`
  }
  function renderCubes(st) {
    const round = st.round || 1
    const cfg = CB_CONFIGS[round - 1]
    const stack = (st.stacks || [])[round - 1]
    const answers = (st.answers || {})[String(round)] || {}
    const mine = answers[myPid]
    let html = `<div class="cb-wrap">${stack ? cubesSvg(stack.heights) : ""}</div>
  <p class="note" style="text-align:center">Câu ${round}/5 — lưới ${cfg.cols}×${cfg.rows}, cao tối đa ${cfg.maxH}. Đếm TẤT CẢ các khối, kể cả khối bị khuất và khối đỡ phía dưới. Điểm = 100 + 2 × số giây còn lại nếu đúng.</p>`
    if (!st.finished) {
      if (mine)
        html += `<p class="note" style="text-align:center">Bạn đã trả lời <b style="color:var(--gold2)">${mine.value === null ? "—" : mine.value}</b> — ${mine.correct ? `✅ Đúng! +${mine.points} điểm` : "❌ Chưa đúng"} (đáp án sẽ công bố khi mọi người trả lời xong hoặc hết giờ).</p>`
      else
        html += `<div class="controls-row" style="margin-top:10px"><input class="num-input" id="cb-input" type="number" min="0" max="999" value="${esc(ui.cbVal)}" placeholder="Số khối" /><button class="btn" data-cbanswer="1">Trả lời</button></div>`
    }
    if (round > 1 || st.finished) {
      const previous = st.finished ? round : round - 1
      html += `<p class="note" style="text-align:center">Đáp án câu ${previous} · ${st.stacks[previous - 1].total} khối</p>`
    }
    const rows = (st.order || [])
      .map((pid) => {
        const a = answers[pid]
        const done = st.finished
        return `<span class="stat">${esc(pName(pid))}: ${a ? (a.submitted && !done ? "đã trả lời" : a.value === null ? "bỏ qua" : a.value + (a.correct ? " ✅" : " ❌")) : "đang đếm…"}</span>`
      })
      .join("")
    html += `<div class="hud" style="margin-top:12px">${rows}</div>`
    return html
  }
  function bindCubes(st) {
    const inp = $("#cb-input")
    if (inp)
      inp.oninput = () => {
        ui.cbVal = inp.value
      }
    const b = $("[data-cbanswer]")
    if (b)
      b.onclick = () => {
        const v = Number(ui.cbVal)
        if (!ui.cbVal.trim() || !Number.isSafeInteger(v) || v < 0 || v > 999) {
          toast("Hãy nhập một số.")
          return
        }
        ui.cbVal = ""
        act({ type: "answer", value: v })
      }
  }

  /* ---------- HIDDEN WORD render ---------- */
  function hwSuggestHtml(sg) {
    return `<div class="warn hw-suggest">Bạn nhập chưa có dấu — ý bạn là: ${sg.cands.map((c) => `<button class="btn small dark" data-hwsuggest="${esc(c)}">${esc(c)}</button>`).join("")} <button class="btn small ghost" data-hwsuggestraw="1">Gửi nguyên văn “${esc(sg.raw)}”</button></div>`
  }
  function renderHiddenWord(st) {
    const setter = (st.hwOrder || [])[st.hwSetterIdx || 0]
    const hints = st.hwHints || []
    let html = `<p class="note" style="text-align:center">Vòng ${st.hwVong || 1}/2 · Người ra đề hiện tại: <b style="color:var(--gold2)">${esc(pName(setter))}</b> · Đợt ${st.hwBatch || 1}/3 · Piece mua đáp án của bạn: <b style="color:var(--gold2)">${(st.hwPieces || {})[myPid] ?? 0}</b></p>`
    const ms = st.hwModelStatus || { status: "ready", progress: 100 }
    if (ms.status === "loading" || ms.status === "idle")
      html += `<div class="warn" style="margin:10px 0">⏳ Đang tải mô hình chấm ngữ nghĩa tiếng Việt${ms.progress ? ` — ${ms.progress}%` : ""}… Gợi ý gửi trong lúc này sẽ ở trạng thái chờ chấm, không bị tính lượt.</div>`
    else if (ms.status === "error")
      html += `<div class="err show" style="margin:10px 0">⚠️ Chưa tải được mô hình chấm ngữ nghĩa${ms.error ? ` (${esc(ms.error)})` : ""}. Có thể gửi gợi ý không chấm điểm. Mỗi lần gửi vẫn tính một lượt. ${view.isHost ? `<button class="btn small" data-hwmodelretry="1" style="margin-left:6px">Thử tải lại mô hình</button>` : "Chờ chủ phòng thử tải lại mô hình."}</div>`
    if (st.hwPhase === "pick") {
      html += `<div class="center-col"><p class="note">Phong bì của bạn (chỉ bạn thấy) — chọn 1 từ làm từ bí mật:</p>
    <div class="hw-env">${(st.hwMyEnvelope || []).map((w) => `<button class="btn ${st.hwMyPick === w ? "" : "dark"}" data-hwpick="${esc(w)}" ${st.hwMyPick || st.hwUsedWords[myPid].includes(w) ? "disabled" : ""}>${esc(w)}</button>`).join("")}</div>
    <p class="note">${(st.order || []).map((pid) => `${esc(pName(pid))}: ${(st.hwPicked || {})[pid] ? "đã chọn 🔒" : "đang chọn…"}`).join(" · ")}</p></div>`
    }
    if (st.hwPhase === "hint" || st.hwPhase === "guess") {
      if (setter === myPid && st.hwMySecret)
        html += `<p class="note" style="text-align:center">Từ bí mật của bạn: <b style="color:var(--gold2)">${esc(st.hwMySecret)}</b> (chỉ bạn thấy)</p>`
      const pendingRow = st.hwPendingHint
        ? `<div class="hw-hint hw-pending"><span class="w">⏳ Đang chấm: “${esc(st.hwPendingHint.word)}”</span><span class="note">đang chấm…</span></div>`
        : ""
      html += `<div class="hw-hints">${hints.length || pendingRow ? hints.map((h) => `<div class="hw-hint"><span class="w">${esc(h.word)}${h.auto ? " <span class='tag grey'>hệ thống gợi ý thêm</span>" : ""}</span>${h.pct == null ? '<span class="note">Không chấm</span>' : `<span class="pct-bar"><i style="width:${h.pct}%"></i></span><b class="pct">${h.pct}%</b>`}</div>`).join("") + pendingRow : `<p class="note" style="text-align:center">Chưa có gợi ý nào.</p>`}</div>
    <p class="note" style="text-align:center;margin-top:6px">Điểm tương đồng do mô hình ước lượng.</p>`
      if (st.hwPhase === "hint" && setter === myPid) {
        const used = hints.filter((h) => h.batch === (st.hwBatch || 1) && !h.auto).length
        html += `<div class="controls-row" style="margin-top:12px"><input class="word-input" id="hw-hint-input" placeholder="Nhập từ hoặc cụm từ tiếng Việt…" maxlength="${HW_MAX_INPUT}" value="${esc(ui.hwWord)}" /><button class="btn" data-hwhint="1" ${st.hwPendingHint ? "disabled" : ""}>${ms.status === "error" ? "Gửi không chấm" : "Gửi gợi ý"} (${used}/${HW_MAX_HINTS})</button><button class="btn dark" data-hwendhints="1" ${st.hwPendingHint ? "disabled" : ""}>Kết thúc gợi ý → sang đoán</button></div>
      ${ui.hwSuggest && ui.hwSuggest.target === "hint" ? hwSuggestHtml(ui.hwSuggest) : ""}
      <p class="note" style="text-align:center">Mỗi gợi ý là một từ hoặc cụm từ tiếng Việt tự do (tối đa ${HW_MAX_INPUT} ký tự) — không cần có sẵn trong từ điển. Gợi ý chứa nguyên từ bí mật sẽ bị chặn. Đạt ≥${HW_HINT_THRESHOLD}% sẽ kết thúc ngay giai đoạn gợi ý; kết thúc sớm công khai thêm gợi ý gần nghĩa nhất.</p>`
      }
      if (st.hwPhase === "guess") {
        const submitted = (st.hwSubmitted || {})[myPid]
        if (setter !== myPid && !submitted) {
          html += `<div class="controls-row" style="margin-top:12px"><input class="word-input" id="hw-guess-input" placeholder="Nhập từ hoặc cụm từ tiếng Việt…" maxlength="${HW_MAX_INPUT}" value="${esc(ui.hwGuess)}" />
        ${ui.hwUseExtra ? `<input class="word-input" id="hw-guess2-input" placeholder="Nhập từ hoặc cụm từ tiếng Việt…" maxlength="${HW_MAX_INPUT}" value="${esc(ui.hwGuess2)}" />` : ""}
        <button class="btn" data-hwguess="1">Nộp đáp án</button>
        <button class="btn ${ui.hwUseExtra ? "" : "dark"}" data-hwextra="1">${ui.hwUseExtra ? "Hủy đáp án thêm" : "Dùng 1 Piece: thêm 1 đáp án"}</button></div>
        ${ui.hwSuggest && ui.hwSuggest.target === "guess" ? hwSuggestHtml(ui.hwSuggest) : ""}
        <p class="note" style="text-align:center">Đáp án có thể là từ hoặc cụm từ tự do, nhưng chỉ tính ĐÚNG khi khớp từ chuẩn hoặc biến thể đã duyệt — điểm tương đồng cao không tự tính là đúng. Mọi đáp án giữ kín tới khi cả phòng nộp xong.</p>`
        } else if (setter !== myPid)
          html += `<p class="note" style="text-align:center;margin-top:10px">Bạn đã nộp đáp án — chờ công bố…</p>`
        html += `<p class="note" style="text-align:center">${(st.order || [])
          .filter((t) => t !== setter)
          .map((pid) => `${esc(pName(pid))}: ${(st.hwSubmitted || {})[pid] ? "đã nộp 🔒" : "đang nghĩ…"}`)
          .join(" · ")}</p>`
      }
    }
    if (st.hwLastTurn) html += `<p class="note">Từ của lượt trước · <b>${esc(st.hwLastTurn.word)}</b></p>`
    const revealed = st.hwRevealed?.length ? st.hwRevealed : st.hwLastTurn?.revealed
    if (revealed?.length) {
      html += `<div class="card" style="margin-top:14px"><h3 style="font-size:1rem">Kết quả đợt công bố gần nhất</h3>${revealed.map((r) => `<p style="margin-top:6px">${esc(pName(r.token))}: ${r.missed ? "không nộp" : r.answers.map((a) => `“${esc(a)}”`).join(", ")} — ${r.correct ? "✅ ĐÚNG" : "❌ sai"}</p>`).join("")}</div>`
    }
    return html
  }
  function bindHiddenWord(st) {
    $$("[data-hwpick]").forEach((b) => {
      b.onclick = () => act({ type: "hwPick", word: b.dataset.hwpick })
    })
    const mr = $("[data-hwmodelretry]")
    if (mr)
      mr.onclick = () => {
        hwRetryModel()
        toast("Đang thử tải lại mô hình chấm ngữ nghĩa…")
      }
    const submitHint = (w) => {
      ui.hwSuggest = null
      ui.hwWord = ""
      act({ type: "hwHint", word: w })
    }
    const submitGuess = (first) => {
      const words = [first]
      if (ui.hwUseExtra && ui.hwGuess2.trim()) words.push(ui.hwGuess2.trim())
      ui.hwSuggest = null
      ui.hwGuess = ""
      ui.hwGuess2 = ""
      ui.hwUseExtra = false
      act({ type: "hwGuess", words })
    }
    const hi = $("#hw-hint-input")
    if (hi) {
      hi.oninput = () => {
        ui.hwWord = hi.value
      }
      hi.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.isComposing) {
          e.preventDefault()
          const b = $("[data-hwhint]")
          if (b) b.click()
        }
      })
    }
    const hb = $("[data-hwhint]")
    if (hb)
      hb.onclick = () => {
        const w = ui.hwWord.trim()
        if (!w) {
          toast("Hãy nhập gợi ý.")
          return
        }
        const cands = hwDiacriticCandidates(w)
        if (cands) {
          ui.hwSuggest = { target: "hint", raw: hwNorm(w), cands }
          renderGame()
          return
        }
        submitHint(w)
      }
    const eh = $("[data-hwendhints]")
    if (eh) eh.onclick = () => act({ type: "hwEndHints" })
    const g1 = $("#hw-guess-input")
    if (g1) {
      g1.oninput = () => {
        ui.hwGuess = g1.value
      }
      g1.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.isComposing) {
          e.preventDefault()
          const b = $("[data-hwguess]")
          if (b) b.click()
        }
      })
    }
    const g2 = $("#hw-guess2-input")
    if (g2)
      g2.oninput = () => {
        ui.hwGuess2 = g2.value
      }
    const ex = $("[data-hwextra]")
    if (ex)
      ex.onclick = () => {
        ui.hwUseExtra = !ui.hwUseExtra
        renderGame()
      }
    const gb = $("[data-hwguess]")
    if (gb)
      gb.onclick = () => {
        const w = ui.hwGuess.trim()
        if (!w) {
          toast("Hãy nhập đáp án.")
          return
        }
        const cands = hwDiacriticCandidates(w)
        if (cands) {
          ui.hwSuggest = { target: "guess", raw: hwNorm(w), cands }
          renderGame()
          return
        }
        submitGuess(w)
      }
    $$("[data-hwsuggest]").forEach((b) => {
      b.onclick = () => {
        const c = b.dataset.hwsuggest
        if (ui.hwSuggest && ui.hwSuggest.target === "guess") submitGuess(c)
        else submitHint(c)
      }
    })
    const sr = $("[data-hwsuggestraw]")
    if (sr)
      sr.onclick = () => {
        const raw = ui.hwSuggest ? ui.hwSuggest.raw : ""
        if (ui.hwSuggest && ui.hwSuggest.target === "guess") submitGuess(raw)
        else submitHint(raw)
      }
  }

  renderGame()
}
