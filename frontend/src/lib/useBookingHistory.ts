import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { useAuth } from '../auth/useAuth'

/** The signed-in user's own bookings: how often they booked each room, and the room they booked most recently. */
export function useBookingHistory() {
  const { user } = useAuth()
  const [personalCounts, setPersonalCounts] = useState<Record<string, number>>({})
  const [lastRoomId, setLastRoomId] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    let cancelled = false
    supabase
      .from('bookings')
      .select('room_id, starts_at')
      .eq('requester_id', user.id)
      .in('status', ['approved', 'pending'])
      .order('starts_at', { ascending: false })
      .then(({ data }) => {
        if (cancelled) return
        const rows = (data as unknown as { room_id: string; starts_at: string }[]) ?? []
        const counts: Record<string, number> = {}
        for (const r of rows) counts[r.room_id] = (counts[r.room_id] ?? 0) + 1
        setPersonalCounts(counts)
        setLastRoomId(rows[0]?.room_id ?? null)
      })
    return () => { cancelled = true }
  }, [user])

  return { personalCounts, lastRoomId }
}
