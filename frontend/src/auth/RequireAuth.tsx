import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'

/**
 * render routes only when a user is logged in, otherwise redirects them back to login page
 * @returns 
 */
export default function RequireAuth() {
  const { session, loading } = useAuth()
  const location = useLocation()

  if (loading) return <p role="status">Loading…</p>
  // keep the attempted route so we can redirect after login
  if (!session) return <Navigate to="/login" replace state={{ from: location }} />
  return <Outlet />
}