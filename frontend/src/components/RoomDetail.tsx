import { forwardRef } from 'react'
import type { BrowseRoom } from '../lib/filterRooms'
import { BookingForm } from './BookingForm'

export interface RoomDetailData extends BrowseRoom {
  approval_policy: string
  booking_system: string
  official_booking_url: string | null
  allowed_roles: string[]
}

const POLICY_TEXT: Record<string, string> = {
  auto_approve: 'Approved automatically when you request it',
  single_approver: 'Needs approval from one approver',
}
const SYSTEM_TEXT: Record<string, string> = {
  '25live': '25Live',
  gcal: 'Google Calendar',
  form: 'Request form',
  other: 'Other',
}
const label = (s: string) => s.replace(/_/g, ' ')

interface Props {
  room: RoomDetailData
  onClose: () => void
  defaultStart?: string // prefill the booking form from Browse's time filter
  defaultEnd?: string
}

/** Detail panel for one room. The heading receives focus when the panel opens (see Browse). */
export const RoomDetail = forwardRef<HTMLHeadingElement, Props>(function RoomDetail({ room, onClose, defaultStart, defaultEnd }, headingRef) {
  return (
      <section className="panel" aria-labelledby="room-detail-heading">      <h2 id="room-detail-heading" tabIndex={-1} ref={headingRef}>
        {room.building_name} {room.name}
      </h2>
      {room.formal_name && <p>{room.formal_name}</p>}
      <dl>
        <dt>Capacity</dt>
        <dd>{room.capacity ?? 'Unknown'}</dd>
        <dt>Accessible</dt>
        <dd>{room.accessible ? 'Yes' : 'No'}</dd>
        <dt>Equipment</dt>
        <dd>{room.equipment.length ? room.equipment.map(label).join(', ') : 'No equipment information'}</dd>
        <dt>Who can book</dt>
        <dd>{room.allowed_roles.map(label).join(', ')}</dd>
        <dt>Approval</dt>
        <dd>{POLICY_TEXT[room.approval_policy] ?? label(room.approval_policy)}</dd>
        <dt>Booked through</dt>
        <dd>{SYSTEM_TEXT[room.booking_system] ?? room.booking_system}</dd>
      </dl>
      {/* on B@B -> book right here. key resets the form when you open a different room */}
      {room.on_kass_live && (
        <BookingForm
          key={room.id}
          roomId={room.id}
          roomLabel={`${room.building_name} ${room.name}`}
          needsApproval={room.approval_policy !== 'auto_approve'}
          defaultStart={defaultStart}
          defaultEnd={defaultEnd}
        />
      )}
      {!room.on_kass_live && (
        <p>
          <strong>Not yet on B@B.</strong>{' '}
          {room.official_booking_url ? (
            <a href={room.official_booking_url} target="_blank" rel="noopener noreferrer">
              Book through the official route (opens in a new tab)
            </a>
          ) : (
            'Use the official booking route for this room.'
          )}
        </p>
      )}
      <button type="button" onClick={onClose}>Close details</button>
    </section>
  )
})
