import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from './useAuth'

/**
 * Fetch and track current user's role from the profiles table
 * @returns the user's role string and loading state
 */
export function useRole() {
  const { user } = useAuth()
  const [role, setRole] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    // prevent stale state updates
    let cancelled = false
    supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()
      .then(({ data }) => {
        if (cancelled) return
        setRole(data?.role ?? null)
        setLoading(false)
      })
    return () => { cancelled = true }
  }, [user])

  return { role, loading }
}