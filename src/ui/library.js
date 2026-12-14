import { GAMES, GAME_ORDER } from "../catalog.js"
import { $, $$ } from "./components.js"
const paths = {
  wallgo:
    '<path d="M5 8H43V40H5Z M5 18H30V40M18 8V30H43M18 30V40M30 8V18H43"/><circle cx="11.5" cy="13" r="3" fill="currentColor"/><circle cx="36.5" cy="35" r="3" fill="currentColor"/>',
  hitstay:
    '<g transform="rotate(12 27 23)"><rect x="14" y="6" width="25" height="34" rx="3"/><path d="M26.5 15L32 23L26.5 31L21 23Z" fill="currentColor"/><path d="M19 11V14M34 32V35"/></g><path d="M12 12L5 14L12 44L27 41"/>',
  equation: '<path d="M5 13H21M13 5V21M30 13H44M6 30L20 44M20 30L6 44M29 33H44M29 40H44" stroke-width="3"/>',
  colorlink:
    '<circle cx="9" cy="10" r="4"/><circle cx="39" cy="38" r="4"/><circle cx="39" cy="10" r="4"/><circle cx="9" cy="38" r="4"/><path d="M13 10H23V38H35M39 14V24H31 M9 34V24H15" stroke-width="2.8"/>',
  cubes:
    '<path d="M24 2L35 8V21L46 27V39L35 45L24 39L13 45L2 39V27L13 21V8Z M13 8L24 14L35 8 M24 14V27L13 21M24 27L35 21M2 27L13 33L24 27L35 33L46 27M13 33V45M24 27V39M35 33V45"/>',
  hiddenword:
    '<path d="M3 11H45V39H3Z M3 11L24 27L45 11M3 39L18 23M45 39L30 23"/><circle cx="24" cy="25" r="7" fill="#25201a"/><path d="M24 22V28"/>',
}
export function library(view, choose, guide) {
  const active = view?.game
  $("#lobby-games").innerHTML = GAME_ORDER.map((id, i) => {
    const g = GAMES[id],
      sel = active === id,
      disabled = view && !view.isHost
    return `<article class="game-card card ${sel ? "sel" : ""}">
 <button class="choose" data-game="${id}" ${disabled ? "disabled" : ""} aria-pressed="${sel}">
 <span class="card-top"><svg viewBox="0 0 48 48">${paths[id]}</svg><span class="rank">${sel ? "ĐÃ CHỌN" : "0" + (i + 1)}</span></span>
 <strong>${g.name}</strong>
 <span class="meta">${g.min}${g.max === g.min ? "" : "–" + g.max} người <span>·</span> <span>+${g.winPieces} Piece</span></span></button>
 <button class="guide" data-guide="${id}" aria-label="Luật chơi ${g.name}">Luật chơi ↗</button></article>`
  }).join("")
  $$("[data-game]").forEach((b) => (b.onclick = () => choose(b.dataset.game)))
  $$("[data-guide]").forEach((b) => (b.onclick = () => guide(b.dataset.guide)))
  const g = GAMES[active],
    n = view?.players.length
  $("#start-row").classList.toggle("hidden", !view?.isHost)
  $("#start-btn").disabled = !g || n < g.min || n > g.max
  $("#start-btn").textContent = g
    ? n > g.max || n < g.min
      ? "Cần " + g.min + (g.max === g.min ? "" : "–" + g.max) + " người"
      : "Bắt đầu · " + g.name
    : "Chọn trò để bắt đầu"
}
