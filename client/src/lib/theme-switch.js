/**
 * Switching the theme: the other theme spreads out from the toggle like
 * sumi ink dropped on washi — a soft, uneven edge that runs ahead here and
 * there along the paper's fibres, never quite the same twice.
 *
 * It is a view transition. The browser keeps a picture of the page as it
 * was and shows the page in its new theme through a mask that grows from
 * the button. The mask is two ink blots (ink-blot.js), drawn fresh in a
 * worker for every switch (nothing to download) and grown at different
 * paces, so the edge keeps changing shape as it spreads instead of zooming
 * like a picture. Each pair is drawn ahead of time, so a click starts the
 * ink at once.
 *
 * Without view transitions (or CSS masks) the theme simply switches; a
 * visitor who prefers less motion gets a short crossfade instead.
 */

const DURATION = 1000 // ms
const KEYS = 48 // keyframes sampled from the curves below

let ink = null // the next pair of blots, ready to use
let drawing = null // the pair being drawn
let running = null // the transition on screen

/* ---- The ink ---- */

/** Draws a pair of blots on the page itself (where workers cannot). */
function drawHere() {
  return import('./ink-blot.js').then((m) =>
    m.drawBlots((size) => Object.assign(document.createElement('canvas'), { width: size, height: size }))
  )
}

/** Has a worker draw a pair of blots, so the page never waits on it. */
function drawInWorker() {
  return new Promise((resolve, reject) => {
    let worker
    try {
      worker = new Worker(new URL('./ink-blot.worker.js', import.meta.url), { type: 'module' })
    } catch {
      drawHere().then(resolve, reject)
      return
    }
    const done = (blots) => {
      worker.terminate()
      if (blots) resolve(blots)
      else drawHere().then(resolve, reject)
    }
    worker.onmessage = (e) => done(e.data)
    worker.onerror = () => done(null)
    worker.postMessage(null)
  })
}

/** A blot as an image the mask can use, decoded and ready. */
async function asImage({ blob, solid, mean }) {
  const url = URL.createObjectURL(blob)
  const img = new Image()
  img.src = url
  await img.decode()
  // The image stays referenced while the blot waits, so the browser keeps
  // it decoded for the mask.
  return { url, img, solid, mean }
}

/** Draws the next pair of blots (once at a time). */
function prepare() {
  if (ink) return Promise.resolve(ink)
  if (!drawing) {
    drawing = drawInWorker()
      .then((blots) => Promise.all(blots.map(asImage)))
      .then(([a, b]) => {
        ink = { a, b }
        return ink
      })
      .finally(() => {
        drawing = null
      })
  }
  return drawing
}

function whenIdle(fn) {
  if (window.requestIdleCallback) window.requestIdleCallback(fn, { timeout: 3000 })
  else setTimeout(fn, 300)
}

/**
 * Draws the first pair of blots once the page has loaded and the browser
 * is idle, so the first switch starts at once.
 */
export function prepareThemeSwitch() {
  if (typeof window === 'undefined' || !canSpread()) return
  const go = () => whenIdle(() => prepare().catch(() => {}))
  if (document.readyState === 'complete') go()
  else window.addEventListener('load', go, { once: true })
}

/* ---- Switching ---- */

