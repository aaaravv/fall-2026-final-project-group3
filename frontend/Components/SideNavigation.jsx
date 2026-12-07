import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import './SideNavigation.css'

// show primary navigation pages only
const navigationItems = [
  { label: 'Home', to: '/home' },
  { label: 'Clubs', to: '/clubs' },
  { label: 'Profile', to: '/profile' },
]

function SideNavigation() {
  const { pathname } = useLocation()
  const [openPath, setOpenPath] = useState(null)
  const isOpen = openPath === pathname

  useEffect(() => {
    if (!isOpen) return undefined

    function handleKeyDown(event) {
      if (event.key === 'Escape') setOpenPath(null)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen])

  if (pathname === '/') return null

  return (
    <>
      {isOpen && (
        <button
          className="side-navigation-backdrop"
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setOpenPath(null)}
        />
      )}
      <aside
        className={`side-navigation-drawer${isOpen ? ' is-open' : ''}`}
        id="side-navigation"
        aria-label="Main navigation"
        aria-hidden={!isOpen}
        inert={!isOpen}
      >
        <div className="side-navigation-content">
          <p className="side-navigation-title">Navigate</p>
          <nav className="side-navigation-links">
            {navigationItems.map(({ label, to }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setOpenPath(null)}
                className={({ isActive }) =>
                  `side-navigation-link${isActive ? ' is-active' : ''}`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
      </aside>
      {/* keep the edge-to-toggle control clickable when the menu is closed */}
      <button
        className={`side-navigation-toggle${isOpen ? ' is-open' : ''}`}
        type="button"
        aria-label={isOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={isOpen}
        aria-controls="side-navigation"
        onClick={() => setOpenPath(isOpen ? null : pathname)}
      >
        <svg
          aria-hidden="true"
          className="side-navigation-toggle-icon"
          viewBox="0 0 24 24"
          focusable="false"
        >
          <path
            className="side-navigation-toggle-arrow"
            d="M8.5 5.7a1 1 0 0 1 1.6-.8l7.8 6.2a1.2 1.2 0 0 1 0 1.8l-7.8 6.2a1 1 0 0 1-1.6-.8z"
          />
        </svg>
      </button>
    </>
  )
}

export default SideNavigation