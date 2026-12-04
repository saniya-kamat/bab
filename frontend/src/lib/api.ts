import { supabase } from './supabaseClient'

export type BookingStatus = 'pending' | 'approved' | 'rejected' | 'cancelled'

export type MyBooking = {
  id: string
  title: string | null
  startsAt: string
  endsAt: string
  status: BookingStatus
  roomName: string
  buildingName: string
}

type Row = {
  id: string
  title: string | null
  starts_at: string
  ends_at: string
  status: BookingStatus
  rooms: { name: string; buildings: { name: string } | null } | null
}

// approvers and admins can read other people's bookings based on our permission system
// want to filter to show current users bookigns by default
export async function getMyBookings(userId: string): Promise<MyBooking[]> {
  const { data, error } = await supabase
    .from('bookings')
    .select('id, title, starts_at, ends_at, status, rooms(name, buildings(name))')
    .eq('requester_id', userId)
    .order('starts_at', { ascending: false })
  if (error) throw new Error(error.message)

  return (data as unknown as Row[]).map((r) => ({
    id: r.id,
    title: r.title,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    status: r.status,
    roomName: r.rooms?.name ?? 'Unknown room',
    buildingName: r.rooms?.buildings?.name ?? '',
  }))
}

export async function cancelBooking(bookingId: string): Promise<void> {
  const { error } = await supabase.rpc('cancel_booking', { p_booking_id: bookingId })
  if (error) throw new Error(friendlyBookingError(error))
}

// ---------- booking + approvals (all go through the db functions, never straight table writes) ----------

// turns postgres error codes from request_booking/decide_booking into something a person can read
export function friendlyBookingError(e: { code?: string; message: string }): string {
  switch (e.code) {
    case '23P01': return 'Someone already has this room at that time. Try a different time.' // no_double_booking
    case '22023': return e.message.includes('past') ? "You can't book a time that's already passed." : 'The end time has to be after the start time.'
    case '42501': return e.message.includes('not bookable on B@B')
      ? 'This room is booked through its official system, not B@B.'
      : e.message.includes('role') ? "Your account type can't book this room." : "You don't have permission to do that."
    case '28000': return 'Please sign in again.'
    default: return e.message
  }
}

export type BookingRequest = {
  roomId: string
  startsAt: Date
  endsAt: Date
  title?: string
  expectedCount?: number
}

// request a room. comes back 'approved' (auto-approve rooms) or 'pending' (needs an approver)
export async function bookRoom(req: BookingRequest): Promise<{ id: string; status: BookingStatus }> {
  const { data, error } = await supabase.rpc('request_booking', {
    p_room_id: req.roomId,
    p_starts: req.startsAt.toISOString(),
    p_ends: req.endsAt.toISOString(),
    p_title: req.title || undefined, // empty string -> leave it null
    p_expected: req.expectedCount || undefined,
  })
  if (error) throw new Error(friendlyBookingError(error))
  const row = data as unknown as { id: string; status: BookingStatus }
  return { id: row.id, status: row.status }
}

export type QueueItem = {
  bookingId: string
  roomName: string
  startsAt: string
  endsAt: string
  title: string | null
  expectedCount: number | null
  requesterName: string
  requesterEmail: string
}

// pending requests for rooms *you* approve (admins get everything). empty list for regular students
// shape of one approver_queue() row straight from the db
type QueueRow = {
  booking_id: string
  room_name: string
  starts_at: string
  ends_at: string
  title: string | null
  expected_count: number | null
  requester_name: string | null
  requester_email: string
}

export async function getApproverQueue(): Promise<QueueItem[]> {
  const { data, error } = await supabase.rpc('approver_queue')
  if (error) throw new Error(friendlyBookingError(error))
  return ((data ?? []) as QueueRow[]).map((r) => ({
    bookingId: r.booking_id,
    roomName: r.room_name,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    title: r.title,
    expectedCount: r.expected_count,
    requesterName: r.requester_name || 'No name on file',
    requesterEmail: r.requester_email,
  }))
}

// approve or reject a pending request. note is optional (e.g. why it was rejected)
export async function decideBooking(bookingId: string, approve: boolean, note?: string): Promise<BookingStatus> {
  const { data, error } = await supabase.rpc('decide_booking', {
    p_booking_id: bookingId,
    p_approve: approve,
    p_note: note || undefined,
  })
  if (error) throw new Error(friendlyBookingError(error))
  return (data as unknown as { status: BookingStatus }).status
}