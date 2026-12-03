/**
 * The ink blots the theme switch spreads (see theme-switch.js): a stain
 * of sumi on washi, roughly round, its soft edge pulled in and out by the
 * paper's fibres. White pixels whose alpha is the ink, drawn with plain
 * arithmetic and a 2D canvas, so they can be made in a worker
 * (ink-blot.worker.js) as well as on the page.
 */

const TAU = Math.PI * 2
export const SIZE = 512 // the blot's canvas, scaled up until it covers the screen
const STEPS = 720 // angles around its outline
const FEATHER = 0.018 // half the soft edge's width, in canvas half-widths
const FIBRE = 0.024 // how far the paper's fibres pull the edge in or out

// The main blot is nearly round; the second, wilder one runs ahead of it
// in places as they spread.
const SHAPES = [
  { lobes: 0.1, ripples: 0.02, runs: 4, reach: 0.025 },
  { lobes: 0.24, ripples: 0.03, runs: 8, reach: 0.05 },
]

// A soft 2D noise for the fibres: random values on a grid, smoothly blended.
function lattice(cells) {
  const n = cells + 1
  const v = new Float32Array(n * n)
  for (let i = 0; i < v.length; i++) v[i] = Math.random() * 2 - 1
  return (u, w) => {
    const x = u * cells
    const y = w * cells
    const xi = x | 0
    const yi = y | 0
    let fx = x - xi
    let fy = y - yi
    fx = fx * fx * (3 - 2 * fx)
    fy = fy * fy * (3 - 2 * fy)
    const i = yi * n + xi
    const a = v[i]
    const b = v[i + 1]
    const c = v[i + n]
    const d = v[i + n + 1]
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy
  }
}

/**
 * One blot's RGBA pixels, with the radius inside which it is solid and
 * its mean radius (in canvas half-widths).
 */
function drawBlot({ lobes, ripples, runs, reach }) {
  // The outline: a radius at every angle, made of a few broad lobes, finer
  // ripples, and the odd run of ink along a fibre.
  const waves = []
  for (let k = 2; k <= 6; k++) waves.push([k, (lobes * (0.4 + Math.random())) / k, Math.random() * TAU])
  for (let k = 7; k <= 36; k += 1 + Math.floor(Math.random() * 3)) {
    waves.push([k, (ripples * (0.4 + Math.random())) / Math.sqrt(k), Math.random() * TAU])
  }
  const bumps = Array.from({ length: runs }, () => [
    Math.random() * TAU,
    0.02 + Math.random() * 0.05,
    reach * (0.4 + Math.random()),
  ])

  const edge = new Float32Array(STEPS + 1)
  let lo = Infinity
  let hi = 0
  for (let i = 0; i < STEPS; i++) {
    const a = (i / STEPS) * TAU
    let r = 1
    for (const [k, amp, phase] of waves) r += amp * Math.sin(k * a + phase)
    for (const [at, width, height] of bumps) {
      let d = Math.abs(a - at)
      if (d > Math.PI) d = TAU - d
      r += height * Math.exp((-d * d) / (2 * width * width))
    }
    edge[i] = r
    lo = Math.min(lo, r)
    hi = Math.max(hi, r)
  }
  edge[STEPS] = edge[0]

  // Fit it in the canvas with room for the soft edge.
  const fit = (1 - FEATHER - FIBRE - 0.01) / hi
  let sum = 0
  for (let i = 0; i <= STEPS; i++) {
    edge[i] *= fit
    if (i < STEPS) sum += edge[i]
  }
  const solid = lo * fit - FEATHER - FIBRE // everything inside is fully inked
  const reachOut = hi * fit + FEATHER + FIBRE // nothing outside is

  const fine = lattice(71)
  const coarse = lattice(28)
  const pixels = new Uint8ClampedArray(SIZE * SIZE * 4)
  const px = new Uint32Array(pixels.buffer) // a pixel each, alpha in the top byte
  const half = SIZE / 2
  const inner = solid * half // radii in pixels
  const outer = reachOut * half

  // Only the ring between the two radii needs working out pixel by pixel.
  const ring = (row, y, from, to) => {
    const dy = (y + 0.5 - half) / half
    for (let x = from; x < to; x++) {
      const dx = (x + 0.5 - half) / half
      const d = Math.sqrt(dx * dx + dy * dy)
      let angle = Math.atan2(dy, dx)
      if (angle < 0) angle += TAU
      const f = (angle / TAU) * STEPS
      const i = f | 0
      const e = edge[i] + (edge[i + 1] - edge[i]) * (f - i)
      const n = 0.65 * coarse(x / SIZE, y / SIZE) + 0.35 * fine(x / SIZE, y / SIZE)
      const s = (d + n * FIBRE - (e - FEATHER)) / (2 * FEATHER)
      const alpha = s <= 0 ? 1 : s >= 1 ? 0 : 1 - s * s * (3 - 2 * s)
      px[row + x] = (((alpha * 255 + 0.5) | 0) << 24) | 0xffffff
    }
  }
  for (let y = 0; y < SIZE; y++) {
    const py = Math.abs(y + 0.5 - half)
    if (py >= outer) continue
    const row = y * SIZE
    const reachX = Math.sqrt(outer * outer - py * py)
    const left = Math.max(0, Math.floor(half - reachX - 0.5))
    const right = Math.min(SIZE, Math.ceil(half + reachX + 0.5))
    if (py < inner) {
      const solidX = Math.sqrt(inner * inner - py * py)
      const a = Math.ceil(half - solidX - 0.5)
      const b = Math.floor(half + solidX - 0.5) + 1
      px.fill(0xffffffff, row + a, row + b)
      ring(row, y, left, a)
      ring(row, y, b, right)
    } else {
      ring(row, y, left, right)
    }
  }
  return { pixels, solid, mean: sum / STEPS }
}

/**
 * A fresh pair of blots as PNGs, drawn on the 2D canvases `makeCanvas`
 * gives: [{ blob, solid, mean }, …], the round one first.
 */
export async function drawBlots(makeCanvas) {
  const blots = []
  for (const shape of SHAPES) {
    const { pixels, solid, mean } = drawBlot(shape)
    const canvas = makeCanvas(SIZE)
    canvas.getContext('2d').putImageData(new ImageData(pixels, SIZE, SIZE), 0, 0)
    const blob = canvas.convertToBlob
      ? await canvas.convertToBlob({ type: 'image/png' })
      : await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error('ink blot not drawn')
    blots.push({ blob, solid, mean })
  }
  return blots
}
