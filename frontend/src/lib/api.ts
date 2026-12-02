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
  if (error) throw new Error(error.message)
}