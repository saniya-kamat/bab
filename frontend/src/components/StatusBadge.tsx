import type { BookingStatus } from '../lib/api'

const STATUS: Record<BookingStatus, { label: string; glyph: string }> = {
  pending: { label: 'Pending', glyph: '○' },
  approved: { label: 'Approved', glyph: '●' },
  rejected: { label: 'Rejected', glyph: '✕' },
  cancelled: { label: 'Cancelled', glyph: '–' },
}

/**
 * give an accessible label and symbol for a room booking's status
 */
export default function StatusBadge({ status }: { status: BookingStatus }) {
  const { label, glyph } = STATUS[status]
  return (
    <span className={`status status-${status}`}>
      <span aria-hidden="true">{glyph}</span> {label}
    </span>
  )
}