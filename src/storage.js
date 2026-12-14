export function read(key, session = false) {
  try {
    return (session ? sessionStorage : localStorage).getItem("astra." + key)
  } catch {
    return null
  }
}
export function save(key, value, session = false) {
  try {
    ;(session ? sessionStorage : localStorage).setItem("astra." + key, value)
  } catch {
    /* Private mode */
  }
}
