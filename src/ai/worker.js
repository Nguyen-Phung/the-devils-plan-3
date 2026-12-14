import { decide } from "./decision.js"
self.onmessage = ({ data: { state, level, id } }) => postMessage({ id, actions: decide(state, "bot", level) })
