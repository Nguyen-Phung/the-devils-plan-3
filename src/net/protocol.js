import { GAMES } from "../catalog.js"
const int = Number.isSafeInteger
const str = (s) => typeof s === "string" && s.length <= 200
const cell = (p) => Array.isArray(p) && p.length === 2 && p.every(int)
const plain = (x) => !!x && typeof x === "object" && Object.getPrototypeOf(x) === Object.prototype
const none = () => true
const schema = {
  place: (a) => int(a.r) && int(a.c) && ["circle", "square"].includes(a.kind),
  move: (a) => int(a.piece) && Array.isArray(a.path) && [2, 3].includes(a.path.length) && a.path.every(cell),
  wall: (a) => str(a.wall),
  cancel: none,
  skip: none,
  reveal: (a) => int(a.piece),
  check: none,
  call: none,
  raise: (a) => int(a.amount),
  fold: none,
  hit: none,
  stay: none,
  next: none,
  eqSecret: (a) => Array.isArray(a.syms) && a.syms.length === 9 && a.syms.every(str),
  eqGuess: (a) => schema.eqSecret(a),
  clChoose: (a) => a.value === 1 || a.value === 0,
  clPlace: (a) =>
    Array.isArray(a.placements) &&
    [1, 2].includes(a.placements.length) &&
    a.placements.every(schema.clAddPiece),
  clChallenge: none,
  clAddPiece: (a) => plain(a) && int(a.r) && int(a.c) && str(a.sym),
  clRemovePiece: (a) => int(a.r) && int(a.c),
  clPaths: (a) =>
    plain(a.proofPaths) &&
    Object.values(a.proofPaths).every((path) => Array.isArray(path) && path.length <= 49 && path.every(cell)),
  clSubmitProof: none,
  clConcede: none,
  clNext: none,
  answer: (a) => int(a.value),
  hwPick: (a) => str(a.word),
  hwHint: (a) => str(a.word),
  hwEndHints: none,
  hwGuess: (a) => Array.isArray(a.words) && a.words.length <= 2 && a.words.every(str),
}
export function validAction(a) {
  return (
    plain(a) &&
    str(a.type) &&
    Object.hasOwn(schema, a.type) &&
    !Object.keys(a).some((k) => k.startsWith("_")) &&
    schema[a.type](a)
  )
}
// Same phase key for simultaneous submissions. A turn change, rematch or timer
// invalidates old keys even if the player is the same.
export function turnKey(s) {
  switch (s.kind) {
    case "equation":
      return [s.eqVan, s.eqPhase, s.eqRound].join("/")
    case "hiddenword":
      return [s.hwVong, s.hwSetterIdx, s.hwBatch, s.hwPhase, s.hwHints.length].join("/")
    case "cubes":
      return String(s.round)
    case "colorlink":
      return [s.clRound, s.clPhase, s.clTurnCount].join("/")
    case "hitstay":
      return [s.round, s.phase, s.turnIdx, s.currentBet, s.deck.length].join("/")
    case "wallgo":
      return [s.round, s.turnIdx, s.phase, s.placeIdx, s.walls.length].join("/")
    default:
      return ""
  }
}
export function acceptEnvelope(session, msg, match, turn) {
  if (!plain(msg) || !int(msg.seq) || msg.seq !== session.seq + 1) return false
  session.seq = msg.seq
  return msg.match === match && msg.turn === turn && validAction(msg.action)
}
export function safePacket(data, max = 16000) {
  if (!plain(data)) return false
  try {
    return JSON.stringify(data).length <= max
  } catch {
    return false
  }
}
// Only textContent / escaped text slots may contain arbitrary display strings.
// Restrict keys and scalar fields before using board geometry or CSS class names.
function validFields(input, depth = 0, field = "") {
  if (depth > 12) return false
  if (Array.isArray(input))
    return input.length <= 3000 && input.every((v) => validFields(v, depth + 1, field))
  if (plain(input))
    return Object.entries(input).every(
      ([k, v]) =>
        /^[a-zA-Z0-9_,]+$/.test(k) &&
        !["__proto__", "constructor", "prototype"].includes(k) &&
        validFields(v, depth + 1, k),
    )
  if (typeof input === "string")
    return (
      ["name", "log", "clLog", "message", "clRoundReason", "error", "endReason"].includes(field) ||
      !/[<>"'`=&]/.test(input.replace(/^=$/, ""))
    )
  return input === null || typeof input === "boolean" || Number.isFinite(input)
}
export function freshView(view, code, pid, revision) {
  if (
    !safePacket(view, 250000) ||
    view.code !== code ||
    !int(view.rev) ||
    view.rev <= revision ||
    !int(view.match) ||
    !str(view.turn) ||
    !int(view.now)
  )
    return false
  if (
    !["lobby", "playing", "finished"].includes(view.status) ||
    !Array.isArray(view.players) ||
    view.players.length > 6 ||
    !view.players.every((p) => plain(p) && str(p.name) && /^p[a-f0-9]{32}$/.test(p.pid)) ||
    !view.players.some((p) => p.pid === pid && p.isMe)
  )
    return false
  if (view.game !== null && !Object.hasOwn(GAMES, view.game)) return false
  if (
    view.status !== "lobby" &&
    (!view.game ||
      view.state?.kind !== view.game ||
      !Array.isArray(view.state.order) ||
      !view.state.order.includes(pid))
  )
    return false
  return Array.isArray(view.lb) && validFields(view)
}
export const randomId = () => crypto.randomUUID().replaceAll("-", "")
export const roomCode = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(6)),
    (n) => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[n % 31],
  ).join("")
export function cleanName(name) {
  return typeof name === "string"
    ? name
        .normalize("NFC")
        .replace(/[\p{Cf}\p{Cc}]/gu, "")
        .trim()
        .slice(0, 24)
    : ""
}
