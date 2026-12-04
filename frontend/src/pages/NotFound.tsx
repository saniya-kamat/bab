import { Link } from 'react-router-dom'

/**
 * fallback page when we can't find a requested page
 */
export default function NotFound() {
  return (
    <>
      <h1>Page not found</h1>
      <p><Link to="/">Back to Browse</Link></p>
    </>
  )
}