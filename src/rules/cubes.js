import { rand } from "../shared.js"
/* ================= COUNT THE CUBES ================= */
export const CB_CONFIGS = [
  { cols: 3, rows: 3, maxH: 2, time: 30 },
  { cols: 3, rows: 3, maxH: 3, time: 30 },
  { cols: 4, rows: 3, maxH: 3, time: 35 },
  { cols: 4, rows: 4, maxH: 3, time: 35 },
  { cols: 4, rows: 4, maxH: 4, time: 40 },
]
export function cbGenStack(cfg) {
  let h = [],
    tot = 0,
    attempts = 0
  do {
    h = []
    tot = 0
    for (let y = 0; y < cfg.rows; y++) {
      const row = []
      for (let x = 0; x < cfg.cols; x++) {
        const v = Math.random() < 0.22 ? 0 : 1 + rand(cfg.maxH)
        row.push(v)
        tot += v
      }
      h.push(row)
    }
  } while (++attempts < 32 && tot < cfg.cols * cfg.rows * 0.8)
  if (tot < cfg.cols * cfg.rows * 0.8)
    return { heights: h.map((row) => row.map(() => 1)), total: cfg.cols * cfg.rows }
  return { heights: h, total: tot }
}
