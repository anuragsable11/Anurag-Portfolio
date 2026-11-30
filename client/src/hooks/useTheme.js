import { useCallback, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'

/**
 * Light/dark theme, persisted to localStorage.
 *
 * The initial value is resolved by the inline script in index.html before
 * first paint, so this hook only has to read what that script decided.
 */
export function useTheme() {
  const [theme, setTheme] = useState(() =>
    typeof document === 'undefined'
      ? 'light'
      : document.documentElement.dataset.theme || 'light'
  )

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('theme', theme)
    } catch {
      // Private mode or blocked storage — the theme still applies for this visit.
    }
  }, [theme])

  // The whole page crossfades into the other theme (a view transition)
  // instead of each colour snapping on its own; without view transitions,
  // or for a visitor who prefers less motion, it simply switches.
  const toggle = useCallback(() => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
    const apply = () => {
      document.documentElement.dataset.theme = next
      flushSync(() => setTheme(next))
    }
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!document.startViewTransition || calm) apply()
    else document.startViewTransition(apply)
  }, [])

  return { theme, toggle }
}
