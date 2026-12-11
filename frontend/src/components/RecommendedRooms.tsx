import { useId } from 'react'
import { Disclosure } from './Disclosure'

export type RecommendedItem = { id: string; title: string; capacity: number | null; reasons: string[] } // null = unknown

interface Props {
  items: RecommendedItem[]
  groupSize: number
  buildingChoices: { id: string; name: string }[] // buildings with known coordinates
  nearId: string
  onNearChange: (id: string) => void
  onSelect: (roomId: string) => void
}

export function RecommendedRooms({ items, groupSize, buildingChoices, nearId, onNearChange, onSelect }: Props) {
  const id = useId()
  const status = items.length === 0 ? 'none' : `${items.length} ${items.length === 1 ? 'room' : 'rooms'}`
  return (
    <Disclosure title="Recommended for you" level={2} status={status} defaultOpen>
      <label htmlFor={`${id}-near`}>I'm near</label>
      <select id={`${id}-near`} value={nearId} onChange={(e) => onNearChange(e.target.value)}>
        <option value="">No preference</option>
        {buildingChoices.map((b) => (
          <option key={b.id} value={b.id}>{b.name}</option>
        ))}
      </select>
      <p role="status" aria-live="polite" aria-atomic="true">
        {items.length === 0
          ? 'No recommendations for these filters.'
          : `Top ${items.length} for a group of ${groupSize}, based on your filters.`}
      </p>
      <ol>
        {items.map((it) => (
          <li key={it.id}>
            <strong>{it.title}</strong> ({it.capacity === null ? 'capacity unknown' : `capacity ${it.capacity}`}){' '}
            <button type="button" className="small secondary" onClick={() => onSelect(it.id)} aria-label={`View details for ${it.title}`}>              View details
            </button>
            <ul>
              {it.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </Disclosure>
  )
}