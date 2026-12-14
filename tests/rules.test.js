import test from "node:test"
import assert from "node:assert/strict"
import { GAME_ORDER, GAMES } from "../src/catalog.js"
import { initGameState, applyGameAction } from "../src/game.js"
import { wgWinners, wgPathsFor, wgTerritory, wgLegalTurns, wgPartitioned } from "../src/rules/wallgo.js"
import { hsBuildDeck, hsSplitPot, hsShowdownWinners, hsRollLimit } from "../src/rules/hitstay.js"
import { hsPayouts } from "../src/engines/hitstay.js"
import { EQ_SECRET_POOL, eqValidateSecret, eqFeedback, eqEvalSegment } from "../src/rules/equation.js"
import {
  CL_BOARD_DEFS,
  clValidatePlacementTurn,
  clValidateProof,
  clFixedPieces,
  clValidatePath,
  clKey,
} from "../src/rules/colorlink.js"
import { solve } from "../src/ai/colorlink.js"
import {
  hwNorm,
  hwLeaks,
  hwAutoHint,
  HW_BANK,
  hwHasNegation,
  hwIsCorrect,
  hwDiacriticCandidates,
} from "../src/rules/hiddenword.js"
import { makeScorer, similarity } from "../src/ai/semantic.js"
import { decide } from "../src/ai/decision.js"
import { sanitizeState } from "../src/net/view.js"
const ids = ["a", "b", "c", "d", "e", "f"]
const room = { players: ids.map((pid) => ({ pid, name: pid, online: true })), lb: {} }
const game = (kind, n = 2) => initGameState(kind, ids.slice(0, n), room)
const act = (s, t, a) => applyGameAction(room, s, t, a)
test("roster bounds, membership, no action after finish", () => {
  for (const id of GAME_ORDER) {
    assert.throws(() => game(id, 1))
    assert.throws(() => initGameState(id, ["a", "a"], room))
    const s = game(id)
    assert.throws(() => act(s, "x", { type: "next" }))
    s.finished = true
    const before = structuredClone(s)
    act(s, "a", { type: "place" })
    assert.deepEqual(s, before)
  }
})
test("wall direction, occupancy, one break only", () => {
  const p = { owner: 0, pos: [3, 3], kind: "circle", id: "a" }
  const ends = (walls, b = 0, ps = [p]) =>
    wgPathsFor(new Set(walls), p, ps, b).map((t) => t.cells.at(-1).join())
  assert(ends([]).includes("2,4"))
  assert(!ends([]).includes("1,3"))
  p.kind = "square"
  assert(ends([]).includes("1,3"))
  assert(!ends([]).includes("2,4"))
  assert(!ends(["H3,3"]).includes("2,3"))
  assert(ends(["H3,3"], 1).includes("2,3"))
  assert(!ends(["H3,3", "H2,3"], 1).includes("1,3"))
  assert(!ends([], 0, [p, { id: "b", pos: [2, 3] }]).includes("1,3"))
})
test("placement, unauthorized turn, cancel restores a broken wall and credit", () => {
  const s = game("wallgo", 3)
  assert.throws(() => act(s, "a", { type: "place", r: 0.5, c: 1 }))
  assert.throws(() => act(s, "b", { type: "place", r: 0, c: 1 }))
  for (let c = 0; c < 6; c++) act(s, s.order[s.turnIdx], { type: "place", r: 0, c })
  s.walls = ["H1,0"]
  const t = wgLegalTurns(new Set(s.walls), s.pieces, 0, 1).find((x) => x.path.breakWall)
  const before = structuredClone(s.pieces)
  act(s, "a", { type: "move", piece: t.pieceIdx, path: t.path.cells })
  assert.deepEqual(s.walls, [])
  act(s, "a", { type: "cancel" })
  assert.deepEqual(s.walls, ["H1,0"])
  assert.deepEqual(s.pieces, before)
  assert.equal(s.breaks[0], 1)
  act(s, "a", { type: "move", piece: t.pieceIdx, path: t.path.cells })
  act(s, "a", { type: "wall", wall: t.wall })
  assert.equal(s.breaks[0], 0)
})
test("territory conservation for 128 wall patterns and largest-region tiebreak", () => {
  const pieces = [
    { owner: 0, pos: [0, 0] },
    { owner: 1, pos: [6, 6] },
  ]
  for (let mask = 0; mask < 128; mask++) {
    const walls = new Set(
      Array.from({ length: 7 }, (_, i) => i)
        .filter((i) => mask & (1 << i))
        .map((i) => "H3," + i),
    )
    const t = wgTerritory(walls, pieces, 2)
    assert.equal(t.totals[0] + t.totals[1] + t.neutral, 49)
    assert.equal(wgPartitioned(walls, pieces), mask === 127)
    if (mask === 127) assert.deepEqual(t.totals, [21, 28])
  }
  assert.deepEqual(wgWinners([23, 23], [15, 16]), [1])
  assert.deepEqual(wgWinners([20, 20], [10, 10]), [0, 1])
})
test("deck histogram, limit, showdown ties and all bust", () => {
  const deck = hsBuildDeck()
  assert.equal(new Set(deck.map((c) => c.id)).size, 35)
  assert.deepEqual(
    [-1, 1, 2, 3, 4, 5, 6, 7].map((v) => deck.filter((c) => c.v === v).length),
    [7, 7, 6, 5, 4, 3, 2, 1],
  )
  for (let i = 0; i < 500; i++) {
    const l = hsRollLimit()
    assert(l >= 5 && l <= 12)
  }
  const entries = [
    { idx: 0, sum: 7, count: 3 },
    { idx: 1, sum: 7, count: 4 },
    { idx: 2, sum: 8, count: 3 },
  ]
  assert.deepEqual(hsShowdownWinners(entries, 7), [1])
  assert.deepEqual(hsShowdownWinners(entries, 6), [0, 1, 2])
  assert.deepEqual(
    [...hsSplitPot(11, [0, 1], 1, 3)],
    [
      [0, 5],
      [1, 6],
    ],
  )
})
test("side pots cap winnings, preserve every chip including folded bets", () => {
  const ps = { a: { betTotal: 2 }, b: { betTotal: 8 }, c: { betTotal: 8 } }
  const result = hsPayouts(
    ps,
    ["a", "b", "c"],
    [
      { idx: 0, sum: 7, count: 3 },
      { idx: 1, sum: 6, count: 3 },
    ],
    7,
    0,
  )
  assert.deepEqual(
    [...result],
    [
      [0, 6],
      [1, 12],
    ],
  )
  for (let a = 1; a <= 8; a++)
    for (let b = 1; b <= 8; b++)
      for (let c = 1; c <= 8; c++) {
        const r = hsPayouts(
          { a: { betTotal: a }, b: { betTotal: b }, c: { betTotal: c } },
          ["a", "b", "c"],
          [0, 1, 2].map((idx) => ({ idx, sum: 6, count: 3 })),
          8,
          0,
        )
        assert.equal(
          [...r.values()].reduce((s, v) => s + v, 0),
          a + b + c,
        )
      }
})
test("simultaneous reveal and strict integer bets", () => {
  const s = game("hitstay")
  act(s, "a", { type: "reveal", piece: 0 })
  const v = sanitizeState(s, "b", false)
  assert.equal(v.deck, undefined)
  assert(v.hsPlayers.a.hand.every((c) => c.v === null))
  assert.equal(v.hsPlayers.a.publicIdx, -1)
  act(s, "b", { type: "reveal", piece: 1 })
  for (const amount of [0, "2", 0.2, NaN, Infinity, 1000])
    assert.throws(() => act(s, s.order[s.turnIdx], { type: "raise", amount }))
  assert.equal(s.pot, 2)
})
test("exact rationals, precedence, invalid expression budget and all generated secrets", () => {
  for (const secret of EQ_SECRET_POOL) assert(eqValidateSecret(secret).ok, secret.join(""))
  for (const s of ["12-5=7+0", "8/0+1=2+3", "01+02=003", "0^0+2=3+0", "3+2=2+2+2", "2^99=1+10", "a+b+c=d+e"])
    assert(!eqValidateSecret([...s]).ok)
  const value = (x) => eqEvalSegment([...x])
  assert.equal(value("-2^2").n, -4n)
  assert.equal(value("2^2^3").n, 256n)
  assert.equal(value("1+2*3").n, 7n)
  assert.deepEqual(value("1/3+1/6"), { n: 1n, d: 2n })
  assert.throws(() => value("9".repeat(1000)))
})
test("duplicate feedback uses exactly min(secret,guess) symbols", () => {
  for (const a of EQ_SECRET_POOL)
    for (const b of EQ_SECRET_POOL.slice(0, 10)) {
      const fb = eqFeedback(a, b)
      for (const t of new Set(a))
        assert.equal(
          a.filter((x, i) => x === t && fb[i] !== "r").length,
          Math.min(a.filter((x) => x === t).length, b.filter((x) => x === t).length),
        )
    }
})
test("two correct simultaneous guesses restart a fresh hand", () => {
  const s = game("equation")
  for (const pid of s.order) act(s, pid, { type: "eqSecret", syms: EQ_SECRET_POOL[0] })
  act(s, "a", { type: "eqGuess", syms: EQ_SECRET_POOL[0] })
  const v = sanitizeState(s, "b", false)
  assert.equal(v.eqPending, undefined)
  assert.equal(v.eqSecrets, undefined)
  assert.throws(() => act(s, "a", { type: "eqGuess", syms: EQ_SECRET_POOL[1] }))
  act(s, "b", { type: "eqGuess", syms: EQ_SECRET_POOL[0] })
  assert.equal(s.eqVan, 2)
  assert.equal(s.eqPhase, "create")
})
test("Color Link checks distinct symbols, holes, lengths, overlap and intersections", () => {
  const def = CL_BOARD_DEFS[0],
    valid = (p, n) => clValidatePlacementTurn(def, {}, p, n).ok
  assert(!valid([{ sym: "A", r: 0.5, c: 0 }], 1))
  assert(
    !valid(
      [
        { sym: "A", r: 0, c: 0 },
        { sym: "A", r: 1, c: 0 },
      ],
      2,
    ),
  )
  assert(!clValidatePlacementTurn(CL_BOARD_DEFS[1], {}, [{ sym: "A", r: 2, c: 3 }], 1).ok)
  const path = Array.from({ length: 6 }, (_, c) => [0, c]),
    pieces = { "0,0": "A", "0,5": "A" }
  assert(clValidateProof(def, pieces, { A: path }).ok)
  assert(!clValidatePath(def, pieces, "A", path, new Set(["0,3"])).ok)
  assert(!clValidateProof(def, pieces, { A: path.slice(1) }).ok)
  assert(!clValidateProof(def, pieces, { A: [...path.slice(0, 3), [0, 1], ...path.slice(3)] }).ok)
})
test("bounded CSP distinguishes timeout vs impossible, resolves odd endpoints and verifies proofs", () => {
  const def = CL_BOARD_DEFS[0]
  assert.equal(solve(def, { "0,0": "A" }, 0).status, "timeout")
  assert.equal(solve(def, { "0,0": "A", "0,1": "B", "1,0": "C" }, 100).status, "impossible")
  for (const board of CL_BOARD_DEFS) {
    const pieces = clFixedPieces(board)
    if (!board.fixed.length) pieces["2,2"] = "A"
    const result = solve(board, pieces, 50000)
    assert.equal(result.status, "solved", board.name)
    for (const { r, c, sym } of result.extras) pieces[clKey(r, c)] = sym
    assert(clValidateProof(board, pieces, result.paths).ok)
  }
})
test("Vietnamese NFC, free phrases, variants, punctuation, negation and safe auto clues", () => {
  assert.equal(hwNorm("  CÀ,   PHÊ!! ".normalize("NFD")), "cà phê")
  assert(hwIsCorrect("ô tô", "Xe hơi"))
  assert(hwLeaks("bánh mì", "bánh-mỳ!"))
  assert(hwLeaks("bánh mì", "banh mi"))
  assert(!hwLeaks("hoa", "hoàn thành"))
  assert(hwHasNegation("không phải"))
  assert(!hwHasNegation("hàng không"))
  assert(!hwHasNegation("không gian"))
  assert(hwDiacriticCandidates("ca phe").includes("cà phê"))
  for (const def of HW_BANK) {
    const hint = hwAutoHint(def.word, [])
    assert(hint && !hwLeaks(def.word, hint), def.word)
  }
})
test("semantic cache, negation and rejection of invalid vectors", async () => {
  let calls = 0
  const score = makeScorer(async () => {
    calls++
    return { data: [1, 0] }
  })
  assert.equal(await score("Bàn", "mặt phẳng"), 100)
  await score("bàn", "mặt phẳng")
  assert.equal(calls, 2)
  assert(similarity("mèo", "không phải thú cưng", 0.9) < similarity("mèo", "thú cưng", 0.9))
  assert.throws(() => similarity("bàn", "mặt phẳng", NaN))
  await assert.rejects(makeScorer(async () => null)("bàn", "mặt phẳng"))
})
test("Cubes redaction, deadline, input, hidden score and total", () => {
  const s = game("cubes"),
    value = s.stacks[0].total
  assert.equal(
    value,
    s.stacks[0].heights.flat().reduce((a, b) => a + b),
  )
  assert.throws(() => act(s, "a", { type: "answer", value: "2" }))
  act(s, "a", { type: "answer", value })
  assert.throws(() => act(s, "a", { type: "answer", value }))
  const v = sanitizeState(s, "b", false)
  assert.equal(v.stacks.length, 1)
  assert.equal(v.stacks[0].total, -1)
  assert.equal(v.cbScores.a, 0)
  assert.equal(decide(v, "b", 4)[0].value, value)
  s.roundStartedAt -= 31000
  assert.throws(() => act(s, "b", { type: "answer", value }))
  act(s, "a", { type: "expire" })
  assert.equal(s.round, 2)
})
for (const id of GAME_ORDER)
  test("largest table completes with bot views · " + id, () => {
    const s = game(id, GAMES[id].max)
    for (let turn = 0; turn < 10000 && !s.finished; turn++) {
      let moved = false
      for (const pid of s.order) {
        const acts = decide(sanitizeState(s, pid, false), pid, 2)
        if (!acts.length) continue
        for (const a of acts) act(s, pid, a.type === "hwHint" ? { ...a, _pct: null, _unscored: true } : a)
        moved = true
        break
      }
      assert(moved)
    }
    assert(s.finished)
  })
