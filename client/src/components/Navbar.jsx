import { FiCode, FiFileText, FiFolder, FiMail, FiUser } from 'react-icons/fi'
import ThemeToggle from './ThemeToggle.jsx'
import logo from '../assets/logo-avatar.webp'
import { navLinks, profile } from '../data/content.js'
import { useActiveSection } from '../hooks/useActiveSection.js'

const ids = navLinks.map((l) => l.id)

// Each section by an icon anyone can read at a glance.
const ICONS = {
  about: FiUser,
  skills: FiCode,
  projects: FiFolder,
  contact: FiMail,
}
const sections = navLinks.filter((l) => ICONS[l.id]).map((l) => ({ ...l, Icon: ICONS[l.id] }))

/**
 * The page's index, in place of a top bar: a slim strip of paper down the
 * left edge on wide screens, and a small bar along the bottom on narrow
 * ones (within a thumb's reach). My avatar on top goes back to the start;
 * then each section by its icon, the current one in the red, its name
 * shown on hover (on the bar, beside the current one); then the theme and
 * my resume.
 */
export default function Navbar() {
  const active = useActiveSection(ids)
  const here = (id) => (active === id ? 'location' : undefined)

  return (
    <nav className="rail" aria-label="Sections">
      <a
        href="#home"
        className={`rail-home${active === 'home' ? ' active' : ''}`}
        aria-label="Back to top"
        aria-current={here('home')}
      >
        <img src={logo} alt="" width="36" height="36" decoding="async" />
      </a>

      <ul className="rail-links">
        {sections.map(({ id, label, Icon }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              className={`rail-link${active === id ? ' active' : ''}`}
              aria-current={here(id)}
            >
              <Icon className="rail-icon" size={17} aria-hidden="true" />
              <span className="rail-label">{label}</span>
            </a>
          </li>
        ))}
      </ul>

      <div className="rail-tools">
        <ThemeToggle />
        <a
          className="rail-resume"
          href={profile.resume}
          target="_blank"
          rel="noreferrer"
          aria-label="Resume (PDF)"
          title="Resume"
        >
          <FiFileText size={16} />
        </a>
      </div>
    </nav>
  )
}
