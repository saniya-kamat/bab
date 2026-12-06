import { useId, useRef, useState, type KeyboardEvent } from 'react'

// map typed text -> equipment ids we store (ids not in the data are ignored)
const ALIASES: Record<string, string[]> = {
  tv: ['monitor', 'projector'],
  screen: ['monitor', 'projector'],
  display: ['monitor', 'projector'],
  mic: ['microphone'],
  zoom: ['video_conf'],
  speakers: ['sound_system'],
  audio: ['sound_system', 'microphone'],
  board: ['whiteboard'],
  camera: ['video_conf', 'recording_booth', 'document_camera'],
}

const label = (id: string) => id.replace(/_/g, ' ')

// word start matches first, then appearing anywhere in name, then alias matches
function suggest(query: string, options: string[], selected: string[]): string[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const left = options.filter((o) => !selected.includes(o))
  const starts = left.filter((o) => label(o).split(' ').some((w) => w.startsWith(q)))
  const contains = left.filter((o) => !starts.includes(o) && label(o).includes(q))
  const viaAlias = Object.entries(ALIASES)
    .filter(([word]) => word.startsWith(q))
    .flatMap(([, ids]) => ids)
    .filter((id) => left.includes(id) && !starts.includes(id) && !contains.includes(id))
  return [...starts, ...contains, ...new Set(viaAlias)]
}

interface Props {
  options: string[] // every equipment id in the catalog
  selected: string[]
  onChange: (next: string[]) => void
}

/** Type to search equipment options
 *  Enter adds the highlighted match and chips show what's selected. 
 **/
export function EquipmentPicker({ options, selected, onChange }: Props) {
  const id = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [notice, setNotice] = useState('') // read out by screen readers

  const suggestions = suggest(query, options, selected)
  const expanded = open && suggestions.length > 0
  const activeIdx = Math.min(active, Math.max(suggestions.length - 1, 0))

  function handleInput(value: string) {
    setQuery(value)
    setActive(0)
    setOpen(true)
    const n = suggest(value, options, selected).length
    setNotice(
      !value.trim()
        ? ''
        : n === 0
          ? `No equipment matches ${value}.`
          : `${n} ${n === 1 ? 'suggestion' : 'suggestions'}. Use the up and down arrow keys, then Enter to add.`,
    )
  }

  function pick(equipment: string) {
    onChange([...selected, equipment])
    setQuery('')
    setActive(0)
    setOpen(false)
    setNotice(`Added ${label(equipment)}.`)
  }

  function remove(equipment: string) {
    onChange(selected.filter((x) => x !== equipment))
    setNotice(`Removed ${label(equipment)}.`)
    inputRef.current?.focus() // the button we were on just disappeared
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive(Math.min(activeIdx + 1, suggestions.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive(Math.max(activeIdx - 1, 0))
    } else if (e.key === 'Enter' && expanded) {
      e.preventDefault()
      pick(suggestions[activeIdx])
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div>
      <div className="combo">
        <label htmlFor={`${id}-input`}>Search equipment</label>
        <input
          ref={inputRef}
          id={`${id}-input`}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={`${id}-list`}
          aria-activedescendant={expanded ? `${id}-opt-${activeIdx}` : undefined}
          placeholder="Try projector, mic, or whiteboard"
          value={query}
          onChange={(e) => handleInput(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => setOpen(false)}
        />
        <ul id={`${id}-list`} role="listbox" aria-label="Equipment suggestions" className="listbox" hidden={!expanded}>
          {suggestions.map((o, i) => (
            <li
              key={o}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={i === activeIdx}
              onMouseDown={(e) => e.preventDefault()} // keep focus in the input
              onClick={() => pick(o)}
            >
              {label(o)}
            </li>
          ))}
        </ul>
      </div>

      <p className="visually-hidden" role="status" aria-live="polite">{notice}</p>

      {selected.length > 0 && (
        <ul className="chips" aria-label="Selected equipment">
          {selected.map((s) => (
            <li key={s}>
              {label(s)}
              <button type="button" aria-label={`Remove ${label(s)}`} onClick={() => remove(s)}>
                <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}