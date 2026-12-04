import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { RoomFilters } from '../components/RoomFilters'
import { RoomDetail, type RoomDetailData } from '../components/RoomDetail'
import {
  EMPTY_FILTERS,
  availabilityError,
  filterRooms,
  type RoomFilters as Filters,
} from '../lib/filterRooms'

// one row from search_rooms (it returns whole rooms rows)
type RoomRow = {
  id: string
  building_id: string
  name: string
  formal_name: string | null
  capacity: number
  accessible: boolean
  equipment: string[] | null
  approval_policy: string
  allowed_roles: string[]
  booking_system: string
  official_booking_url: string | null
  on_kass_live: boolean // legacy column name for "bookable on B@B"
}
type Building = { id: string; name: string }

export default function Browse() {
  const [buildings, setBuildings] = useState<Building[]>([])
  const [rooms, setRooms] = useState<RoomDetailData[]>([])
  // the full unfiltered list: feeds the option lists and the total, so they don't shrink as filters apply
  const [catalog, setCatalog] = useState<RoomDetailData[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)

  // buildings once (names for display, ids for the building filter)
  useEffect(() => {
    supabase
      .from('buildings')
      .select('id, name')
      .then(({ data, error }) => {
        if (error) setError(error.message)
        else setBuildings((data as Building[]) ?? [])
      })
  }, [])

  const nameById = useMemo(() => new Map(buildings.map(b => [b.id, b.name])), [buildings])
  const idByName = useMemo(() => new Map(buildings.map(b => [b.name, b.id])), [buildings])
  const timeError = availabilityError(filters)

  // server-side filters go through search_rooms: capacity, building, equipment, accessibility, time window
  useEffect(() => {
    if (buildings.length === 0 || timeError) return
    let cancelled = false
    setLoading(true)
    const args: Record<string, unknown> = { p_equipment: filters.equipment }
    if (filters.minCapacity !== null) args.p_min_capacity = filters.minCapacity
    if (filters.building) args.p_building_id = idByName.get(filters.building)
    if (filters.accessibleOnly) args.p_accessible = true
    if (filters.availableFrom && filters.availableTo) {
      args.p_start = new Date(filters.availableFrom).toISOString()
      args.p_end = new Date(filters.availableTo).toISOString()
    }
    supabase.rpc('search_rooms', args as never).then(({ data, error }) => {
      if (cancelled) return
      setLoading(false)
      if (error) { setError(error.message); return }
      const rows = (data as unknown as RoomRow[]) ?? []
      setError(null)
      const mapped: RoomDetailData[] = rows.map(r => ({
          id: r.id,
          name: r.name,
          formal_name: r.formal_name,
          capacity: r.capacity,
          accessible: r.accessible,
          equipment: r.equipment ?? [],
          building_name: nameById.get(r.building_id) ?? 'Unknown building',
          on_kass_live: r.on_kass_live,
          approval_policy: r.approval_policy,
          booking_system: r.booking_system,
          official_booking_url: r.official_booking_url,
          allowed_roles: r.allowed_roles,
        }))
      setRooms(mapped)
      const unfiltered = filters.minCapacity === null && !filters.building && !filters.accessibleOnly &&
        filters.equipment.length === 0 && !filters.availableFrom
      if (unfiltered) setCatalog(mapped)
    })
    return () => { cancelled = true }
  }, [buildings, idByName, nameById, timeError, filters.minCapacity, filters.building, filters.accessibleOnly,
      filters.equipment, filters.availableFrom, filters.availableTo])

  // text search and the B@B-only toggle run in the browser on top of the server results
  const shown = useMemo(() => filterRooms(rooms, filters), [rooms, filters])
  const selected = shown.find(r => r.id === selectedId) ?? null

  useEffect(() => { if (selected) headingRef.current?.focus() }, [selected?.id])

  if (error) return <main><h1>Find a room</h1><p role="alert">Error: {error}</p></main>
  return (
    <main>
      <h1>Find a room</h1>
      <RoomFilters
        rooms={catalog}
        matchCount={shown.length}
        value={filters}
        onChange={setFilters}
      />
      {loading && <p>Loading rooms…</p>}
      <ul>
        {shown.map(r => (
          <li key={r.id}>
            {r.building_name} {r.name}: capacity {r.capacity}
            {r.accessible ? ', accessible' : ''}
            {r.equipment.length ? `, ${r.equipment.map(e => e.replace(/_/g, ' ')).join(', ')}` : ''}
            {r.on_kass_live ? '' : ' (Not yet on B@B)'}{' '}
            <button type="button" onClick={() => setSelectedId(r.id)} aria-label={`View details for ${r.building_name} ${r.name}`}>
              View details
            </button>
          </li>
        ))}
      </ul>
      {selected && <RoomDetail ref={headingRef} room={selected} onClose={() => setSelectedId(null)} />}
    </main>
  )
}
