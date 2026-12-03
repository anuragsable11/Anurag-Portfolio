// Draws the theme switch's ink blots off the main thread and hands back
// the PNGs (or nothing, and the page draws them itself).
import { drawBlots } from './ink-blot.js'

self.onmessage = async () => {
  try {
    self.postMessage(await drawBlots((size) => new OffscreenCanvas(size, size)))
  } catch {
    self.postMessage(null)
  }
}
