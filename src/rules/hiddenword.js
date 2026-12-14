import { hwSetterPid } from "../engines/hiddenword.js"
import { shuffle } from "../shared.js"
/* ================= HIDDEN WORD — ngân hàng từ + bộ chấm ================= */
export const HW_MAX_HINTS = 10,
  HW_HINT_THRESHOLD = 95,
  HW_BATCHES = 3,
  HW_ENVELOPE = 5
export const HW_CATLBL = {
  dongvat: "Động vật",
  doan: "Đồ ăn & đồ uống",
  thiennhien: "Thiên nhiên",
  dodung: "Đồ dùng",
  phuongtien: "Phương tiện",
  nghe: "Nghề nghiệp",
  diadiem: "Địa điểm",
}
export function hwd(word, cat, groups, assoc, variants) {
  return { word, cat, groups: groups.split("|"), assoc, variants }
}
export const HW_BANK = [
  hwd("mèo", "dongvat", "dongvat|thucung|bonchan", [
    ["chó", 62],
    ["thú cưng", 86],
    ["chuột", 72],
    ["mèo con", 95],
    ["sữa", 38],
    ["lông", 52],
  ]),
  hwd("chó", "dongvat", "dongvat|thucung|bonchan", [
    ["mèo", 62],
    ["thú cưng", 86],
    ["chó con", 95],
    ["xương", 58],
    ["chuồng", 44],
  ]),
  hwd("voi", "dongvat", "dongvat|bonchan|lon", [
    ["ngà", 78],
    ["vòi", 82],
    ["tê giác", 58],
    ["voi con", 95],
    ["rừng", 40],
    ["xiếc", 52],
  ]),
  hwd("cá", "dongvat", "dongvat|duoinuoc|haisan", [
    ["tôm", 64],
    ["cua", 60],
    ["nước", 42],
    ["cá vàng", 95],
    ["mực", 58],
    ["biển", 48],
  ]),
  hwd("chim", "dongvat", "dongvat|bay|haichan", [
    ["gà", 58],
    ["vịt", 55],
    ["cánh", 66],
    ["tổ", 60],
    ["chim én", 95],
    ["lông vũ", 62],
  ]),
  hwd("ngựa", "dongvat", "dongvat|bonchan|chay", [
    ["yên ngựa", 70],
    ["ngựa vằn", 88],
    ["đua ngựa", 64],
    ["ngựa con", 95],
    ["bò", 45],
  ]),
  hwd("gà", "dongvat", "dongvat|giacam|haichan", [
    ["vịt", 68],
    ["trứng", 72],
    ["gà trống", 95],
    ["chim", 58],
    ["gà con", 93],
  ]),
  hwd("thỏ", "dongvat", "dongvat|nho|anco", [
    ["cà rốt", 76],
    ["thỏ con", 95],
    ["chuột", 52],
    ["tai", 40],
    ["rùa", 48],
  ]),
  hwd("phở", "doan", "doan|nuoc|tinhbot", [
    ["bún", 74],
    ["nước dùng", 70],
    ["bò", 52],
    ["phở bò", 96],
    ["hành", 48],
    ["bánh phở", 90],
  ]),
  hwd("cơm", "doan", "doan|tinhbot", [
    ["gạo", 84],
    ["cơm trắng", 95],
    ["cháo", 66],
    ["xôi", 62],
    ["bữa ăn", 58],
  ]),
  hwd(
    "bánh mì",
    "doan",
    "doan|tinhbot|nuong",
    [
      ["bánh", 80],
      ["bánh mì kẹp", 95],
      ["bơ", 52],
      ["xúc xích", 50],
      ["bánh ngọt", 55],
    ],
    ["bánh mỳ"],
  ),
  hwd("cà phê", "doan", "doan|uong|dang", [
    ["trà", 58],
    ["sữa", 48],
    ["cà phê sữa", 95],
    ["phin", 66],
    ["ca cao", 55],
  ]),
  hwd("trà", "doan", "doan|uong|la", [
    ["cà phê", 58],
    ["trà sữa", 88],
    ["lá trà", 80],
    ["trà xanh", 95],
    ["nước", 35],
  ]),
  hwd("kem", "doan", "doan|ngot|lanh", [
    ["kem que", 93],
    ["sữa", 55],
    ["kem ốc quế", 95],
    ["tuyết", 42],
    ["bánh kem", 70],
  ]),
  hwd("chuối", "doan", "doan|hoaqua|vang", [
    ["chuối chín", 95],
    ["khỉ", 48],
    ["táo", 52],
    ["xoài", 55],
    ["hoa quả", 72],
  ]),
  hwd("biển", "thiennhien", "thiennhien|nuoc|lon", [
    ["bãi biển", 95],
    ["sóng", 78],
    ["cát", 62],
    ["đại dương", 88],
    ["hồ", 45],
  ]),
  hwd("núi", "thiennhien", "thiennhien|cao|da", [
    ["đồi", 74],
    ["núi lửa", 90],
    ["đỉnh núi", 95],
    ["rừng", 48],
    ["đá", 55],
  ]),
  hwd("sông", "thiennhien", "thiennhien|nuoc|chay", [
    ["suối", 78],
    ["hồ", 58],
    ["dòng sông", 95],
    ["cầu", 44],
    ["thuyền", 50],
    ["nước", 40],
  ]),
  hwd("mưa", "thiennhien", "thiennhien|nuoc|troi", [
    ["ô", 62],
    ["mây", 66],
    ["mưa rào", 95],
    ["nắng", 40],
    ["gió", 55],
    ["bão", 60],
  ]),
  hwd("tuyết", "thiennhien", "thiennhien|trang|lanh", [
    ["băng", 80],
    ["mùa đông", 72],
    ["tuyết rơi", 95],
    ["kem", 42],
    ["lạnh", 66],
  ]),
  hwd("hoa", "thiennhien", "thiennhien|cay|dep", [
    ["hoa hồng", 95],
    ["lá", 55],
    ["vườn", 58],
    ["hoa cúc", 90],
    ["ong", 45],
  ]),
  hwd("trăng", "thiennhien", "thiennhien|troi|dem|sang", [
    ["sao", 64],
    ["mặt trăng", 96],
    ["đêm", 60],
    ["trăng rằm", 93],
    ["mặt trời", 48],
  ]),
  hwd("bàn", "dodung", "dodung|go|phang", [
    ["ghế", 72],
    ["bàn học", 95],
    ["bàn ăn", 93],
    ["gỗ", 50],
    ["tủ", 48],
  ]),
  hwd("ghế", "dodung", "dodung|ngoi", [
    ["bàn", 72],
    ["ghế tựa", 95],
    ["sofa", 78],
    ["ghế gỗ", 90],
  ]),
  hwd("đèn", "dodung", "dodung|sang|dien", [
    ["đèn bàn", 95],
    ["bóng đèn", 93],
    ["nến", 64],
    ["đèn pin", 88],
    ["điện", 55],
  ]),
  hwd("sách", "dodung", "dodung|giay|doc", [
    ["thư viện", 70],
    ["bút", 50],
    ["sách giáo khoa", 96],
    ["truyện", 72],
    ["vở", 66],
    ["tiểu thuyết", 68],
  ]),
  hwd("kính", "dodung", "dodung|mat|trong", [
    ["kính mắt", 95],
    ["gương", 60],
    ["mắt", 64],
    ["kính râm", 88],
    ["ống nhòm", 52],
  ]),
  hwd("điện thoại", "dodung", "dodung|dien|lienlac", [
    ["điện thoại di động", 96],
    ["máy tính", 58],
    ["sạc", 52],
    ["tin nhắn", 64],
    ["điện thoại thông minh", 94],
  ]),
  hwd("đồng hồ", "dodung", "dodung|thoigian", [
    ["đồng hồ đeo tay", 95],
    ["kim", 48],
    ["thời gian", 72],
    ["chuông", 50],
    ["lịch", 52],
  ]),
  hwd("xe đạp", "phuongtien", "phuongtien|haibanh|dap", [
    ["xe máy", 62],
    ["bánh xe", 58],
    ["xe đạp điện", 90],
    ["xích", 45],
    ["xe đạp thể thao", 95],
  ]),
  hwd("xe máy", "phuongtien", "phuongtien|haibanh|dongco", [
    ["xe đạp", 62],
    ["ô tô", 55],
    ["mũ bảo hiểm", 66],
    ["xe máy điện", 92],
    ["xe tay ga", 95],
  ]),
  hwd(
    "ô tô",
    "phuongtien",
    "phuongtien|bonbanh|dongco",
    [
      ["xe máy", 55],
      ["xe hơi", 96],
      ["tài xế", 55],
      ["xe buýt", 68],
      ["bánh xe", 50],
    ],
    ["xe hơi"],
  ),
  hwd("máy bay", "phuongtien", "phuongtien|bay|dongco", [
    ["sân bay", 72],
    ["phi công", 60],
    ["cánh", 48],
    ["máy bay chở khách", 95],
    ["trực thăng", 66],
  ]),
  hwd(
    "tàu hỏa",
    "phuongtien",
    "phuongtien|duongray|dai",
    [
      ["đường ray", 74],
      ["ga", 62],
      ["tàu điện", 80],
      ["tàu hỏa chở khách", 95],
      ["xe lửa", 93],
    ],
    ["xe lửa"],
  ),
  hwd("thuyền", "phuongtien", "phuongtien|nuoc|nho", [
    ["tàu", 72],
    ["buồm", 64],
    ["thuyền buồm", 93],
    ["chèo", 50],
    ["thuyền gỗ", 95],
  ]),
  hwd("sân bay", "diadiem", "diadiem|maybay|lon", [
    ["máy bay", 72],
    ["ga", 55],
    ["sân bay quốc tế", 95],
    ["hành khách", 52],
    ["cảng hàng không", 90],
  ]),
  hwd("bệnh viện", "diadiem", "diadiem|yte|chuabenh", [
    ["bác sĩ", 74],
    ["phòng khám", 82],
    ["bệnh viện đa khoa", 95],
    ["thuốc", 55],
    ["y tá", 66],
  ]),
  hwd("chợ", "diadiem", "diadiem|ban|dong", [
    ["siêu thị", 70],
    ["chợ đêm", 93],
    ["hàng hóa", 55],
    ["chợ truyền thống", 95],
    ["cửa hàng", 60],
  ]),
  hwd("thư viện", "diadiem", "diadiem|sach|doc|yentinh", [
    ["sách", 70],
    ["thư viện trường", 93],
    ["phòng đọc", 78],
    ["thủ thư", 60],
    ["thư viện quốc gia", 95],
  ]),
  hwd("trường học", "diadiem", "diadiem|hoc|nguoi", [
    ["học sinh", 72],
    ["giáo viên", 66],
    ["lớp học", 74],
    ["trường tiểu học", 95],
    ["sân trường", 68],
  ]),
  hwd("bác sĩ", "nghe", "nghe|yte|chuabenh|nguoi", [
    ["bệnh viện", 74],
    ["y tá", 72],
    ["bác sĩ đa khoa", 95],
    ["thuốc", 52],
    ["bệnh nhân", 64],
  ]),
  hwd("giáo viên", "nghe", "nghe|dayhoc|nguoi", [
    ["học sinh", 70],
    ["trường học", 66],
    ["giáo viên chủ nhiệm", 95],
    ["bảng", 48],
    ["cô giáo", 90],
  ]),
  hwd("đầu bếp", "nghe", "nghe|nau|doan|nguoi", [
    ["nấu ăn", 70],
    ["nhà hàng", 62],
    ["đầu bếp trưởng", 95],
    ["dao", 45],
    ["bếp", 66],
  ]),
  hwd(
    "ca sĩ",
    "nghe",
    "nghe|hat|amnhac|nguoi",
    [
      ["nhạc", 62],
      ["ca sĩ nổi tiếng", 93],
      ["sân khấu", 58],
      ["bài hát", 70],
      ["ca sỹ", 95],
    ],
    ["ca sỹ"],
  ),
]
export const HW_BANK_MAP = {}
for (const w of HW_BANK) HW_BANK_MAP[w.word] = w
export const HW_VOCAB = (() => {
  const s = new Set()
  for (const w of HW_BANK) {
    s.add(w.word)
    for (const [a] of w.assoc) s.add(a)
    for (const v of w.variants || []) s.add(v)
  }
  return [...s].sort()
})()
export const HW_VOCAB_SET = new Set(HW_VOCAB)
export const HW_GROUPS = Object.create(null),
  HW_CATS = Object.create(null)
