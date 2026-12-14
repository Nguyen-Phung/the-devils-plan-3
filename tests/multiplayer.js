import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
// CI replaces only the signaling broker. PeerJS and native RTCDataChannels
// run between independent browser contexts. Set PUBLIC_PEER=1 for the cloud.
export async function network(browser, url, errors, shots) {
  const peers = new Map()
  async function client(name, width) {
    const page = await browser.newPage({ viewport: { width, height: 850 } })
    page.setDefaultTimeout(26000)
    page.on("pageerror", (e) => errors.push(e.message))
    if (!process.env.PUBLIC_PEER) {
      await page.route("https://0.peerjs.com/**", (route) =>
        route.fulfill({ body: randomUUID(), headers: { "access-control-allow-origin": "*" } }),
      )
      await page.routeWebSocket(/wss:\/\/0\.peerjs\.com/, (ws) => {
        const src = new URL(ws.url()).searchParams.get("id")
        peers.set(src, ws)
        ws.onClose(() => peers.delete(src))
        ws.onMessage((raw) => {
          const packet = JSON.parse(raw)
          if (packet.dst && peers.has(packet.dst))
            peers.get(packet.dst).send(JSON.stringify({ ...packet, src }))
        })
        ws.send(JSON.stringify({ type: "OPEN" }))
      })
    }
    if (process.env.TEST_TURN)
      await page.addInitScript((config) => {
        const Native = window.RTCPeerConnection
        window.RTCPeerConnection = class extends Native {
          constructor(options) {
            super({ ...options, iceServers: [config], iceTransportPolicy: "relay" })
          }
        }
      }, JSON.parse(process.env.TEST_TURN))
    await page.goto(url)
    await page.click("#friends-btn")
    await page.fill("#name-input", name)
    return page
  }
  const host = await client("An", 1280)
  await host.click("#create-btn")
  await host.waitForSelector("#lobby-code")
  const code = await host.textContent("#lobby-code")
  const guest = await client("<b>Bình</b>", 375)
  const join = async () => {
    await guest.fill("#join-code", code)
    await guest.click("#join-btn")
    if (await host.isVisible("#view-lobby"))
      await host.waitForSelector("#lobby-players .player-row:nth-child(2) .dot:not(.off)")
  }
  await join()
  await guest.waitForSelector("#lobby-code")
  assert.equal(await host.locator("#lobby-players .nm b").count(), 0)
  await host.click("[data-game=cubes]")
  await guest.waitForSelector("[data-game=cubes][aria-pressed=true]")
  await host.click("#start-btn")
  const pages = [host, guest]
  const answer = async (p, round) => {
    await p.waitForFunction((n) => document.querySelector("#game-hud").textContent.includes(n + "/5"), round)
    await p.fill("#cb-input", "0")
    await p.click("[data-cbanswer]")
  }
  await Promise.all(pages.map((p) => answer(p, 1)))
  await guest.waitForFunction(() => document.querySelector("#game-hud").textContent.includes("2/5"))
  await guest.reload()
  await guest.click("#friends-btn")
  await guest.fill("#name-input", "Bình")
  await join()
  await guest.waitForSelector("#cb-input")
  await guest.screenshot({ path: shots + "/after-online-375.png", fullPage: true })
  for (let n = 2; n <= 5; n++) await Promise.all(pages.map((p) => answer(p, n)))
  await Promise.all(pages.map((p) => p.waitForSelector(".result")))
  assert.equal(await host.textContent(".result"), await guest.textContent(".result"))
  assert.equal(await guest.textContent("#my-pieces"), "3")
  await host.click("[data-act=rematch]")
  await guest.waitForSelector("#cb-input")
  await host.click("#game-back-btn")
  await host.click(".m-actions .danger")
  await guest.waitForSelector("#view-lobby")
  await host.close()
  await guest.waitForFunction(
    () =>
      document.querySelector("#toast").textContent.includes("Mất kết nối") ||
      document.querySelector("#home-err").classList.contains("show"),
  )
  await guest.close()
  console.log("PASS PeerJS, two contexts, simultaneous answers, rejoin, results, rematch, host departure")
}
