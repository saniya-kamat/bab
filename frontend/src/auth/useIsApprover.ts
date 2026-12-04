import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from './useAuth'

/** true if you're listed as an approver for at least one room (room_approvers RLS lets you read your own rows) */
export function useIsApprover() {
  const { user } = useAuth()
  const [isApprover, setIsApprover] = useState(false)

  useEffect(() => {
    if (!user) return
    let cancelled = false
    supabase
      .from('room_approvers')
      .select('room_id', { count: 'exact', head: true }) // just the count, no rows
      .eq('user_id', user.id)
      .then(({ count }) => { if (!cancelled) setIsApprover((count ?? 0) > 0) })
    return () => { cancelled = true }
  }, [user])

  return isApprover
}
