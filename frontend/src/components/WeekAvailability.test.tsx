import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WeekAvailability } from '../components/WeekAvailability'
import { useBusyBlocks } from '../lib/useBusyBlocks'
import type { BusyBlock } from '../lib/weekCalendar'

vi.mock('../lib/useBusyBlocks', () => ({ useBusyBlocks: vi.fn() }))
const hook = vi.mocked(useBusyBlocks)

const rooms = [
  { id: 'r1', name: '101', building_name: 'Hartwell Hall', on_kass_live: true },
  { id: 'r2', name: 'Gallery', building_name: 'Quill Studio Arts', on_kass_live: false },
]
const blocks: BusyBlock[] = [
  { room_id: 'r1', starts_at: '2026-12-07T15:00:00Z', ends_at: '2026-12-07T16:00:00Z', status: 'approved' }, // Mon 10 to 11 AM
  { room_id: 'r1', starts_at: '2026-12-08T18:00:00Z', ends_at: '2026-12-08T19:00:00Z', status: 'pending' }, // Tue 1 to 2 PM
]

const onSelectRoom = vi.fn()
const renderCalendar = (r = rooms) => render(<WeekAvailability rooms={r} onSelectRoom={onSelectRoom} />)

beforeEach(() => {
  // pin "now" to Wednesday Dec 9, 2026, so the grid opens on the week of Dec 7
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-09T17:00:00Z'))
  hook.mockReturnValue({ blocks, loading: false, error: null })
  onSelectRoom.mockClear()
})
afterEach(() => vi.useRealTimers())

describe('WeekAvailability', () => {
  it('renders a labeled table with a column for each day', () => {
    renderCalendar()
    expect(screen.getByRole('table', { name: /Availability for Dec 7 to Dec 13, 2026/ })).toBeInTheDocument()
    expect(screen.getAllByRole('columnheader')).toHaveLength(8) // Room + 7 days
    expect(screen.getAllByRole('row')).toHaveLength(3) // header + 2 rooms
  })

  it('asks for the right rooms and week', () => {
    renderCalendar()
    expect(hook).toHaveBeenLastCalledWith('r1,r2', 2026, 12, 7)
  })

  it('labels each cell in words: busy count, free, or not tracked', () => {
    renderCalendar()
    expect(screen.getByRole('button', { name: /Hartwell Hall 101, Mon Dec 7: 1 busy/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Hartwell Hall 101, Tue Dec 8: 1 busy/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Hartwell Hall 101, Wed Dec 9: Free/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Quill Studio Arts Gallery, Mon Dec 7: Not tracked/ })).toBeInTheDocument()
  })

  it('shows exact busy and free times when a cell is chosen', async () => {
    const user = userEvent.setup()
    renderCalendar()
    const cell = screen.getByRole('button', { name: /Hartwell Hall 101, Mon Dec 7/ })
    await user.click(cell)

    expect(cell).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('heading', { name: 'Hartwell Hall 101, Mon Dec 7' })).toBeInTheDocument()
    expect(screen.getByText('10 AM to 11 AM: booked')).toBeInTheDocument()
    expect(screen.getByText('8 AM to 10 AM')).toBeInTheDocument()
    expect(screen.getByText('11 AM to 10 PM')).toBeInTheDocument()
  })

  it('says a pending request is waiting for approval', async () => {
    const user = userEvent.setup()
    renderCalendar()
    await user.click(screen.getByRole('button', { name: /Hartwell Hall 101, Tue Dec 8/ }))
    expect(screen.getByText('1 PM to 2 PM: requested, waiting for approval')).toBeInTheDocument()
  })

  it('does not claim free time for rooms that are not tracked on B@B', async () => {
    const user = userEvent.setup()
    renderCalendar()
    await user.click(screen.getByRole('button', { name: /Quill Studio Arts Gallery, Mon Dec 7/ }))
    expect(screen.getByText(/Availability is not tracked/)).toBeInTheDocument()
    expect(screen.queryByText(/Free all day/)).not.toBeInTheDocument()
  })

  it('moves between weeks and clears the open day', async () => {
    const user = userEvent.setup()
    renderCalendar()
    await user.click(screen.getByRole('button', { name: /Hartwell Hall 101, Mon Dec 7/ }))
    await user.click(screen.getByRole('button', { name: 'Next week' }))

    expect(screen.getByText('Dec 14 to Dec 20, 2026')).toBeInTheDocument()
    expect(hook).toHaveBeenLastCalledWith('r1,r2', 2026, 12, 14)
    expect(screen.queryByRole('heading', { name: 'Hartwell Hall 101, Mon Dec 7' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'This week' }))
    expect(screen.getByText('Dec 7 to Dec 13, 2026')).toBeInTheDocument()
  })

  it('hands the chosen room to the page', async () => {
    const user = userEvent.setup()
    renderCalendar()
    await user.click(screen.getByRole('button', { name: /Hartwell Hall 101, Mon Dec 7/ }))
    await user.click(screen.getByRole('button', { name: 'View details and book this room' }))
    expect(onSelectRoom).toHaveBeenCalledWith('r1')
  })

  it('shows an empty message when no rooms match', () => {
    renderCalendar([])
    expect(screen.getByText('No rooms match your filters.')).toBeInTheDocument()
  })

  it('shows an error instead of the grid when loading fails', () => {
    hook.mockReturnValue({ blocks: [], loading: false, error: 'permission denied' })
    renderCalendar()
    expect(screen.getByRole('alert')).toHaveTextContent('permission denied')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('caps the grid at 20 rooms and says so', () => {
    const many = Array.from({ length: 25 }, (_, i) => ({
      id: `r${i}`, name: `${i}`, building_name: 'Hall', on_kass_live: true,
    }))
    renderCalendar(many)
    expect(screen.getAllByRole('rowheader')).toHaveLength(20)
    expect(screen.getByText(/Showing the first 20 of 25 rooms/)).toBeInTheDocument()
  })

  it('has no automatically detectable accessibility violations', async () => {
    const { container } = renderCalendar()
    // jsdom cannot compute colors, so contrast is checked in the browser with the axe extension instead
    const results = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })
    expect(results.violations).toEqual([])
  })
})