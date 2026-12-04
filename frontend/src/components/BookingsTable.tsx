import type { MyBooking } from '../lib/api'
import { formatWhen } from '../lib/format'
import StatusBadge from './StatusBadge'

type Props = {
  id: string
  title: string
  bookings: MyBooking[]
  emptyText: string
  onCancel?: (booking: MyBooking) => void
}

/**
 * produces a labeled section in the app containing a table for room bookings 
 * or empty state message if no bookings
 */
export default function BookingsTable({ id, title, bookings, emptyText, onCancel }: Props) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {bookings.length === 0 ? (
        <p className="muted">{emptyText}</p>
      ) : (
        <div className="table-wrap" role="region" aria-label={`${title} bookings`} tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Room</th>
                <th scope="col">When</th>
                <th scope="col">Status</th>
                <th scope="col"><span className="visually-hidden">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => {
                const when = formatWhen(b.startsAt, b.endsAt)
                // we can only cancel pending or approved bookings
                const canCancel = onCancel && (b.status === 'pending' || b.status === 'approved')
                // combine the building name and booking title into a single string
                const detail = [b.buildingName, b.title].filter(Boolean).join(' · ')
                return (
                  <tr key={b.id}>
                    <th scope="row">
                      {b.roomName}
                      {detail && <span className="sub">{detail}</span>}
                    </th>
                    <td>
                      {when.date}
                      <span className="sub">{when.time}</span>
                    </td>
                    <td><StatusBadge status={b.status} /></td>
                    <td className="actions">
                      {canCancel && (
                        <button
                          type="button"
                          className="secondary"
                          onClick={() => onCancel(b)}
                          aria-label={`Cancel booking for ${b.roomName} on ${when.date}`}
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}