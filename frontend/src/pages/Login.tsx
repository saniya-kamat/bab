import { useEffect, useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../auth/useAuth'
import {
  BROWN_ONLY_MESSAGE,
  errorFromUrl,
  friendlyAuthError,
  isBrownEmail,
} from '../lib/authErrors'

/**
 * sign in page, only allowing Brown google authorization or email link login
 * redirect authenticated users to pages only accessible post login
 */
export default function Login() {
  const { session, loading } = useAuth()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(() => errorFromUrl())
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  // make sure the error is removed from the address bar when no longer relevant
  useEffect(() => {
    if (errorFromUrl()) window.history.replaceState(null, '', window.location.pathname)
  }, [])

  const from =
    (location.state as { from?: { pathname: string } } | null)?.from?.pathname ?? '/'

  if (!loading && session) return <Navigate to={from} replace />

  /**
   * initiate google sign ins for @brown.edu emails only
   */
  async function signInWithGoogle() {
    setError(null)
    setBusy(true)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/login`,
        // giving a hint to google's account picker to only show Brown accounts
        queryParams: { hd: 'brown.edu', prompt: 'select_account' },
      },
    })
    if (error) {
      setError(friendlyAuthError(error.message))
      setBusy(false)
    }
  }

  /**
   * validate that the entered email is a brown email and send a one time use
   * sign in link
   */
  async function sendLink(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setStatus('')
    if (!isBrownEmail(email)) {
      setError(BROWN_ONLY_MESSAGE)
      return
    }
    setBusy(true)
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: `${window.location.origin}/login` },
    })
    setBusy(false)
    if (error) setError(friendlyAuthError(error.message))
    else setStatus('Check your Brown email for a sign-in link.')
  }

  return (
    <>
      <h1>Sign in</h1>
      <p>B@B is for Brown University affiliates. Please sign in with your brown email.</p>

      <div role="alert">
        {error && (
          <p className="error">
            <strong>Error:</strong> {error}
          </p>
        )}
      </div>

      <p>
        <button type="button" onClick={signInWithGoogle} disabled={busy}>
          Sign in with Google
        </button>
      </p>

      <h2>Or use an email link</h2>
      <form onSubmit={sendLink}>
        <label htmlFor="email">Brown email address</label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-describedby="email-hint"
          required
        />
        <p id="email-hint" className="hint">Must end in @brown.edu</p>
        <button type="submit" disabled={busy}>Send sign-in link</button>
      </form>
      <p role="status">{status}</p>
    </>
  )
}