import { hwNorm, hwHasNegation } from "../rules/hiddenword.js"
const equivalent = [
  ["ô tô", "xe hơi"],
  ["tàu hỏa", "xe lửa"],
  ["sân bay", "phi trường", "cảng hàng không"],
  ["trà", "chè xanh"],
  ["bệnh viện", "nhà thương"],
  ["máy bay", "phi cơ"],
  ["bác sĩ", "bác sỹ"],
  ["ca sĩ", "ca sỹ"],
  ["bánh mì", "bánh mỳ"],
]
export function similarity(a, b, cosine) {
  if (!Number.isFinite(cosine)) throw Error("Vector không hợp lệ.")
  const [s, t] = [a, b].map(hwNorm)
  if (s === t) return 100
  if (equivalent.some((row) => row.includes(s) && row.includes(t))) return 98
  const knots = [
    [0, 2],
    [0.15, 8],
    [0.3, 20],
    [0.45, 36],
    [0.6, 52],
    [0.7, 64],
    [0.8, 76],
    [0.88, 85],
    [0.93, 91],
    [0.96, 95],
    [0.985, 98],
    [1, 100],
  ]
  const c = Math.max(0, Math.min(1, cosine))
  const index = knots.findIndex(([x], i) => i && c <= x)
  const [x0, y0] = knots[index - 1],
    [x, y] = knots[index]
  const score = y0 + ((c - x0) * (y - y0)) / (x - x0)
  return Math.round(hwHasNegation(s) === hwHasNegation(t) ? score : score * 0.45)
}
export function makeScorer(extract) {
  const embeddings = new Map()
  async function embed(text) {
    if (!embeddings.has(text)) {
      const out = await extract(text, { pooling: "mean", normalize: true })
      if (!out?.data?.length) throw Error("Không nhận được vector.")
      if (embeddings.size >= 160) embeddings.delete(embeddings.keys().next().value)
      embeddings.set(text, out.data)
    }
    return embeddings.get(text)
  }
  return async (secret, hint) => {
    const a = await embed(hwNorm(secret)),
      b = await embed(hwNorm(hint))
    return similarity(
      secret,
      hint,
      a.reduce((sum, x, i) => sum + x * b[i], 0),
    )
  }
}
