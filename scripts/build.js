import { build } from "esbuild"
import { mkdir, writeFile, copyFile, cp, readFile } from "node:fs/promises"
import { emblem } from "./emblem.js"
const options = {
  bundle: true,
  minify: true,
  target: "es2022",
  format: "esm",
  outdir: "assets",
  logLevel: "info",
}
await build({
  ...options,
  entryPoints: {
    game: "src/main.js",
    bot: "src/ai/worker.js",
    "model-worker": "src/ai/model-worker.js",
    peer: "peerjs",
  },
  external: ["./peer.js"],
})
const fonts = { "be-vietnam-pro": "@fontsource", "playfair-display": "@fontsource-variable" }
let css = ""
for (const [name, ns] of Object.entries(fonts)) {
  const root = "node_modules/" + ns + "/" + name
  await copyFile(root + "/LICENSE", "assets/" + name + "-LICENSE.txt")
  const label = name === "be-vietnam-pro" ? "Be Vietnam Pro" : "Playfair Display"
  for (const weight of name === "be-vietnam-pro" ? ["400", "700"] : ["wght"])
    for (const lang of ["vietnamese", "latin"]) {
      const file = [name, lang, weight, "normal.woff2"].join("-")
      await copyFile(root + "/files/" + file, "assets/" + file)
      css += `@font-face{font-family:"${label}";font-style:normal;font-weight:${weight === "wght" ? "400 900" : weight};font-display:swap;src:url("./${file}") format("woff2");unicode-range:${lang === "vietnamese" ? "U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB" : "U+0000-00FF,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+FEFF,U+FFFD"}}`
    }
}
await build({ ...options, entryPoints: ["src/style.css"], banner: { css } })
await copyFile("node_modules/peerjs/LICENSE", "assets/peer-LICENSE.txt")
await writeFile("assets/emblem.svg", emblem)
await mkdir("dist", { recursive: true })
await cp("assets", "dist/assets", { recursive: true })
await copyFile("index.html", "dist/index.html")
for (const [, asset] of (await readFile("dist/index.html", "utf8")).matchAll(
  /(?:src|href)="\.\/(assets\/[^"]+)"/g,
))
  await readFile("dist/" + asset)
