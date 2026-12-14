// Original isometric puzzle. The three affine transforms share their edges.
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("")
const faces = [
  "matrix(.866 -.5 .866 .5 127 164)",
  "matrix(.866 .5 0 1 127 164)",
  "matrix(.866 -.5 0 1 280.282 252.5)",
]
const colors = [
  ["#fff1c6", "#b4813a", "#ffe7a6"],
  ["#c89a51", "#57401e", "#ba8e4c"],
  ["#99703b", "#302316", "#77512c"],
]
function face(t, index) {
  return `<g transform="${t}"><rect width="177" height="177" fill="#0c0a08" stroke="#e9b66a"/>${repeat(
    9,
    (i) => {
      const dark = [1, 3, 5, 7].includes(i)
      const x = (i % 3) * 59,
        y = Math.floor(i / 3) * 59
      return `<g transform="translate(${x + 1.7} ${y + 1.7})">
 <rect width="55.6" height="55.6" rx="3" fill="url(#${dark ? "onyx" : "g" + index})" stroke="${dark ? "#967041" : "#fff1b7"}" stroke-width="1.25"/>
 <rect x="4" y="4" width="47.6" height="47.6" rx="2" fill="none" stroke="${dark ? "#b79150" : "#291f0e"}" opacity=".8"/>
 <path d="M5 51V5H51" fill="none" stroke="#fff0b8" opacity=".54"/>
 ${i === 4 ? `<path d="M28 6L50 28 28 50 6 28Z M28 15L41 28 28 41 15 28Z" fill-rule="evenodd" fill="#100f0c"/><circle cx="28" cy="28" r="4" fill="#100f0c"/>` : dark ? `<path d="M27 9V46 M9 27H46 M28 15L41 28 28 41 15 28Z" stroke="#d2ad6d" fill="#11100d"/><circle cx="28" cy="28" r="3" fill="#d2ad6d"/>` : `<path d="M9 9H19 M9 9V19 M47 47H37 M47 47V37" stroke="#413119" fill="none"/>`}</g>`
    },
  )}</g>`
}
export const emblem = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 500">
<defs>
${colors.map(([a, b, c], i) => `<linearGradient id="g${i}" x2="1" y2="1"><stop stop-color="${a}"/><stop offset=".68" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`).join("")}
<linearGradient id="onyx" x2=".2" y2="1"><stop stop-color="#494438"/><stop offset=".5" stop-color="#1d1c18"/><stop offset="1" stop-color="#090909"/></linearGradient>
<radialGradient id="light"><stop stop-color="#ffedc7"/><stop offset=".2" stop-color="#ffb958" stop-opacity=".6"/><stop offset="1" stop-color="#db8b3a" stop-opacity="0"/></radialGradient>
<filter id="texture"><feTurbulence baseFrequency=".74" numOctaves="3" stitchTiles="stitch"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<g id="spark"><circle r="27" fill="url(#light)"/><path d="M-30 0L-2 -1 0 -22 2 -1 30 0 2 1 0 22 -2 1Z" fill="#fff5db"/></g>
</defs>
<circle cx="280" cy="250" r="250" opacity=".3" fill="url(#light)"/>
<g fill="none" stroke="#c79958" opacity=".57" stroke-width=".75">
${[191, 212, 217, 241].map((r) => `<circle cx="280" cy="250" r="${r}"/>`).join("")}
${repeat(12, (i) => `<path d="M280 14 L398 46 484 132" transform="rotate(${30 * i} 280 250)"/><path d="M280 14L484 368H76Z" transform="rotate(${30 * i} 280 250)" opacity=".28"/>`)}
${repeat(120, (i) => `<path d="M280 39v${i % 5 ? 4 : 13}" transform="rotate(${3 * i} 280 250)"/>`)}
</g>
${faces.map(face).join("")}
<path d="M127 164L280.282 75.5 433.56 164V341L280 429.5 127 341Z" filter="url(#texture)" opacity=".115" style="mix-blend-mode:overlay"/>
<use href="#spark" x="127" y="164"/><use href="#spark" x="280" y="253"/><use href="#spark" x="433" y="341"/>
${repeat(74, (i) => `<circle fill="#eec581" opacity="${((i % 8) + 1) / 10}" cx="${280 + Math.sin(24 * i) * (194 + (i % 15) * 6)}" cy="${250 + Math.cos(24 * i) * (192 + (i % 8) * 7)}" r="${0.4 + (i % 3) * 0.5}"/>`)}
</svg>`
