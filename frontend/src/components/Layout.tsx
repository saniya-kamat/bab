import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { useRole } from '../auth/useRole'

const TITLES: Record<string, string> = {
  '/': 'Find a room',
  '/map': 'Campus map',
  '/my-bookings': 'My bookings',
  '/admin': 'Admin',
  '/login': 'Sign in',
}

export default function Layout() {
    const { session, loading, signOut } = useAuth()
    const { role } = useRole()
    const { pathname } = useLocation()
    const previousPath = useRef<string | null>(null)
  
    useEffect(() => {
      document.title = `${TITLES[pathname] ?? 'Page not found'} | B@B`
  
      if (previousPath.current === pathname) return
      const isFirstLoad = previousPath.current === null
      previousPath.current = pathname
      if (isFirstLoad) return
  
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
        </>
      )
    }