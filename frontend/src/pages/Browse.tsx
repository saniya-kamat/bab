import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { RoomFilters } from '../components/RoomFilters'
import { RoomDetail, type RoomDetailData } from '../components/RoomDetail'
import { RecommendedRooms } from '../components/RecommendedRooms'
import { WeekAvailability } from '../components/WeekAvailability'
import { useRole } from '../auth/useRole'
import { useBookingHistory } from '../lib/useBookingHistory'
import { isRole, recommendRooms, type Role } from '../lib/recommendRooms'
import {
  EMPTY_FILTERS,
  availabilityError,
  filterRooms,
  type RoomFilters as Filters,
} from '../lib/filterRooms'

// one row from search_rooms
type RoomRow = {
  id: string
  building_id: string
  name: string
  formal_name: string | null
  capacity: number | null // null = capacity unknown (some rooms don't list one)
  accessible: boolean
  equipment: string[] | null
  approval_policy: string
  allowed_roles: string[]
  booking_system: string
  official_booking_url: string | null
  on_kass_live: boolean
}
type Building = { id: string; name: string; lat: number | null; lng: number | null }

export default function Browse() {
  const [buildings, setBuildings] = useState<Building[]>([])
  const [rooms, setRooms] = useState<RoomDetailData[]>([])
  // the full unfiltered list, make sure this doesn't shrink even as we apply filters
  const [catalog, setCatalog] = useState<RoomDetailData[]>([])
  const [error, setError] = useState<string | null>(null)
  // which search the results on screen are for (null = nothing loaded yet)
  const [loadedQuery, setLoadedQuery] = useState<string | null>(null)
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [nearId, setNearId] = useState('')
  const [view, setView] = useState<'list' | 'calendar'>('list')
  const headingRef = useRef<HTMLHeadingElement>(null)
  const { role } = useRole()
  const { personalCounts, cobookingCounts } = useBookingHistory()

  // buildings once (names for display, ids for the building filter, coordinates for distance)
  useEffect(() => {
    supabase
      .from('buildings')
      .select('id, name, lat, lng')
      .then(({ data, error }) => {
        if (error) setError(error.message)
        else setBuildings((data as unknown as Building[]) ?? [])
      })
  }, [])

  const nameById = useMemo(() => new Map(buildings.map(b => [b.id, b.name])), [buildings])
  const idByName = useMemo(() => new Map(buildings.map(b => [b.name, b.id])), [buildings])
  const timeError = availabilityError(filters)
  const query = JSON.stringify([filters.minCapacity, filters.building, filters.accessibleOnly, filters.equipment,
    filters.availableFrom, filters.availableTo])
  const loading = !timeError && loadedQuery !== query

  // server-side filters go through search_rooms: capacity, building, equipment, accessibility, time window
  useEffect(() => {
    if (buildings.length === 0 || timeError) return
    let cancelled = false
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
      setLoadedQuery(query)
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
  }, [buildings, idByName, nameById, timeError, query, filters.minCapacity, filters.building, filters.accessibleOnly,
      filters.equipment, filters.availableFrom, filters.availableTo])

  const shown = useMemo(() => filterRooms(rooms, filters), [rooms, filters])
  const selected = shown.find(r => r.id === selectedId) ?? null

  const openRoomId = selected?.id
  useEffect(() => { if (openRoomId) headingRef.current?.focus() }, [openRoomId])

  // recommendations section - rank the rooms post filtering (only rooms bookable on B@B)
  const located = useMemo(
    () => buildings.filter(b => b.lat != null && b.lng != null),
    [buildings],
  )
  const groupSize = filters.minCapacity ?? 1
  const recommended = useMemo(() => {
    if (!isRole(role)) return []
    const locByName = new Map(located.map(b => [b.name, { lat: Number(b.lat), lng: Number(b.lng) }]))
    const nearBuilding = located.find(b => b.id === nearId)
    const ranked = recommendRooms({
      role: role as Role,
      groupSize,
      wantedEquipment: filters.equipment,
      near: nearBuilding ? { lat: Number(nearBuilding.lat), lng: Number(nearBuilding.lng) } : null,
      nearLabel: nearBuilding?.name,
      candidates: shown
        .filter(r => r.on_kass_live)
        .map(r => ({
          id: r.id,
          name: r.name,
          capacity: r.capacity,
          equipment: r.equipment,
          location: locByName.get(r.building_name) ?? null,
          allowedRoles: r.allowed_roles as Role[],
          available: true, // search_rooms already applied the time window when one is set
        })),
      personalCounts,
      cobookingCounts,
      k: 5,
    })
    const byId = new Map(shown.map(r => [r.id, r]))
    return ranked.map(x => {
      const room = byId.get(x.roomId)!
      return { id: x.roomId, title: `${room.building_name} ${room.name}`, capacity: room.capacity, reasons: x.reasons }
    })
  }, [role, shown, located, nearId, groupSize, filters.equipment, personalCounts, cobookingCounts])

  if (error) return <><h1>Find a room</h1><p role="alert">Error: {error}</p></>
  return (
    <>
      <h1>Find a room</h1>

      <div className="browse-layout">
        <aside className="browse-filters" aria-label="Filters">
          <RoomFilters
            rooms={catalog}
            matchCount={shown.length}
            value={filters}
            onChange={setFilters}
          />
        </aside>

        <div className="browse-results">
          {isRole(role) && (
            <RecommendedRooms
              items={recommended}
              groupSize={groupSize}
              buildingChoices={located.map(b => ({ id: b.id, name: b.name }))}
              nearId={nearId}
              onNearChange={setNearId}
              onSelect={setSelectedId}
            />
          )}

          <section className="panel" aria-labelledby="rooms-heading">
            <div className="panel-head">
              <h2 id="rooms-heading">Rooms</h2>
              <div className="toggle" role="group" aria-label="Results view">
                <button type="button" className="small" aria-pressed={view === 'list'} onClick={() => setView('list')}>List</button>
                <button type="button" className="small" aria-pressed={view === 'calendar'} onClick={() => setView('calendar')}>Week calendar</button>
              </div>
            </div>
            {loading && <p role="status" className="muted">Loading rooms…</p>}
            {view === 'list' ? (
              shown.length === 0 ? (
                <p>No rooms match your filters.</p>
              ) : (
                <div className="room-list" role="region" aria-label="Room results, scrollable" tabIndex={0}>
                  <ul className="rows">
                    {shown.map(r => (
                      <li key={r.id} className="room-row">
                        <div className="room-main">
                          <strong>{r.building_name} {r.name}</strong>
                          {!r.on_kass_live && <span className="tag">Not yet on B@B</span>}
                          <span className="meta">
                            {[
                              r.capacity === null ? 'Capacity unknown' : `Capacity ${r.capacity}`,
                              r.accessible ? 'Accessible' : null,
                              r.equipment.length ? r.equipment.map(e => e.replace(/_/g, ' ')).join(', ') : null,
                            ].filter(Boolean).join(' · ')}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="small secondary"
                          onClick={() => setSelectedId(r.id)}
                          aria-label={`View details for ${r.building_name} ${r.name}`}
                        >
                          View details
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            ) : (
              <WeekAvailability rooms={shown} onSelectRoom={setSelectedId} />
            )}
          </section>
        </div>
      </div>

      {selected && (
        <RoomDetail
          ref={headingRef}
          room={selected}
          onClose={() => setSelectedId(null)}
          defaultStart={filters.availableFrom} // if you searched a time window, the form starts with it
          defaultEnd={filters.availableTo}
        />
      )}
    </>
  )
}