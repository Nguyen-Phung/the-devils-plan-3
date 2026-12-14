export const rand = (n) => Math.floor(Math.random() * n)
export const shuffle = (a) => {
  const x = [...a]
  for (let i = x.length - 1; i > 0; i--) {
    const j = rand(i + 1)
    ;[x[i], x[j]] = [x[j], x[i]]
  }
  return x
}
export const clone = (o) => JSON.parse(JSON.stringify(o))
export const nameOf = (room, pid) => {
  const p = room.players.find((x) => x.pid === pid)
  return p ? p.name : "Người chơi"
}
export const NF = { finished: false, winnerTokens: [], winPieces: 0 }
