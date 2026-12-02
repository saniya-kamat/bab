import { Link } from 'react-router-dom'
import { useRole } from '../auth/useRole'
import { LoadingMessage } from '../components/States'

export default function Admin() {
  const { role, loading } = useRole()

  return (
    <>
      <h1>Admin</h1>
      {loading ? (
        <LoadingMessage>Checking access…</LoadingMessage>
      ) : role !== 'admin' ? (
        <>
          <p>This page is only for administrators.</p>
          <p><Link to="/">Back to Browse</Link></p>
        </>
      ) : (
        <p>Coming soon.</p>
      )}
    </>
  )
}