import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import RequireAuth from './auth/RequireAuth'
import { useAuth } from './auth/useAuth'
import { supabase } from './lib/supabaseClient'
import Browse from './pages/Browse'
import { MapPage } from './pages/MapPage'
import MyBookings from './pages/MyBookings'
import Admin from './pages/Admin'
import Approvals from './pages/Approvals'
import Login from './pages/Login'
import NotFound from './pages/NotFound.tsx'

function MapPageWrapper() {
  const { user, loading } = useAuth()

  if (loading) {
    return <p>Loading...</p>
  }

  if (!user) {
    return null
  }

  return <MapPage client={supabase} userId={user.id} />
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/login" element={<Login />} />
        <Route element={<RequireAuth />}>
          <Route path="/" element={<Browse />} />
          <Route path="/map" element={<MapPageWrapper />} />
          <Route path="/my-bookings" element={<MyBookings />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/approvals" element={<Approvals />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}