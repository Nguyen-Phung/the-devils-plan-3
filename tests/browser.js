import { serve } from "../scripts/server.js"
import { launch } from "./browser-lib.js"
import { mkdirSync } from "node:fs"
import assert from "node:assert/strict"
import { GAME_ORDER } from "../src/catalog.js"
import { network } from "./multiplayer.js"
const { server, url } = process.env.SITE_URL ? { url: process.env.SITE_URL } : await serve()
const b = await launch(),
  errors = []
const shots = process.env.CAPTURE ? "docs/images" : "results"
mkdirSync(shots, { recursive: true })
async function open(width) {
  const p = await b.newPage({
    viewport: { width, height: 850 },
    hasTouch: width < 500,
    isMobile: width < 500,
    reducedMotion: "reduce",
  })
  p.setDefaultTimeout(8000)
  p.on("pageerror", (e) => {
    errors.push(String(e))
    console.error(e.message)
  })
  p.on("response", (r) => {
    if (r.status() >= 400 && r.url().startsWith(url)) errors.push(r.url())
  })
  await p.goto(url)
  await p.waitForSelector("[data-game=wallgo]")
  await p.evaluate(() => document.fonts.ready)
  return p
}
const fit = async (p, label) =>
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    label + " overflow " + p.viewportSize().width,
  )
async function snap(p, label) {
  await fit(p, label)
  await p.evaluate(() => document.fonts.ready)
  if ([1366, 375].includes(p.viewportSize().width))
    await p.screenshot({
      path: shots + "/after-" + label + "-" + p.viewportSize().width + ".png",
      fullPage: true,
    })
}
try {
  for (const width of [1366, 375, 320, 768]) {
    const p = await open(width)
    await snap(p, "home")
    console.log(
      width,
      await p.evaluate(() => ({
        dom: performance.getEntriesByType("navigation")[0].domContentLoadedEventEnd,
        fcp: performance.getEntriesByType("paint").at(-1)?.startTime,
        heap: performance.memory.usedJSHeapSize,
        bytes: performance.getEntriesByType("resource").reduce((sum, e) => sum + e.decodedBodySize, 0),
      })),
    )
    for (const id of GAME_ORDER) {
      await p.click("[data-guide=" + id + "]")
      await p.click(".m-actions button")
      await p.click(".m-actions button")
      await p.keyboard.press("Escape")
    }
    await p.click("#friends-btn")
    await p.fill("#name-input", "An")
    await p.fill("#join-code", "0")
    await p.click("#join-btn")
    await p.waitForSelector("#connect-error.show")
    await snap(p, "room")
    await p.keyboard.press("Escape")
    await p.click("#solo-btn")
    assert.equal(await p.locator(".choose").count(), 6)
    await p.selectOption("#level", "3")
    await snap(p, "lobby")
    // Force a deterministic model outage here. Inference with the real model runs separately.
    await p.route("**/assets/model-worker.js", (r) => r.abort())
    for (const id of GAME_ORDER) {
      await p.click("[data-game=" + id + "]")
      await p.click("#start-btn")
      await p.waitForSelector("#game-body > *")
      await p.click("#game-help-btn")
      await p.keyboard.press("Escape")
      await snap(p, id)
      if (id === "wallgo") {
        await p.locator(".wg-place").first().press("Enter")
        await p.waitForFunction(() => document.querySelectorAll(".wg-piece").length === 7)
        await p.locator(".wg-place").first().click()
        await p.locator(".wg-piece").first().click()
        await p.locator(".wg-dest").first().click()
        await p.click("[data-wgcancel]")
        await p.locator(".wg-piece").first().click()
        await p.locator(".wg-dest").first().click()
        await p.locator(".wg-wallopt").first().press("Enter")
        await p.waitForFunction(() => document.querySelectorAll(".wg-wrap line").length >= 2)
      } else if (id === "hitstay") {
        await p.locator("[data-hspick]").first().press("Enter")
        await p.waitForSelector("[data-hsbet]")
        await p.click("[data-hsbet=fold]")
        await p.waitForSelector("[data-hsnext]")
      } else if (id === "equation") {
        await p.keyboard.type("1+2+3=6+0")
        await p.click("[data-eqsubmit=secret]")
        await p.waitForSelector("[data-eqsubmit=guess]")
        await p.keyboard.type("1+2+3=6+0")
        await p.click("[data-eqsubmit=guess]")
        await p.waitForSelector(".eq-history .row")
        await fit(p, id + " feedback")
      } else if (id === "colorlink") {
        await p.waitForSelector("[data-clplace]")
        await p.click("[data-clsym=A]")
        await p.locator("[data-clcell]:empty").first().click()
        if (await p.isDisabled("[data-clplace]")) {
          await p.click("[data-clsym=B]")
          await p.locator("[data-clcell]:empty").first().click()
        }
        await p.click("[data-clplace]")
      } else if (id === "cubes") {
        await p.fill("#cb-input", "2")
        await p.click("[data-cbanswer]")
        await p.waitForSelector("#game-body .hud")
      } else if (id === "hiddenword") {
        await p.waitForSelector("[data-hwmodelretry]")
        await p.click("[data-hwmodelretry]")
        await p.waitForSelector("[data-hwmodelretry]")
        await p.locator("[data-hwpick]").first().click()
        await p.waitForSelector("#hw-hint-input,#hw-guess-input")
        if (await p.isVisible("#hw-hint-input")) {
          await p.fill("#hw-hint-input", "khung cảnh thanh bình ở ngoại ô")
          await p.click("[data-hwhint]")
          assert.match(await p.textContent(".hw-hints"), /Không chấm/)
          await p.click("[data-hwendhints]")
        } else {
          await p.fill("#hw-guess-input", "đáp án tự do")
          await p.click("[data-hwguess]")
        }
      }
      await fit(p, id)
      await p.click("#game-back-btn")
      if (await p.isVisible("#modal-overlay")) await p.click(".m-actions .danger")
      await p.waitForSelector("#view-lobby")
    }
    await p.click("#leave-btn")
    await p.waitForSelector("#view-home")
    await p.close()
    console.log("PASS viewport", width)
  }
  await network(b, url, errors, shots)
  assert.deepEqual(errors, [])
  console.log("PASS browser", url)
} finally {
  await b.close()
  server?.close()
}
