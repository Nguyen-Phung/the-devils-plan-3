// The host serializes hint submissions. Timeout terminates the worker, so
// retry never shares a half-initialized ONNX session with the previous job.
export class Model {
  constructor(change = () => {}) {
    this.change = change
    this.status = { status: "idle" }
    this.id = 0
  }
  update(status, progress = 0, error = "") {
    this.status = { status, progress, error }
    this.change(this.status)
  }
  load() {
    if (this.ready) return this.ready
    this.update("loading")
    this.ready = this.call(null, null, 120000)
      .then(() => this.update("ready", 100))
      .catch((err) => {
        this.fail(err)
        throw err
      })
    return this.ready
  }
  fail(err) {
    this.worker?.terminate()
    this.worker = null
    this.ready = null
    this.update("error", 0, err.message)
  }
  score(secret, word) {
    const next = () => this.evaluate(secret, word)
    this.queue = (this.queue || Promise.resolve()).then(next, next)
    return this.queue
  }
  async evaluate(secret, word) {
    await this.load()
    try {
      return await this.call(secret, word, 12000)
    } catch (err) {
      this.fail(err)
      throw err
    }
  }
  call(secret, word, timeout) {
    return new Promise((resolve, reject) => {
      this.worker ??= new Worker(new URL("./model-worker.js", import.meta.url), { type: "module" })
      const id = ++this.id
      const timer = setTimeout(() => reject(Error("Quá thời gian tải hoặc chấm.")), timeout)
      this.worker.onmessage = ({ data }) => {
        if (data.progress !== undefined) {
          if (data.progress >= this.status.progress + 5) this.update("loading", data.progress)
          return
        }
        if (data.id !== id) return
        clearTimeout(timer)
        if (data.error) reject(Error(data.error))
        else resolve(data.score)
      }
      this.worker.onerror = () => {
        clearTimeout(timer)
        reject(Error("Không thể khởi chạy bộ chấm."))
      }
      this.worker.postMessage({ id, secret, word })
    })
  }
}
