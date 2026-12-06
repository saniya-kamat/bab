import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { useRole } from '../auth/useRole'
import { useIsApprover } from '../auth/useIsApprover'

const TITLES: Record<string, string> = {
  '/': 'Find a room',
  '/map': 'Campus map',
  '/my-bookings': 'My bookings',
  '/admin': 'Admin',
  '/approvals': 'Approvals',
  '/login': 'Sign in',
  '/privacy': 'Privacy',
}

/**
 * layout component providing skip navigation, headers, route navigation, and main content area
 */
export default function Layout() {
    const { session, loading, signOut } = useAuth()
    const { role } = useRole()
    const isApprover = useIsApprover()
    const { pathname } = useLocation()
    const previousPath = useRef<string | null>(null)
  
    useEffect(() => {
      document.title = `${TITLES[pathname] ?? 'Page not found'} | B@B`
  
      if (previousPath.current === pathname) return
      const isFirstLoad = previousPath.current === null
      previousPath.current = pathname
      // making sure keyboard or screen reader works naturally with first load
      // don't jump focus when the page opens
      if (isFirstLoad) return
  
      // move on to new page headings when we switch pages for screenreader/keyboard accessibility
      const heading = document.querySelector<HTMLElement>('#main-content h1')
      if (heading) {
        heading.tabIndex = -1
        heading.focus()
      }
    }, [pathname])

    return (
        <>
          <a className="skip-link" href="#main-content">
            Skip to main content
          </a>
          <header className="site-header">
            <Link to="/" className="brand">
              B@B
            </Link>
            <nav aria-label="Main">
              {!loading && session && (
                <>
                  <NavLink to="/" end>Browse</NavLink>
                  <NavLink to="/map">Map</NavLink>
                  <NavLink to="/my-bookings">My bookings</NavLink>
                  {/* only people who approve something (or admins) get the Approvals tab */}
                  {(isApprover || role === 'admin') && <NavLink to="/approvals">Approvals</NavLink>}
                  {role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
                  <button type="button" onClick={signOut}>Sign out</button>
                </>
              )}
              {!loading && !session && <NavLink to="/login">Sign in</NavLink>}
            </nav>
          </header>
          <main id="main-content" tabIndex={-1}>
            <Outlet />
          </main>
          {/* small footer so the privacy page is linked from every page (Google checks for this) */}
          <footer className="site-footer muted">
            <Link to="/privacy">Privacy</Link>
          </footer>
        </>
      )
    }