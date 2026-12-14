import { clone } from "../shared.js"
/* ---------- Che thông tin bí mật theo người xem ---------- */
export function sanitizeState(state, viewerPid, finished) {
  if (!state || !state.kind) return state || {}
  const s = clone(state)
  if (s.kind === "equation") {
    const secrets = s.eqSecrets || {}
    if (finished) {
      s.eqReveal = secrets
      s.eqMySecret = secrets[viewerPid]
    }
    if (!finished) {
      s.eqMySecret = secrets[viewerPid]
      s.eqMyAuto = !!(s.eqAuto || {})[viewerPid]
      const pend = s.eqPending || {}
      s.eqSubmitted = Object.fromEntries((s.order || []).map((t) => [t, !!pend[t]]))
      s.eqCreated = Object.fromEntries((s.order || []).map((t) => [t, !!secrets[t]]))
      if (s.guesses)
        for (const [tok, list] of Object.entries(s.guesses))
          if (tok !== viewerPid) s.guesses[tok] = list.map((g) => ({ fb: g.fb, timeout: g.timeout }))
    }
    delete s.eqSecrets
    delete s.eqAuto
    delete s.eqPending
  }
  if (s.kind === "hiddenword") {
    const order = s.order || []
    s.hwMyEnvelope = (s.hwEnvelopes || {})[viewerPid] || []
    s.hwMyPick = (s.hwPicks || {})[viewerPid] || null
    s.hwUsedWords = { [viewerPid]: s.hwUsedWords[viewerPid] }
    if (s.hwPendingHint?.by !== viewerPid) delete s.hwPendingHint
    {
      const setterPid = (s.hwOrder || [])[s.hwSetterIdx || 0]
      if (viewerPid === setterPid && s.hwSecret) s.hwMySecret = s.hwSecret
      s.hwPicked = Object.fromEntries(order.map((t) => [t, !!(s.hwPicks || {})[t]]))
      s.hwSubmitted = Object.fromEntries(order.map((t) => [t, !!(s.hwSubmissions || {})[t]]))
      delete s.hwEnvelopes
      delete s.hwPicks
      delete s.hwSecret
      delete s.hwSubmissions
    }
  }
  if (s.kind === "hitstay" && s.hsPlayers) {
    s.deckCount = (s.deck || []).length
    delete s.deck
    const revealAll = !!s.showdownDone && (finished || s.phase === "roundEnd" || s.phase === "finished")
    for (const [tok, p] of Object.entries(s.hsPlayers)) {
      const isMe = tok === viewerPid
      p.hand = p.hand.map((card, i) => {
        const pub = (s.phase !== "reveal" && i === p.publicIdx) || i >= 3
        const show = isMe || pub || (revealAll && !p.folded)
        return { v: show ? card.v : null, pub }
      })
      if (!isMe && s.phase === "reveal") p.publicIdx = -1
      delete p.acted
    }
  }
  if (s.kind === "cubes" && s.stacks) {
    const cur = s.round || 1
    s.stacks = s.stacks.slice(0, cur).map((st, i) => {
      const roundNo = i + 1
      const mine = (s.answers || {})[String(roundNo)] && s.answers[String(roundNo)][viewerPid]
      const resolved = finished || roundNo < cur || !!mine
      return resolved ? st : { heights: st.heights, total: -1 }
    })
    if (s.answers && !finished) {
      const curAnswers = s.answers[String(cur)]
      if (curAnswers)
        for (const tok of Object.keys(curAnswers))
          if (tok !== viewerPid) {
            s.cbScores[tok] -= curAnswers[tok].points
            curAnswers[tok] = { submitted: true }
          }
    }
  }
  return s
}
