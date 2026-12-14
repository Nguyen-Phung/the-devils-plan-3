export const $ = (s, r) => (r || document).querySelector(s)
export const $$ = (s, r) => Array.from((r || document).querySelectorAll(s))
export const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch],
  )
let toastTimer = null
export function toast(msg, ms) {
  const t = $("#toast")
  t.textContent = msg
  t.classList.add("show")
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => t.classList.remove("show"), ms || 3400)
}
export function showErr(id, msg) {
  const e = $(id)
  if (!e) return
  e.textContent = msg || ""
  e.classList.toggle("show", !!msg)
}
export function openModal(kicker, title, sub, bodyHtml, actions) {
  $("#modal-kicker").textContent = kicker || "Thông báo"
  $("#modal-title").textContent = title || ""
  $("#modal-sub").textContent = sub || ""
  $("#modal-body").innerHTML = bodyHtml || ""
  const box = $("#modal-actions")
  box.innerHTML = ""
  ;(actions || [{ label: "Đóng", cls: "btn" }]).forEach((a) => {
    const b = document.createElement("button")
    b.className = a.cls || "btn"
    b.textContent = a.label
    b.onclick = () => {
      closeModal()
      if (a.fn) a.fn()
    }
    box.appendChild(b)
  })
  $("#modal-overlay").showModal()
}
export function closeModal() {
  $("#modal-overlay").close()
}
