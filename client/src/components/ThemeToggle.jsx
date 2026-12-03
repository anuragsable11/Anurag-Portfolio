import { useEffect } from 'react'
import { useHydrated } from '../hooks/useHydrated.js'
import { useTheme } from '../hooks/useTheme.js'
import { prepareThemeSwitch } from '../lib/theme-switch.js'

// The sun's eight rays, clockwise from the top (Feather's sun).
const RAYS = [
  [12, 3, 12, 1],
  [18.36, 5.64, 19.78, 4.22],
  [21, 12, 23, 12],
  [18.36, 18.36, 19.78, 19.78],
  [12, 21, 12, 23],
  [5.64, 18.36, 4.22, 19.78],
  [3, 12, 1, 12],
  [5.64, 5.64, 4.22, 4.22],
]

/**
 * A crescent moon in the light theme, the sun in the dark, drawn as one
 * icon so that each turns into the other (see .theme-icon in index.css):
 * the moon is a disc with a shadow over one side. The theme on <html>
 * picks the shape, so the prerendered page already shows the right one.
 */
function ThemeIcon() {
  return (
    <svg
      className="theme-icon"
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <mask id="theme-moon-shadow" maskUnits="userSpaceOnUse" x="-12" y="-12" width="48" height="48">
          <rect x="-12" y="-12" width="48" height="48" fill="#fff" stroke="none" />
          <circle className="theme-shadow" cx="16.84" cy="7.16" r="7" fill="#000" stroke="none" />
        </mask>
        <clipPath id="theme-moon-disc">
          <circle cx="12" cy="12" r="10" />
        </clipPath>
      </defs>
      <g className="theme-disc">
        <circle cx="12" cy="12" r="9" mask="url(#theme-moon-shadow)" />
        {/* The shadow's edge: the crescent's inner curve. */}
        <g clipPath="url(#theme-moon-disc)">
          <circle className="theme-shadow" cx="16.84" cy="7.16" r="7" />
        </g>
      </g>
      <g className="theme-rays">
        {RAYS.map(([x1, y1, x2, y2], i) => (
          <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} style={{ '--i': i }} />
        ))}
      </g>
    </svg>
  )
}

export default function ThemeToggle() {
  const { theme, toggle } = useTheme()
  const isDark = theme === 'dark'
  // The prerendered button cannot know the theme: it takes its label once
  // hydrated (the icon follows the theme on <html> from the first paint).
  const hydrated = useHydrated()

  // The ink for the first switch is drawn once the page has settled.
  useEffect(() => prepareThemeSwitch(), [])

  return (
    <button
      className="theme-toggle"
      onClick={(e) => toggle(e.currentTarget)}
      aria-label={
        hydrated ? (isDark ? 'Switch to light theme' : 'Switch to dark theme') : 'Toggle theme'
      }
      title={hydrated ? (isDark ? 'Light mode' : 'Dark mode') : undefined}
    >
      <ThemeIcon />
    </button>
  )
}