for (const w of HW_BANK) {
  HW_GROUPS[w.word] = w.groups
  HW_CATS[w.word] = w.cat
}
for (const w of HW_BANK)
  for (const [a] of w.assoc)
    if (!HW_GROUPS[a]) {
      HW_GROUPS[a] = w.groups
      HW_CATS[a] = w.cat
    }
export const hwNorm = (s) =>
  String(s || "")
    .normalize("NFC")
    .toLocaleLowerCase("vi")
    .replace(/[\p{Cf}]/gu, "")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
export const HW_MAX_INPUT = 200 // giới hạn ký tự mỗi lần nhập — quy ước kỹ thuật, chỉnh tại đây
export const HW_SCORER_VERSION = "minilm-vi-v2"
export function hwHasNegation(text) {
  const toks = hwNorm(text).split(" ").filter(Boolean)
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i]
    if ((t === "không" || t === "chẳng") && toks[i + 1] === "phải") return true
    if (t === "chẳng" || t === "chả" || t === "đừng" || t === "chưa") return true
    if (
      t === "không" &&
      !["hàng", "trên"].includes(toks[i - 1]) &&
      !["gian", "khí", "trung", "quân"].includes(toks[i + 1])
    )
      return true // loại trừ “hàng không” (aviation) — không phải phủ định
  }
  return false
}
/* Chặn lộ đáp án trong giai đoạn gợi ý: kiểm tra keyword xuất hiện NGUYÊN VẸN theo ranh giới
 * từ sau chuẩn hóa (so khớp dãy token liên tiếp) — tránh chặn nhầm kiểu chuỗi con thô
 * (ví dụ keyword “hoa” không chặn “hoàn thành”). */
