import Lenis from 'lenis'

/**
 * Smooth (inertial) scrolling for the page, by Lenis: a wheel or trackpad
 * glides to rest instead of stepping. Touch keeps the device's own native
 * scrolling (Lenis' default), and a visitor who prefers reduced motion gets
 * plain scrolling (Lenis honours the setting itself). In-page links (#about
 * …, the index strip's) glide too.
 *
 * The page still scrolls natively underneath, so scroll events, sticky
 * positioning and IntersectionObservers (the opening card, the samurai's
 * dock, the active nav link) work as before.
 */
let lenis = null
let holds = 0

// A jump (a link in the index, back to the top) takes the same time however
// far it goes, easing out like the page settling: never a crawl over a
// long distance, never a snap over a short one.
const JUMP = { duration: 1.15, easing: (t) => 1 - (1 - t) ** 4 }

/** Starts smooth scrolling, once. Returns a function that stops it. */
export function startSmoothScroll() {
  if (lenis || typeof window === 'undefined') return () => {}
  lenis = new Lenis({
    autoRaf: true,
    // A touch softer than Lenis' default (0.1): the wheel glides to rest.
    lerp: 0.09,
    anchors: JUMP,
    stopInertiaOnNavigate: true,
  })
  if (holds) lenis.stop()
  return () => {
    lenis?.destroy()
    lenis = null
  }
}

/**
 * Holds the page still while an overlay (a dialog, the mobile menu) is
 * open; call the returned function to let it go. Holds stack, so two
 * overlays release the page only when both have closed.
 */
export function holdScroll() {
  holds += 1
  lenis?.stop()
  let released = false
  return () => {
    if (released) return
    released = true
    holds = Math.max(0, holds - 1)
    if (!holds) lenis?.start()
  }
}

/** Back to the top: gliding when smooth scrolling runs, natively otherwise. */
export function scrollToTop() {
  if (lenis) lenis.scrollTo(0, JUMP)
  else window.scrollTo({ top: 0, behavior: 'smooth' })
}
