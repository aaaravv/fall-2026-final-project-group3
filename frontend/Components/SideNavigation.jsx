import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import './SideNavigation.css'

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
      </aside>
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
          viewBox="0 0 40 56"
          focusable="false"
        >
          <path
            className="side-navigation-toggle-shape"
            d="M0 0h10c2 0 4 1 5.5 2.5l21 22.7c1.6 1.7 1.6 3.9 0 5.6l-21 22.7C14 55 12 56 10 56H0z"
          />
          <path className="side-navigation-toggle-arrow" d="M14 15 28 28 14 41z" />
        </svg>
      </button>
    </>
  )
}

export default SideNavigation
