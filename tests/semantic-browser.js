import { serve } from "../scripts/server.js"
import { launch } from "./browser-lib.js"
import dataset from "./semantic-data.json" with { type: "json" }
import assert from "node:assert/strict"
const { server, url } = await serve(0, ".")
const b = await launch()
try {
  const p = await b.newPage()
  p.on("requestfailed", (r) => console.error(r.url().split("?")[0], r.failure()))
  p.on("response", (r) => {
    if (!r.ok()) console.error(r.url().split("?")[0], r.status())
  })
  p.on("console", (m) => console.log(m.text().slice(0, 200)))
  await p.goto(url, { waitUntil: "domcontentloaded" })
  const scores = await p.evaluate(async (dataset) => {
    const { Model } = await import("./src/ai/model.js")
    const model = new Model()
    const now = performance.now()
    await model.load()
    console.log("load ms", performance.now() - now)
    const out = []
    for (const [label, s, t] of [...dataset, dataset[0]]) {
      const start = performance.now(),
        score = await model.score(s, t)
      out.push(score)
      console.log(label, s, t, score, Math.round(performance.now() - start) + " ms")
    }
    const t0 = performance.now()
    const cached = new Model()
    await cached.load()
    console.log("reload ms", performance.now() - t0)
    return out
  }, dataset)
  assert(scores.every((x) => Number.isInteger(x) && x >= 0 && x <= 100))
  assert.equal(scores[0], scores.at(-1))
  assert(scores[12] > scores[13] && scores[1] > scores[14])
} finally {
  await b.close()
  server.close()
}
