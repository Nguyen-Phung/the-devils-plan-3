import { createServer } from "node:http"
import { readFile } from "node:fs/promises"
import { extname } from "node:path"
import { pathToFileURL } from "node:url"
export async function serve(port = 0, root = "dist") {
  const server = createServer(async (req, res) => {
    let path =
      req.url
        .split("?")[0]
        .replace(/^\/the-devils-plan-3\//, "/")
        .slice(1) || "index.html"
    if (!/^(index\.html|(?:src|assets)\/[a-z0-9._/-]+)$/i.test(path) || path.includes("..")) {
      res.writeHead(404).end()
      return
    }
    try {
      const body = await readFile(root + "/" + path)
      res.setHeader(
        "Content-Type",
        {
          ".css": "text/css",
          ".js": "text/javascript",
          ".woff2": "font/woff2",
          ".svg": "image/svg+xml",
          ".html": "text/html",
        }[extname(path)] || "text/plain",
      )
      res.end(body)
    } catch {
      res.writeHead(404).end()
    }
  })
  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve))
  return { server, url: "http://127.0.0.1:" + server.address().port + "/the-devils-plan-3/" }
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) console.log((await serve(4173)).url)
