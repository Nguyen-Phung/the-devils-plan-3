import { read, save } from "../storage.js"
/* Âm thanh WebAudio */
let audioCtx = null,
  soundOn = read("sound") !== "off"
function beep(freq, dur, type, vol, when) {
  if (!soundOn) return
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)()
    if (audioCtx.state === "suspended") audioCtx.resume()
    const t0 = audioCtx.currentTime + (when || 0)
    const o = audioCtx.createOscillator(),
      g = audioCtx.createGain()
    o.type = type || "sine"
    o.frequency.value = freq
    g.gain.setValueAtTime(vol || 0.06, t0)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (dur || 0.12))
    o.connect(g)
    g.connect(audioCtx.destination)
    o.start(t0)
    o.stop(t0 + (dur || 0.12))
  } catch (e) {
    /* bỏ qua */
  }
}
export const sfx = {
  click: () => beep(660, 0.07, "triangle", 0.05),
  good: () => {
    beep(660, 0.1, "sine", 0.06)
    beep(880, 0.14, "sine", 0.06, 0.09)
  },
  bad: () => beep(180, 0.18, "sawtooth", 0.05),
  win: () => {
    ;[523, 659, 784, 1047].forEach((f, i) => beep(f, 0.16, "triangle", 0.07, i * 0.11))
  },
  lose: () => {
    ;[392, 330, 262].forEach((f, i) => beep(f, 0.16, "triangle", 0.06, i * 0.12))
  },
}
export function audioButton(btn) {
  function refresh() {
    btn.setAttribute("aria-pressed", String(soundOn))
    btn.classList.toggle("off", !soundOn)
    btn.title = soundOn ? "Tắt âm thanh" : "Bật âm thanh"
  }
  refresh()
  btn.onclick = () => {
    soundOn = !soundOn
    save("sound", soundOn ? "on" : "off")
    refresh()
    sfx.click()
  }
}
