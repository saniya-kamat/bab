import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

type Room = {
  id: string
  name: string
  capacity: number
  equipment: string[]
  buildings: { name: string } | null
}

export default function Browse() {
  const [rooms, setRooms] = useState<Room[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('rooms')
      .select('id, name, capacity, equipment, buildings(name)')
      .then(({ data, error }) => {
        if (error) setError(error.message)
        else setRooms((data as unknown as Room[]) ?? [])
      })
  }, [])

  if (error) return <p>Error: {error}</p>
  return (
    <main>
      <h1>Find a room</h1>
      <ul>
        {rooms.map(r => (
          <li key={r.id}>
            {r.buildings?.name} {r.name}: capacity {r.capacity}
          </li>
        ))}
      </ul>
    </main>
  )
}