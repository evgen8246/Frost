// Keep one request in flight and coalesce progress changes into one follow-up.
export function createFileRefresh<T>(load: () => Promise<T>, publish: (result: T | null) => void) {
  let running = false
  let pending = false
  let disposed = false

  async function refresh() {
    if (disposed) return
    if (running) {
      pending = true
      return
    }
    running = true
    try {
      do {
        pending = false
        const result = await load().catch(() => null)
        if (!disposed) publish(result)
      } while (!disposed && pending)
    } finally {
      running = false
    }
  }

  return { refresh, dispose: () => { disposed = true } }
}
