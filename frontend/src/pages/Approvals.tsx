import { useCallback, useEffect, useState } from 'react'
import { decideBooking, getApproverQueue, type QueueItem } from '../lib/api'
import { EmptyState, ErrorMessage, LoadingMessage } from '../components/States'

// "Tue, Dec 9, 2:00 PM – 3:00 PM" style time range
function formatRange(start: string, end: string) {
  const s = new Date(start)
  const e = new Date(end)
  const day = s.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
  const t = (d: Date) => d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  return `${day}, ${t(s)} – ${t(e)}`
}

/** approver inbox: pending requests for rooms you approve (admins see all). uses approver_queue() */
export default function Approvals() {
  const [items, setItems] = useState<QueueItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notes, setNotes] = useState<Record<string, string>>({}) // optional reason per request
  const [working, setWorking] = useState<string | null>(null) // which request is mid-click
  const [done, setDone] = useState<string | null>(null) // screen-reader message after a decision

  // fetch the queue; error only gets cleared once the new result is back (keeps react's linter happy)
  const load = useCallback(() => {
    getApproverQueue()
      .then((rows) => { setItems(rows); setError(null) })
      .catch((e) => setError(e.message))
  }, [])
  useEffect(() => { load() }, [load])

  async function decide(item: QueueItem, approve: boolean) {
    setWorking(item.bookingId)
    setError(null)
    try {
      await decideBooking(item.bookingId, approve, notes[item.bookingId]?.trim())
      // drop it from the list; it's not pending anymore
      setItems((prev) => prev?.filter((i) => i.bookingId !== item.bookingId) ?? null)
      setDone(`${approve ? 'Approved' : 'Rejected'} ${item.requesterName}'s request for ${item.roomName}.`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save that decision.')
    } finally {
      setWorking(null)
    }
  }

  return (
    <>
      <h1>Approvals</h1>
      <p role="status" className="muted">{done ?? ''}</p>
      {error && <ErrorMessage message={error} onRetry={load} />}
      {items === null && !error && <LoadingMessage>Loading requests…</LoadingMessage>}
      {items?.length === 0 && (
        <EmptyState title="Nothing waiting for you">
          <p>Requests for rooms you approve will show up here.</p>
        </EmptyState>
      )}
      {items && items.length > 0 && (
        <ul className="approval-list">
          {items.map((item) => (
            <li key={item.bookingId}>
              <article aria-labelledby={`req-${item.bookingId}`}>
                <h2 id={`req-${item.bookingId}`}>{item.roomName}</h2>
                <p>{formatRange(item.startsAt, item.endsAt)}</p>
                <p>
                  Requested by {item.requesterName} (<a href={`mailto:${item.requesterEmail}`}>{item.requesterEmail}</a>)
                </p>
                {item.title && <p>For: {item.title}</p>}
                {item.expectedCount && <p>Expected people: {item.expectedCount}</p>}
                <label htmlFor={`note-${item.bookingId}`}>Note to requester (optional)</label>
                <input
                  id={`note-${item.bookingId}`}
                  type="text"
                  maxLength={200}
                  value={notes[item.bookingId] ?? ''}
                  onChange={(e) => setNotes((n) => ({ ...n, [item.bookingId]: e.target.value }))}
                />
                <button type="button" disabled={working === item.bookingId} onClick={() => decide(item, true)}>
                  Approve
                </button>{' '}
                <button type="button" disabled={working === item.bookingId} onClick={() => decide(item, false)}>
                  Reject
                </button>
              </article>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
