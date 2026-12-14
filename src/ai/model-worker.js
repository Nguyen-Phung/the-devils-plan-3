import { makeScorer } from "./semantic.js"
const url = "https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/transformers.min.js"
async function load() {
  const { pipeline, env } = await import(url)
  env.allowLocalModels = false
  env.useBrowserCache = true
  env.backends.onnx.wasm.numThreads = 1
  const extractor = await pipeline("feature-extraction", "Xenova/paraphrase-multilingual-MiniLM-L12-v2", {
    revision: "2c4055b12046f11709e9df2c122e59ffbdc2f900",
    quantized: true,
    progress_callback: (p) => {
      if (p.status === "progress" && p.total && p.file.endsWith(".onnx"))
        postMessage({ progress: Math.floor((p.loaded * 100) / p.total) })
    },
  })
  return makeScorer(extractor)
}
let scorer
self.onmessage = async ({ data: { id, secret, word } }) => {
  try {
    scorer ??= await load()
    postMessage({ id, score: word ? await scorer(secret, word) : null })
  } catch (err) {
    postMessage({ id, error: String(err.message).slice(0, 180) })
  }
}
