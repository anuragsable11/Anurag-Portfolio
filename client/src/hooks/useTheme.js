import { useCallback, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { switchTheme } from '../lib/theme-switch.js'

// The browser's own bars (a phone's address bar) take the page's colour
// too. Keep in step with --page in index.css and the script in index.html.
const BAR = { light: '#f6f3ec', dark: '#151412' }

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
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      meta.setAttribute('content', BAR[theme])
    }
    try {
      localStorage.setItem('theme', theme)
    } catch {
      // Private mode or blocked storage — the theme still applies for this visit.
    }
  }, [theme])

  // The other theme spreads out from the toggle (`from`) like ink on paper
  // (see lib/theme-switch.js), instead of each colour snapping on its own.
  const toggle = useCallback((from) => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
    switchTheme(() => {
      document.documentElement.dataset.theme = next
      flushSync(() => setTheme(next))
    }, from)
  }, [])

  return { theme, toggle }
}
