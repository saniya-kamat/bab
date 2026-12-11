// Room recommendations for the Browse page.
// Same scoring as backend/src/recommender/recommend.ts (a test checks that they agree),
// plus a short plain-language reason for every pick so the UI can say why.
import { distanceMeters, proximityBetween, type LatLng } from '../features/map/lib/geo'

export type { LatLng }

export type Role = 'student' | 'org_leader' | 'faculty_staff' | 'admin'
export const ROLES: Role[] = ['student', 'org_leader', 'faculty_staff', 'admin']
export function isRole(x: unknown): x is Role {
  return typeof x === 'string' && (ROLES as string[]).includes(x)
}

// keep in sync with backend/src/recommender/config.ts (the test fails if they drift)
export const WEIGHTS = {
  capacity: 0.2,
  equipment: 0.2,
  proximity: 0.25,
  cobooking: 0.25,
  personal: 0.1,
} as const

export type RoomCandidate = {
  id: string
  name: string
  capacity: number | null // null = unknown
  equipment: string[]
  location: LatLng | null
  allowedRoles: Role[]
  available: boolean
}

export type RecommendInput = {
  role: Role
  groupSize: number
  wantedEquipment?: string[]
  near?: LatLng | null
  nearLabel?: string // building name shown in the reasons
  candidates: RoomCandidate[]
  cobookingCounts?: Record<string, number>
  personalCounts?: Record<string, number>
  k?: number
}

export type ScoreParts = {
  capacity: number
  equipment: number
  proximity: number
  cobooking: number
  personal: number
}

export type RankedRoom = {
  roomId: string
  name: string
  score: number
  parts: ScoreParts
  reasons: string[]
}

function capacityScore(groupSize: number, capacity: number | null): number {
  if (capacity === null) return 0.5 // unknown = "might fit" (same as backend UNKNOWN_CAPACITY_SCORE)
  if (capacity < groupSize) return 0
  return groupSize / capacity
}

function equipmentScore(wanted: string[], has: string[]): number {
  if (wanted.length === 0) return 1
  const a = new Set(wanted.map((s) => s.toLowerCase()))
  const b = new Set(has.map((s) => s.toLowerCase()))
  let overlap = 0
  for (const x of a) if (b.has(x)) overlap++
  const union = new Set([...a, ...b]).size
  return overlap / union
}

function normalizeCounts(ids: string[], counts: Record<string, number> = {}): Map<string, number> {
  const max = Math.max(0, ...ids.map((id) => counts[id] ?? 0))
  return new Map(ids.map((id) => [id, max > 0 ? (counts[id] ?? 0) / max : 0]))
}

function explain(parts: ScoreParts, room: RoomCandidate, input: RecommendInput): string[] {
  const reasons: string[] = []
  if (input.near && room.location) {
    const d = distanceMeters(input.near, room.location)
    const where = input.nearLabel ?? 'your location'
    reasons.push(d < 1 ? `Same building as ${where}` : `About ${Math.max(10, Math.round(d / 10) * 10)} m from ${where}`)
  }
  if (parts.capacity >= 0.6) reasons.push(`Good fit for ${input.groupSize} ${input.groupSize === 1 ? 'person' : 'people'}`)
  if ((input.wantedEquipment?.length ?? 0) > 0 && parts.equipment > 0) reasons.push('Has the equipment you picked')
  if (parts.cobooking > 0) reasons.push('Often booked by people who booked your last room')
  if (parts.personal > 0) reasons.push("You've booked it before")
  if (reasons.length === 0) reasons.push('Matches your filters')
  return reasons
}

export function recommendRooms(input: RecommendInput): RankedRoom[] {
  const k = input.k ?? 3
  const wanted = input.wantedEquipment ?? []

  const eligible = input.candidates.filter(
    // unknown capacity gets the benefit of the doubt, like the backend's isEligible
    (r) => r.available && r.allowedRoles.includes(input.role) && (r.capacity === null || r.capacity >= input.groupSize),
  )
  if (eligible.length === 0 || k <= 0) return []

  const ids = eligible.map((r) => r.id)
  const cob = normalizeCounts(ids, input.cobookingCounts)
  const pers = normalizeCounts(ids, input.personalCounts)

  const scored = eligible.map((r) => {
    const parts: ScoreParts = {
      capacity: capacityScore(input.groupSize, r.capacity),
      equipment: equipmentScore(wanted, r.equipment),
      proximity: input.near && r.location ? proximityBetween(input.near, r.location) : 0,
      cobooking: cob.get(r.id) ?? 0,
      personal: pers.get(r.id) ?? 0,
    }
    const score =
      WEIGHTS.capacity * parts.capacity +
      WEIGHTS.equipment * parts.equipment +
      WEIGHTS.proximity * parts.proximity +
      WEIGHTS.cobooking * parts.cobooking +
      WEIGHTS.personal * parts.personal
    return { room: r, parts, score }
  })

  scored.sort(
    (a, b) => b.score - a.score || a.room.name.localeCompare(b.room.name) || a.room.id.localeCompare(b.room.id),
  )
  return scored.slice(0, k).map(({ room, parts, score }) => ({
    roomId: room.id,
    name: room.name,
    score,
    parts,
    reasons: explain(parts, room, input),
  }))
}
