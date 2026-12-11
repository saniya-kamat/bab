import { useId, useState, type ElementType, type ReactNode } from 'react'

interface Props {
  title: string
  status?: string // show a status in parentheses so we can see it even after collapsing
  level?: 2 | 3 | 4 // specificying heading level (pick the one that fits the page outline best)
  defaultOpen?: boolean
  children: ReactNode
}

/**
 *  accessible show/hide section: adding a heading that contains a button to show/hide a section. 
 **/
export function Disclosure({ title, status, level = 3, defaultOpen = false, children }: Props) {
  const id = useId()
  const [open, setOpen] = useState(defaultOpen)
  const Heading = `h${level}` as ElementType
  return (
    <div className="disclosure">
      <Heading className="disclosure-heading">
        <button
          type="button"
          id={`${id}-btn`}
          aria-expanded={open}
          aria-controls={`${id}-panel`}
          onClick={() => setOpen(!open)}
        >
          <span className="disclosure-title">{title}</span>{' '}
          {status && <span className="disclosure-status">({status})</span>}
          <span className="disclosure-icon" aria-hidden="true">{open ? '−' : '+'}</span>
        </button>
      </Heading>
      <div id={`${id}-panel`} role="group" aria-labelledby={`${id}-btn`} hidden={!open}>
        {children}
      </div>
    </div>
  )
}