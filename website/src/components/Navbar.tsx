import copy from '@shared/design/copy.json'
import { useEffect, useState } from 'react'
import { NAV_ITEMS, type RouteId } from '../routes'

interface NavbarProps {
  activeRoute: RouteId
  /** Floats over the page, and steps aside while the visitor scrolls down. */
  floating: boolean
  onNavigate: (route: RouteId) => void
  onOpenDownload: () => void
}

export function Navbar({
  activeRoute,
  floating,
  onNavigate,
  onOpenDownload,
}: NavbarProps) {
  const [away, setAway] = useState(false)
  const [atTop, setAtTop] = useState(true)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    if (!floating) return
    let from = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      setAtTop(y < 24)
      if (Math.abs(y - from) < 12) return
      setAway(y > from && y > 160)
      setMenuOpen(false)
      from = y
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [floating])

  const state = floating
    ? `topbar-wrap--floating ${away ? 'is-away' : ''} ${atTop && !menuOpen ? 'is-at-top' : ''} ${menuOpen ? 'is-open' : ''}`
    : ''

  return (
    <header className={`topbar-wrap ${state}`}>
      <div className="container">
        <div className="topbar-shell">
          <a
            href="#/"
            className="brand"
            aria-label={copy.names.product}
            onClick={(e) => {
              e.preventDefault()
              onNavigate('home')
            }}
          >
            <img
              src="/icon.svg"
              className="brand-mark"
              width={28}
              height={28}
              alt={copy.names.product}
            />
            <img
              src="/owlmic-wordmark.svg"
              className="brand-wordmark"
              height={20}
              alt={copy.names.wordmark}
            />
          </a>

          <nav
            id="site-nav"
            className="nav-links"
            aria-label="Primary navigation"
          >
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`nav-link ${activeRoute === item.id ? 'is-active' : ''}`}
                onClick={() => onNavigate(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="nav-actions">
            {floating && (
              <button
                type="button"
                className="nav-menu"
                aria-expanded={menuOpen}
                aria-controls="site-nav"
                onClick={() => setMenuOpen(!menuOpen)}
              >
                {menuOpen ? 'Close' : 'Menu'}
              </button>
            )}
            <button
              type="button"
              className="cta-button"
              onClick={onOpenDownload}
            >
              Download
            </button>
          </div>
        </div>
      </div>
    </header>
  )
}