export function hwContainsKeyword(secret, text) {
  const st = hwNorm(secret).split(" ").filter(Boolean),
    tt = hwNorm(text).split(" ").filter(Boolean)
  if (!st.length || tt.length < st.length) return false
  for (let i = 0; i + st.length <= tt.length; i++) if (st.every((tok, j) => tt[i + j] === tok)) return true
  return false
}
/* Kiểm tra đầu vào gợi ý (dùng chung cho lớp host-flow và engine): nội dung sau chuẩn hóa
 * phải có chữ, ≤ HW_MAX_INPUT ký tự, không chứa nguyên keyword, không trùng trong đợt.
 * KHÔNG còn yêu cầu nằm trong từ điển — từ/cụm từ tự do đều được chấm. */
export function hwCheckHint(state, pid, rawWord) {
  if (state.hwPhase !== "hint") throw new Error("Chưa tới giai đoạn gợi ý.")
  if (pid !== hwSetterPid(state)) throw new Error("Chỉ người ra đề mới được gửi gợi ý.")
  const word = hwNorm(rawWord || "")
  if (!word) throw new Error("Gợi ý trống — hãy nhập một từ hoặc cụm từ tiếng Việt.")
  if (word.length > HW_MAX_INPUT)
    throw new Error(`Gợi ý quá dài — tối đa ${HW_MAX_INPUT} ký tự mỗi lần nhập.`)
  if (!/[a-zà-ỹ]/i.test(word))
    throw new Error("Nội dung chưa giống một từ/cụm từ tiếng Việt — hãy nhập chữ, không chỉ số hoặc ký hiệu.")
  if (hwLeaks(state.hwSecret, word))
    throw new Error(
      "Gợi ý chứa nguyên đáp án — không được lộ trực tiếp từ bí mật, hãy diễn đạt bằng cách khác.",
    )
  if ((state.hwBatchHints || []).includes(word)) throw new Error("Gợi ý này đã được dùng trong đợt hiện tại.")
  const usedThisBatch = (state.hwHints || []).filter(
    (h) => h.batch === (state.hwBatch || 1) && !h.auto,
  ).length
  if (usedThisBatch >= HW_MAX_HINTS) throw new Error("Đã dùng đủ 10 gợi ý của đợt này.")
  return word
}
/* Khôi phục dấu (phía người chơi): tra từ điển chung của game theo dạng bỏ dấu.
 * Chỉ GỢI Ý để người chơi xác nhận — không dùng từ bí mật, không tự sửa nội dung đã gửi. */
