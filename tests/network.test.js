import test from "node:test"
import assert from "node:assert/strict"
import { EventEmitter } from "node:events"
import { Host, credit, timeoutAction } from "../src/net/host.js"
import { acceptEnvelope, turnKey, validAction, freshView, safePacket, roomCode } from "../src/net/protocol.js"
import { Transport } from "../src/net/transport.js"
import { applyGameAction, initGameState } from "../src/game.js"
import { sanitizeState } from "../src/net/view.js"
import { GAME_ORDER } from "../src/catalog.js"
const a = "p" + "a".repeat(32),
  b = "p" + "b".repeat(32),
  c = "p" + "c".repeat(32)
function setup(t, id, n = 2) {
  const h = new Host(
    "ABC234",
    a,
    "An",
    () => {},
    () => {},
  )
  t.after(() => h.close())
  const r = h.room
  for (const pid of [b, c].slice(0, n - 1)) r.players.push({ pid, name: "Bình", online: true })
  r.game = id
  r.match = 1
  r.status = "playing"
  r.state = initGameState(
    id,
    r.players.map((p) => p.pid),
    r,
  )
  return h
}
test("untrusted messages, host-only fields, nested payloads", () => {
  for (const v of [
    null,
    false,
    [],
    {},
    { type: "tick" },
    { type: "__proto__" },
    { type: "hwHint", word: "a", _pct: 100 },
    { type: "answer", value: 1.1 },
    { type: "clPlace", placements: [null] },
    { type: "clPaths", proofPaths: { X: [[0, 1.1]] } },
    { type: "move", piece: 1, path: [null, null] },
    { type: "eqSecret", syms: "012345678" },
    { type: "raise", amount: "2" },
  ])
    assert(!validAction(v))
  assert(!safePacket({ data: "a".repeat(20000) }))
  for (let n = 0; n < 100; n++) assert.match(roomCode(), /^[A-HJKMNP-Z2-9]{6}$/)
})
test("duplicate, stale, different match, future sequence", () => {
  const x = { seq: 0 },
    packet = { seq: 1, turn: "1", match: 2, action: { type: "answer", value: 4 } }
  assert(!acceptEnvelope(x, { ...packet, seq: 2 }, 2, "1"))
  assert(acceptEnvelope(x, packet, 2, "1"))
  assert(!acceptEnvelope(x, packet, 2, "1"))
  assert(!acceptEnvelope(x, { ...packet, seq: 2 }, 3, "1"))
  assert(!acceptEnvelope(x, { ...packet, seq: 3 }, 2, "2"))
})
test("valid snapshots per game, reject wrong seat, stale revision and unsafe value", (t) => {
  for (const id of GAME_ORDER) {
    const h = setup(t, id)
    const v = JSON.parse(JSON.stringify(h.view(b)))
    assert(freshView(v, "ABC234", b, -1), id)
    assert(!freshView(v, "ABC234", a, -1))
    assert(!freshView(v, "ABC234", b, v.rev))
    v.state.scores = ["<b>"]
    assert(!freshView(v, "ABC234", b, -1))
  }
})
test("tokens bind seats, rotate on resume and ignore delayed close", (t) => {
  class Link extends EventEmitter {
    open = true
    send(p) {
      this.packet = p
    }
    close() {
      this.emit("close")
    }
  }
  const h = setup(t, "wallgo")
  h.lobby()
  const transport = new Transport({ broadcast: () => {} })
  transport.room = h.room
  const join = (token) => {
    const link = new Link()
    transport.incoming(link)
    link.emit("data", { t: "hello", name: "Guest", pid: a, token })
    return link
  }
  const first = join(null),
    seat = first.packet.pid
  assert.notEqual(a, seat)
  const next = join(first.packet.token)
  assert.equal(next.packet.pid, seat)
  assert.notEqual(next.packet.token, first.packet.token)
  first.close()
  assert(h.room.players.at(-1).online)
  const other = join(first.packet.token)
  assert.notEqual(other.packet.pid, seat)
  next.close()
  other.close()
  transport.close()
})
test("simultaneous answers share a turn key and cannot score twice", async (t) => {
  const h = setup(t, "cubes"),
    s = h.room.state
  const before = turnKey(s)
  await h.handle(a, { type: "answer", value: 0 })
  assert.equal(turnKey(s), before)
  await h.handle(b, { type: "answer", value: 0 })
  assert.notEqual(turnKey(s), before)
  const reward = { winnerTokens: [a], winPieces: 3 }
  credit(h.room, reward)
  credit(h.room, reward)
  assert.equal(h.room.lb[a].pieces, 3)
  assert.equal(h.room.lb[b].matches, 1)
})
test("host advances all six expired clocks and rejects a late action", (t) => {
  for (const [id, key] of Object.entries({
    wallgo: "turnDeadline",
    equation: "eqDeadline",
    colorlink: "clDeadline",
    hitstay: "hsDeadline",
    cubes: "roundStartedAt",
    hiddenword: "hwDeadline",
  })) {
    const h = setup(t, id),
      s = h.room.state
    s[key] = 1
    assert(h.tick(), id)
    assert.equal(h.room.rev, 1)
    if (id === "equation") assert.equal(s.eqPhase, "guess")
    if (id === "hitstay") assert.equal(timeoutAction(s).type, "reveal")
    if (id === "cubes") assert.equal(s.round, 2)
    if (id === "colorlink") assert.equal(s.clPhase, "roundEnd")
    if (id === "hiddenword") assert.equal(s.hwPhase, "hint")
    if (id === "wallgo") assert.equal(s.placeIdx, 1)
  }
})
function picked(h) {
  const s = h.room.state
  for (const pid of s.order) applyGameAction(h.room, s, pid, { type: "hwPick", word: s.hwEnvelopes[pid][0] })
  return s.hwOrder
}
test("hidden word never exposes opponent envelope, picks, pending guesses or spent answer early", (t) => {
  const h = setup(t, "hiddenword", 3),
    s = h.room.state
  const [setter, other, last] = picked(h)
  for (const done of [false, true]) {
    const view = sanitizeState(s, other, done)
    assert(
      !view.hwMySecret && !view.hwSecret && !view.hwUsedWords[setter] && !view.hwEnvelopes && !view.hwPicks,
    )
  }
  applyGameAction(h.room, s, setter, { type: "hwHint", word: "những điều gần gũi quanh ta", _pct: 97 })
  s.hwPieces[other] = 1
  applyGameAction(h.room, s, other, { type: "hwGuess", words: ["bình minh", "hoàng hôn"] })
  assert.equal(s.hwSpent[other], 1)
  assert.equal(sanitizeState(s, last, false).hwSubmissions, undefined)
  assert.throws(() => applyGameAction(h.room, s, other, { type: "hwGuess", words: ["a"] }))
})
test("async hint lock, duplicate in flight, failure and retry", async (t) => {
  const h = setup(t, "hiddenword"),
    s = h.room.state
  const [pid] = picked(h)
  h.net = { warn: () => {}, publish: () => {} }
  let resolve
  h.model.score = () =>
    new Promise((done) => {
      resolve = done
    })
  const action = { type: "hwHint", word: "những điều gần gũi quanh ta" }
  const task = h.handle(pid, action)
  await h.handle(pid, action)
  assert(s.hwPendingHint)
  resolve(40)
  await task
  assert.equal(s.hwHints.length, 1)
  h.model.score = async () => {
    throw Error("offline")
  }
  const second = { type: "hwHint", word: "ngày xưa ấy" }
  await h.handle(pid, second)
  assert.equal(s.hwHints.length, 1)
  assert.equal(s.hwPendingHint, null)
  h.model.score = async () => 95
  await h.handle(pid, second)
  assert.equal(s.hwPhase, "guess")
})
test("late embedding discarded on timeout", async (t) => {
  const h = setup(t, "hiddenword"),
    s = h.room.state,
    [pid] = picked(h)
  let finish
  h.model.score = () =>
    new Promise((resolve) => {
      finish = resolve
    })
  const work = h.handle(pid, { type: "hwHint", word: "lời gợi ý của tôi" })
  s.hwDeadline = 1
  h.tick()
  finish(80)
  await work
  assert(s.hwHints.every((x) => x.auto && x.pct === null))
  assert.equal(s.hwPhase, "guess")
})
