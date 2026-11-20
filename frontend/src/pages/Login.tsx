import { useState } from 'react'
import { supabase } from '../lib/supabaseClient'

export default function Login() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')

  async function signIn(e: React.FormEvent) {
    e.preventDefault()
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin },
    })
    setMessage(error ? error.message : 'Check your email for the sign-in link.')
  }

  return (
    <main>
      <h1>Sign in</h1>
      <form onSubmit={signIn}>
        <label htmlFor="email">Brown email</label>
        <input id="email" type="email" value={email}
               onChange={e => setEmail(e.target.value)} required />
        <button type="submit">Send sign-in link</button>
      </form>
      <p role="status">{message}</p>
    </main>
  )
}