export const hwStrip = (s) =>
  hwNorm(s)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\u0111/g, "d")
export const HW_STRIP_MAP = (() => {
  const m = Object.create(null)
  for (const w of HW_VOCAB) {
    const k = hwStrip(w)
    ;(m[k] = m[k] || new Set()).add(w)
  }
  for (const k of Object.keys(m)) m[k] = [...m[k]]
  return m
})()
export function hwDiacriticCandidates(raw) {
  const n = hwNorm(raw)
  if (!n) return null
  if (hwStrip(n) !== n) return null // đã có dấu → không gợi ý
  const cands = (HW_STRIP_MAP[n] || []).filter((c) => c !== n)
  return cands.length ? cands.slice(0, 4) : null
}
export function hwScore(secret, hint) {
  const def = HW_BANK_MAP[secret]
  if (!def) return 0
  if (hint === secret) return 100
  const cur = def.assoc.find(([w]) => w === hint)
  if (cur) return cur[1]
  const ga = new Set(def.groups),
    gb = new Set(HW_GROUPS[hint] || [])
  let inter = 0
  ga.forEach((t) => {
    if (gb.has(t)) inter++
  })
  const union = ga.size + gb.size - inter
  const j = union ? inter / union : 0
  return Math.min(88, Math.round((HW_CATS[hint] === def.cat ? 34 : 6) + 50 * j))
}
export function hwAutoHint(secret, exclude) {
  const def = HW_BANK_MAP[secret]
  if (!def) return null
  for (const [w] of [...def.assoc].sort((a, b) => b[1] - a[1]))
    if (!hwLeaks(secret, w) && !exclude.includes(w)) return w
  return null
}
export function hwIsCorrect(secret, guess) {
  const g = hwNorm(guess)
  if (g === secret) return true
  const def = HW_BANK_MAP[secret]
  return !!def && (def.variants || []).some((v) => hwNorm(v) === g)
}
export const hwGuesserPoints = (vong) => (vong === 1 ? 1 : 2)
export const hwSetterPoints = (vong, batch) => (vong === 1 ? batch : 2 * batch)
export function hwDealEnvelopes(n) {
  const pool = shuffle(HW_BANK.map((w) => w.word))
  const out = []
  for (let p = 0; p < n; p++) out.push(pool.slice(p * HW_ENVELOPE, (p + 1) * HW_ENVELOPE))
  return out
}
export function hwRankCandidates(hints, pool) {
  return pool
    .map((word) => ({
      word,
      err: hints.reduce((acc, h) => acc + Math.abs(hwScore(word, h.word) - h.pct), 0),
    }))
    .sort((a, b) => a.err - b.err)
}

export function hwLeaks(secret, word) {
  return [secret, ...(HW_BANK_MAP[secret]?.variants || [])].some(
    (k) => hwContainsKeyword(k, word) || hwContainsKeyword(hwStrip(k), hwStrip(word)),
  )
}
