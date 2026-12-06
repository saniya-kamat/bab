import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { fetchWindow, type BusyBlock } from './weekCalendar'

/** 
 * Busy blocks (no names, just times) for some rooms in one week where 
 * roomKey = ids joined by commas 
 **/
export function useBusyBlocks(roomKey: string, y: number, m: number, d: number) {
  const key = `${roomKey}|${y}-${m}-${d}`
  const [result, setResult] = useState<{ key: string; blocks: BusyBlock[]; error: string | null } | null>(null)

  useEffect(() => {
    if (!roomKey) return
    let cancelled = false
    const { from, to } = fetchWindow({ y, m, d })
    supabase
      .from('room_busy_blocks')
      .select('room_id, starts_at, ends_at, status')
      .in('room_id', roomKey.split(','))
      .lt('starts_at', to)
      .gt('ends_at', from)
      .then(({ data, error }) => {
        if (cancelled) return
        setResult({ key, blocks: error ? [] : ((data as unknown as BusyBlock[]) ?? []), error: error?.message ?? null })
      })
    return () => { cancelled = true }
  }, [key, roomKey, y, m, d])

  const current = result?.key === key ? result : null
  return { blocks: current?.blocks ?? [], error: current?.error ?? null, loading: roomKey !== '' && !current }
}