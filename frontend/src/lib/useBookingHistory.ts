import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { useAuth } from '../auth/useAuth'

// one shared empty object, so "no counts" doesn't look like a change on every render
const NO_COUNTS: Record<string, number> = {}

/**
 * Signals about the signed-in user for the recommender:
 * - personalCounts: how often they booked each room
 * - cobookingCounts: for rooms that people who booked the user's most recent room also booked,
 *   how many distinct people did (from the cobooking_pairs function, which hides pairs under 3 people)
 */
export function useBookingHistory() {
  const { user } = useAuth()
  const [personalCounts, setPersonalCounts] = useState<Record<string, number>>({})
  const [lastRoomId, setLastRoomId] = useState<string | null>(null)
  // remember which room the counts are for, so counts from an old room are never used
  const [cobooking, setCobooking] = useState<{ roomId: string; counts: Record<string, number> } | null>(null)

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

  useEffect(() => {
    if (!lastRoomId) return
    let cancelled = false
    supabase.rpc('cobooking_pairs', { p_room: lastRoomId } as never).then(({ data }) => {
      if (cancelled) return
      const rows = (data as unknown as { other_room_id: string; user_count: number }[]) ?? []
      const counts: Record<string, number> = {}
      for (const r of rows) counts[r.other_room_id] = r.user_count
      setCobooking({ roomId: lastRoomId, counts })
    })
    return () => { cancelled = true }
  }, [lastRoomId])

  const cobookingCounts = cobooking && cobooking.roomId === lastRoomId ? cobooking.counts : NO_COUNTS
  return { personalCounts, cobookingCounts, lastRoomId }
}
