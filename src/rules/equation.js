import { rand } from "../shared.js"
/* ================= EQUATION — kiểm chứng + chấm màu ================= */
export const EQ_SYMBOLS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "+", "-", "*", "/", "=", "^"]
export const EQ_DISP = { "+": "+", "-": "−", "*": "×", "/": "÷", "=": "=", "^": "^" }
export const eqDisp = (s) => EQ_DISP[s] || s
export function ratGcd(a, b) {
  a = a < 0n ? -a : a
  b = b < 0n ? -b : b
  while (b) {
    ;[a, b] = [b, a % b]
  }
  return a || 1n
}
export function ratMake(n, d) {
  if (d === 0n) throw new Error("div0")
  if (d < 0n) {
    n = -n
    d = -d
  }
  const g = ratGcd(n, d)
  return { n: n / g, d: d / g }
}
export const ratAdd = (a, b) => ratMake(a.n * b.d + b.n * a.d, a.d * b.d)
export const ratSub = (a, b) => ratMake(a.n * b.d - b.n * a.d, a.d * b.d)
export const ratMul = (a, b) => ratMake(a.n * b.n, a.d * b.d)
export const ratDiv = (a, b) => {
  if (b.n === 0n) throw new Error("div0")
  return ratMake(a.n * b.d, a.d * b.n)
}
export function ratPow(a, b) {
  if (b.d !== 1n) throw new Error("badexp")
  let e = b.n
  if (e > 12n || e < -12n) throw new Error("limit")
  if (a.n === 0n && e <= 0n) throw new Error("zerozero")
  let r = { n: 1n, d: 1n }
  const neg = e < 0n
  if (neg) e = -e
  for (let i = 0n; i < e; i++) {
    r = ratMul(r, a)
    if (r.n < -(10n ** 30n) || r.n > 10n ** 30n || r.d > 10n ** 30n) throw new Error("limit")
  }
  return neg ? ratMake(r.d, r.n) : r
}
/* Tokenize + evaluate one expression segment (no "="). Precedence: ^ (right assoc) > * / > + -. Unary minus allowed at start or after an operator. */
export function eqEvalSegment(syms) {
  if (syms.length > 9) throw new Error("limit")
  const toks = []
  let i = 0
  while (i < syms.length) {
    const ch = syms[i]
    if (ch >= "0" && ch <= "9") {
      let j = i
      while (j < syms.length && syms[j] >= "0" && syms[j] <= "9") j++
      toks.push({ t: "num", text: syms.slice(i, j).join("") })
      i = j
    } else if ("+-*/^".includes(ch)) {
      toks.push({ t: "op", op: ch })
      i++
    } else throw new Error("badchar")
  }
  if (!toks.length) throw new Error("empty")
  let pos = 0
  function parseExpr() {
    let v = parseTerm()
    while (pos < toks.length && toks[pos].t === "op" && (toks[pos].op === "+" || toks[pos].op === "-")) {
      const op = toks[pos++].op
      const r = parseTerm()
      v = op === "+" ? ratAdd(v, r) : ratSub(v, r)
    }
    return v
  }
  function parseTerm() {
    let v = parseUnary()
    while (pos < toks.length && toks[pos].t === "op" && (toks[pos].op === "*" || toks[pos].op === "/")) {
      const op = toks[pos++].op
      const r = parseUnary()
      v = op === "*" ? ratMul(v, r) : ratDiv(v, r)
    }
    return v
  }
  function parsePow() {
    const base = parseAtom()
    if (pos < toks.length && toks[pos].t === "op" && toks[pos].op === "^") {
      pos++
      const exp = parseUnary()
      return ratPow(base, exp)
    }
    return base
  }
  function parseUnary() {
    if (pos < toks.length && toks[pos].t === "op" && toks[pos].op === "-") {
      pos++
      const v = parseUnary()
      return { n: -v.n, d: v.d }
    }
    return parsePow()
  }
  function parseAtom() {
    const tk = toks[pos]
    if (!tk || tk.t !== "num") throw new Error("syntax")
    pos++
    if (tk.text.length > 1 && tk.text[0] === "0") throw new Error("leadingzero")
    return { n: BigInt(tk.text), d: 1n }
  }
  const v = parseExpr()
  if (pos !== toks.length) throw new Error("syntax")
  return v
}
export function eqValidateSecret(syms) {
  if (!Array.isArray(syms) || syms.length !== 9) return { ok: false, error: "Phương trình phải có đúng 9 ô." }
  if (syms.some((s) => !EQ_SYMBOLS.includes(s)))
    return { ok: false, error: "Chỉ dùng số 0–9 và các ký hiệu + − × ÷ = ^." }
  if (!syms.includes("=")) return { ok: false, error: "Phương trình phải có ít nhất một dấu =." }
  const segs = []
  let cur = []
  for (const s of syms) {
    if (s === "=") {
      segs.push(cur)
      cur = []
    } else cur.push(s)
  }
  segs.push(cur)
  if (segs.some((g) => !g.length)) return { ok: false, error: "Hai vế quanh dấu = không được rỗng." }
  let val = null
  for (const g of segs) {
    let v
    try {
      v = eqEvalSegment(g)
    } catch (e) {
      const map = {
        div0: "Có phép chia cho 0 — phương trình không hợp lệ.",
        leadingzero: "Số không được có số 0 ở đầu (ví dụ 07).",
        zerozero: "0^0 không được phép theo quy ước của bản game.",
        badexp: "Số mũ phải là số nguyên.",
        limit: "Giá trị trung gian quá lớn.",
        syntax: "Biểu thức chưa đúng cú pháp (thừa/thiếu toán tử hoặc số).",
        empty: "Biểu thức rỗng.",
        badchar: "Ký tự lạ.",
      }
      return { ok: false, error: map[e.message] || "Biểu thức không hợp lệ." }
    }
    if (val === null) val = v
    else if (v.n !== val.n || v.d !== val.d)
      return { ok: false, error: "Phương trình chưa ĐÚNG — các vế quanh dấu = phải bằng nhau." }
  }
  return { ok: true }
}
export function eqValidateGuess(syms) {
  if (!Array.isArray(syms) || syms.length !== 9) return { ok: false, error: "Chuỗi đoán phải có đúng 9 ô." }
  if (syms.some((s) => !EQ_SYMBOLS.includes(s)))
    return { ok: false, error: "Chỉ dùng số 0–9 và các ký hiệu + − × ÷ = ^." }
  return { ok: true }
}
export function eqFeedback(guess, sec) {
  const fb = Array(9).fill("r")
  const rest = {}
  for (let i = 0; i < 9; i++) {
    if (guess[i] === sec[i]) fb[i] = "g"
    else rest[sec[i]] = (rest[sec[i]] || 0) + 1
  }
  for (let i = 0; i < 9; i++) {
    if (fb[i] === "g") continue
    if (rest[guess[i]] > 0) {
      fb[i] = "y"
      rest[guess[i]]--
    }
  }
  return fb
}
export const EQ_SECRET_POOL = [
  "1+2+3=6+0",
  "2*3+1=7+0",
  "9-4-1=2+2",
  "8/4+3=5+0",
  "2^3-1=7+0",
  "12-5+4=11",
  "3*3-2=7+0",
  "6/2+4=7+0",
  "5+4-3=6+0",
  "7-2*2=3+0",
  "9/3+2=5+0",
  "4*2-1=7+0",
].map((s) => s.split(""))
// Mỗi mẫu bổ sung dùng một số một chữ số và hai số hai chữ số.
for (let a = 1; a < 10; a++)
  for (let b = 10; b < 90; b += 5) {
    const c = a + b
    if (c >= 100) continue
    EQ_SECRET_POOL.push([...(a + "+" + b + "=" + c + "+0")], [...(c + "-" + a + "=" + b + "*1")])
  }
export const eqGenSecret = () => [...EQ_SECRET_POOL[rand(EQ_SECRET_POOL.length)]]