function canSpread() {
  return (
    typeof document.startViewTransition === 'function' &&
    typeof CSS !== 'undefined' &&
    CSS.supports('mask-size', '1px 1px') &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

// A cubic-bezier easing, as CSS draws it.
function bezier(x1, y1, x2, y2) {
  const at = (a, b, s) => 3 * (1 - s) * (1 - s) * s * a + 3 * (1 - s) * s * s * b + s * s * s
  return (t) => {
    let lo = 0
    let hi = 1
    for (let i = 0; i < 24; i++) {
      const s = (lo + hi) / 2
      if (at(x1, x2, s) < t) lo = s
      else hi = s
    }
    return at(y1, y2, (lo + hi) / 2)
  }
}

// The drop lands softly, spreads fast, and slows as it soaks in. The wild
// blot keeps pace, its lobes running ahead of the round one while the
// edge crosses the screen, then sinking back inside it.
const soak = bezier(0.3, 0.1, 0.25, 1)
const lead = (t) => 0.9 + 0.16 * Math.sin(Math.PI * Math.min(1, t / 0.75))

/**
 * The mask at time t (0 to 1): both blots centred on (x, y), the round one
 * grown until its solid middle covers the farthest corner. It starts as a
 * speck, never nothing, so the browser paints the new page (and the blots)
 * even while the ink waits.
 */
function inkMask({ a, b }, x, y, far) {
  const sizeA = (2 * far) / a.solid // canvas widths that cover the corner
  const maskImage = `url("${a.url}"), url("${b.url}")`
  return (t, nudge = 0) => {
    const sa = Math.max(2, sizeA * soak(t)) + nudge
    const sb = sa * (a.mean / b.mean) * lead(t)
    return {
      maskImage,
      maskSize: `${sa}px ${sa}px, ${sb}px ${sb}px`,
      maskPosition: `${x - sa / 2}px ${y - sa / 2}px, ${x - sb / 2}px ${y - sb / 2}px`,
    }
  }
}

/**
 * Resolves once the browser has caught up with its painting: a few frames
 * have gone by and the last two came at an even pace (a third of a second
 * at most).
 */
function caughtUp() {
  return new Promise((resolve) => {
    const start = performance.now()
    let last = 0
    let shortest = Infinity
    let even = 0
    let count = 0
    const step = (now) => {
      if (last) {
        const gap = now - last
        shortest = Math.min(shortest, gap)
        even = gap < Math.max(24, shortest * 1.6) ? even + 1 : 0
      }
      last = now
      count += 1
      if ((count >= 3 && even >= 2) || now - start > 320) resolve()
      else requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  })
}

function settle(transition, after) {
  const root = document.documentElement
  running = transition
  transition.finished
    .catch(() => {})
    .finally(() => {
      if (running === transition) {
        running = null
        delete root.dataset.themeSwitch
      }
      after?.()
    })
}

function crossfade(apply) {
  document.documentElement.dataset.themeSwitch = 'fade'
  settle(document.startViewTransition(apply))
}

function spread(pair, apply, from) {
  const root = document.documentElement
  ink = null // each pair spreads once; the next is drawn afterwards

  // From the middle of the button (or of the screen) to the farthest corner
  // of everything the transition paints.
  const w = Math.max(window.innerWidth, root.clientWidth)
  const h = Math.max(window.innerHeight, root.clientHeight)
  const box = from?.getBoundingClientRect?.()
  const x = box ? box.left + box.width / 2 : w / 2
  const y = box ? box.top + box.height / 2 : h / 2
  const far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y))

  // (Only the transition's own layers read this, so setting it restyles
  // nothing on the page.)
  root.dataset.themeSwitch = 'ink'
  const transition = document.startViewTransition(apply)
  transition.ready
    .then(() => {
      const mask = inkMask(pair, x, y, far)
      const options = { duration: DURATION, fill: 'both', pseudoElement: '::view-transition-new(root)' }
      const spreading = root.animate(
        Array.from({ length: KEYS + 1 }, (_, i) => mask(i / KEYS)),
        { ...options, easing: 'linear' }
      )
      // The ink holds at a speck while the whole new page shows instead,
      // far too faint to see: the browser paints it now (heavy on a slow
      // GPU) behind the old page, and the ink sets off once it has caught
      // up, without a stutter. (The faint mask creeps a little each frame,
      // so every frame waits for that painting.)
      spreading.pause()
      const faint = [
        { ...mask(1), opacity: 0.002 },
        { ...mask(1, 20), opacity: 0.002 },
      ]
      const warm = root.animate(faint, options)
      return caughtUp().then(() => {
        warm.cancel()
        spreading.play()
      })
    })
    .catch(() => {})
  settle(transition, () => {
    URL.revokeObjectURL(pair.a.url)
    URL.revokeObjectURL(pair.b.url)
    whenIdle(() => prepare().catch(() => {}))
  })
}

let waiting = false

/**
 * Runs `apply` (which switches the theme) inside the ink transition,
 * spreading from the element `from` (the toggle).
 */
export function switchTheme(apply, from) {
  if (typeof document.startViewTransition !== 'function') {
    apply()
    return
  }
  if (!canSpread()) {
    crossfade(apply)
    return
  }
  if (ink) {
    spread(ink, apply, from)
    return
  }
  // A click before the blots were drawn (or straight after a switch): draw
  // them now, a moment's work for the worker, then spread. A second click
  // meanwhile is ignored.
  if (waiting) return
  waiting = true
  prepare()
    .then(
      (pair) => spread(pair, apply, from),
      () => crossfade(apply)
    )
    .finally(() => {
      waiting = false
    })
}
