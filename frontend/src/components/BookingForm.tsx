import { useId, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { bookRoom } from '../lib/api'

interface Props {
  roomId: string
  roomLabel: string // e.g. "Mock Hall MOCK 101", for screen readers + the success message
  needsApproval: boolean // single_approver rooms go to "pending" instead of straight to approved
  defaultStart?: string // datetime-local strings, prefilled from the Browse time filter if set
  defaultEnd?: string
}

/** request form for one room. calls request_booking through bookRoom(); the db does all the real checks */
export function BookingForm({ roomId, roomLabel, needsApproval, defaultStart = '', defaultEnd = '' }: Props) {
  const id = useId()
  const [start, setStart] = useState(defaultStart)
  const [end, setEnd] = useState(defaultEnd)
  const [title, setTitle] = useState('')
  const [count, setCount] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<'approved' | 'pending' | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    // quick checks before bothering the db (it checks again anyway)
    if (!start || !end) return setError('Pick a start and end time.')
    const startsAt = new Date(start)
    const endsAt = new Date(end)
    if (endsAt <= startsAt) return setError('The end time has to be after the start time.')
    setBusy(true)
    try {
      const { status } = await bookRoom({
        roomId,
        startsAt,
        endsAt,
        title: title.trim(),
        expectedCount: count ? Number(count) : undefined,
      })
      setResult(status === 'approved' ? 'approved' : 'pending')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed.')
    } finally {
      setBusy(false)
    }
  }

  // after a successful request, swap the form for a confirmation
  if (result) {
    return (
      <p role="status">
        {result === 'approved'
          ? `Booked! ${roomLabel} is yours.`
          : `Request sent for ${roomLabel}. It's pending until an approver says yes.`}{' '}
        <Link to="/my-bookings">See my bookings</Link>
      </p>
    )
  }

  return (
    <form onSubmit={submit} aria-label={`Book ${roomLabel}`}>
      <h3>Book this room</h3>
      <p className="muted">{needsApproval ? 'This room needs approval, so your request will be pending at first.' : 'This room is approved automatically.'}</p>
      <label htmlFor={`${id}-start`}>Start</label>
      <input id={`${id}-start`} type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} required />
      <label htmlFor={`${id}-end`}>End</label>
      <input id={`${id}-end`} type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} required />
      <label htmlFor={`${id}-title`}>What's it for? (optional)</label>
      <input id={`${id}-title`} type="text" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
      <label htmlFor={`${id}-count`}>Number of people (optional)</label>
      <input id={`${id}-count`} type="number" min={1} value={count} onChange={(e) => setCount(e.target.value)} />
      {error && <p role="alert" className="error">{error}</p>}
      <button type="submit" disabled={busy}>{busy ? 'Requesting…' : needsApproval ? 'Request booking' : 'Book now'}</button>
    </form>
  )
}
