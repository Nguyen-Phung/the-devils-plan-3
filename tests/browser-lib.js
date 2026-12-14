import { chromium } from "playwright"
import { existsSync } from "node:fs"
export const launch = () =>
  chromium.launch({
    executablePath:
      process.env.CHROMIUM_PATH ||
      (!process.env.CI && existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
  })
