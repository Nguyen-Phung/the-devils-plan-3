import { mkdirSync, writeFileSync } from "node:fs"
import { GAME_ORDER } from "../src/catalog.js"
import { initGameState, applyGameAction } from "../src/game.js"
import { sanitizeState } from "../src/net/view.js"
import { decide } from "../src/ai/decision.js"
import { eqValidateSecret } from "../src/rules/equation.js"
import { clCounts, CL_BOARD_DEFS, clValidateProof } from "../src/rules/colorlink.js"
const [game = "all", count = "10000", from = "1"] = process.argv.slice(2)
if (![...GAME_ORDER, "all"].includes(game) || ![count, from].every((x) => Number.isSafeInteger(+x) && +x > 0))
  throw Error("game count seed")
const order = ["A", "B"],
  room = { players: order.map((pid) => ({ pid, online: true, name: pid })), lb: {} }
function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
let clock
Date.now = () => clock
const check = (condition, msg) => {
  if (!condition) throw new RangeError(msg)
}
function invariants(s) {
  if (s.finished) check(s.winnerTokens.length && s.winnerTokens.every((t) => order.includes(t)), "winner")
  switch (s.kind) {
    case "wallgo":
      check(
        new Set(s.walls).size === s.walls.length &&
          new Set(s.pieces.map((p) => p.pos.join())).size === s.pieces.length &&
          s.neutral + s.scores[0] + s.scores[1] === 49 &&
          s.breaks.every((x) => x >= 0),
        "territory",
      )
      break
    case "hitstay": {
      const players = Object.values(s.hsPlayers)
      check(
        players.reduce((v, p) => v + p.chips, s.pot) === 60 &&
          players.every((p) => Number.isSafeInteger(p.chips) && p.chips >= 0) &&
          players.reduce((v, p) => v + p.hand.length, s.deck.length) === 35,
        "chips or deck",
      )
      break
    }
    case "equation":
      if (s.eqRound === 1)
        check(
          Object.values(s.eqSecrets).every((g) => eqValidateSecret(g).ok),
          "equation",
        )
      break
    case "colorlink":
      check(
        Object.values(clCounts({ ...s.clPieces, ...s.clProofPieces })).every((n) => n <= 2) && s.clRound <= 5,
        "pairs",
      )
      break
    case "hiddenword":
      check(
        Object.values(s.hwUsedWords).every((words) => new Set(words).size === words.length) &&
          s.hwBatch <= 3 &&
          s.hwVong <= 2 &&
          Object.values(s.hwScores).every((n) => n >= 0),
        "word",
      )
      break
    case "cubes":
      check(s.round <= 5 && Object.values(s.cbScores).every((n) => n >= 0 && n <= 900), "score")
  }
}
function run(game) {
  const stats = {
    game,
    seed: +from,
    count: +count,
    complete: 0,
    draws: 0,
    firstWins: 0,
    crashes: 0,
    deadlocks: 0,
    invalid: 0,
    violations: 0,
    decisions: 0,
    actions: 0,
    timeMs: 0,
    levels: Array.from({ length: 5 }, () => ({ plays: 0, wins: 0, draws: 0 })),
    examples: [],
  }
  const pairs = [
    [0, 1],
    [0, 2],
    [0, 3],
    [0, 4],
    [1, 2],
    [2, 3],
    [3, 4],
    [1, 4],
    [1, 3],
    [2, 4],
  ]
  for (let seed = +from; seed < +from + +count; seed++) {
    let fault = "crashes",
      turn = 0,
      a,
      s
    try {
      clock = 1e9
      Math.random = random(seed)
      const levels = pairs[Math.floor((seed - 1) / 2) % pairs.length].slice()
      if (seed % 2 === 0) levels.reverse()
      for (const l of levels) stats.levels[l].plays++
      s = initGameState(game, order, room)
      const first = s.clFirstIdx ?? s.dealerIdx ?? (s.hwOrder ? order.indexOf(s.hwOrder[0]) : 0)
      let cursor = 0
      while (!s.finished) {
        let actions = [],
          idx
        for (let k = 0; k < 2 && !actions.length; k++) {
          idx = cursor
          cursor = 1 - cursor
          const view = sanitizeState(s, order[idx], false)
          const start = performance.now()
          actions = decide(view, order[idx], levels[idx])
          if (actions.length) {
            stats.timeMs += performance.now() - start
            stats.decisions++
          }
        }
        if (!actions.length || ++turn > 10000) {
          fault = "deadlocks"
          throw Error("no progress")
        }
        for (a of actions) {
          clock += 100
          if (a.type === "hwHint") Object.assign(a, { _pct: null, _unscored: true })
          if (a.type === "clSubmitProof")
            check(
              clValidateProof(CL_BOARD_DEFS[s.clBoardIdx], { ...s.clPieces, ...s.clProofPieces }, s.clPaths)
                .ok,
              "proof",
            )
          fault = "invalid"
          applyGameAction(room, s, order[idx], a)
          stats.actions++
          fault = "violations"
          invariants(s)
          fault = "crashes"
        }
      }
      stats.complete++
      if (s.winnerTokens.length > 1) {
        stats.draws++
        for (const l of levels) stats.levels[l].draws++
      } else {
        const win = order.indexOf(s.winnerTokens[0])
        stats.levels[levels[win]].wins++
        if (win === first) stats.firstWins++
      }
    } catch (e) {
      stats[fault]++
      if (stats.examples.length < 4) stats.examples.push({ seed, turn, a, error: e.stack })
    }
  }
  stats.timeMs = +stats.timeMs.toFixed(2)
  mkdirSync("results", { recursive: true })
  writeFileSync("results/" + game + ".json", JSON.stringify(stats, null, 2) + "\n")
  console.log(JSON.stringify(stats))
  if (stats.complete !== +count) process.exitCode = 1
}
for (const id of game === "all" ? GAME_ORDER : [game]) run(id)
