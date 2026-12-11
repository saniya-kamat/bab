import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  addDays, dayParts, daySegments, fetchWindow, formatMinutes, freeWindows,
  mondayOf, todayInEastern, toWallBlocks, weekLabel,
  type BusyBlock, type Segment,
} from '../lib/weekCalendar'

const ymd = (y: number, m: number, d: number) => ({ y, m, d })
const block = (start: string, end: string, status: BusyBlock['status'] = 'approved', room = 'r1'): BusyBlock =>
  ({ room_id: room, starts_at: start, ends_at: end, status })
const segsFor = (blocks: BusyBlock[], day = ymd(2026, 12, 7), room = 'r1') =>
  daySegments(toWallBlocks(blocks), room, day)

describe('date helpers', () => {
  it('adds days across month and year boundaries', () => {
    expect(addDays(ymd(2026, 12, 30), 3)).toEqual(ymd(2027, 1, 2))
    expect(addDays(ymd(2026, 3, 1), -1)).toEqual(ymd(2026, 2, 28))
  })

  it('finds the Monday of any day in the week (Sunday belongs to the week before)', () => {
    expect(mondayOf(ymd(2026, 12, 7))).toEqual(ymd(2026, 12, 7)) // Monday
    expect(mondayOf(ymd(2026, 12, 9))).toEqual(ymd(2026, 12, 7)) // Wednesday
    expect(mondayOf(ymd(2026, 12, 6))).toEqual(ymd(2026, 11, 30)) // Sunday
  })

  it('labels a week, including one that crosses a year', () => {
    expect(weekLabel(ymd(2026, 12, 7))).toBe('Dec 7 to Dec 13, 2026')
    expect(weekLabel(ymd(2026, 12, 28))).toBe('Dec 28 to Jan 3, 2027')
  })

  it('names a day', () => {
    expect(dayParts(ymd(2026, 12, 7))).toEqual({ weekday: 'Mon', date: 'Dec 7' })
  })

  it('fetches a window with a day of slack on each side', () => {
    expect(fetchWindow(ymd(2026, 12, 7))).toEqual({
      from: '2026-12-06T00:00:00.000Z',
      to: '2026-12-15T00:00:00.000Z',
    })
  })
})

describe('todayInEastern', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['Date'] }))
  afterEach(() => vi.useRealTimers())

  it('uses the Eastern date, not the UTC date', () => {
    vi.setSystemTime(new Date('2026-12-06T03:30:00Z')) // still Dec 5 at 10:30 PM in Providence
    expect(todayInEastern()).toEqual(ymd(2026, 12, 5))
  })
})

describe('formatMinutes', () => {
  it.each([
    [0, '12 AM'],
    [480, '8 AM'],
    [510, '8:30 AM'],
    [720, '12 PM'],
    [785, '1:05 PM'],
    [1320, '10 PM'],
  ])('%i minutes is %s', (minutes, text) => {
    expect(formatMinutes(minutes)).toBe(text)
  })
})

describe('daySegments', () => {
  it('converts UTC to Eastern wall time (10 AM in December is 15:00 UTC)', () => {
    expect(segsFor([block('2026-12-07T15:00:00Z', '2026-12-07T16:30:00Z')]))
      .toEqual([{ start: 600, end: 690, status: 'approved' }])
  })

  it('keeps 9 AM at 9 AM on the daylight saving fall-back day', () => {
    // Oct 31 is still EDT (UTC-4); Nov 1 switches to EST (UTC-5) at 2 AM
    expect(segsFor([block('2026-10-31T13:00:00Z', '2026-10-31T14:00:00Z')], ymd(2026, 10, 31)))
      .toEqual([{ start: 540, end: 600, status: 'approved' }])
    expect(segsFor([block('2026-11-01T14:00:00Z', '2026-11-01T15:00:00Z')], ymd(2026, 11, 1)))
      .toEqual([{ start: 540, end: 600, status: 'approved' }])
  })

  it('clips a booking that starts before 8 AM', () => {
    expect(segsFor([block('2026-12-07T11:00:00Z', '2026-12-07T14:00:00Z')])) // 6 AM to 9 AM
      .toEqual([{ start: 480, end: 540, status: 'approved' }])
  })

  it('drops bookings entirely outside the 8 AM to 10 PM window', () => {
    expect(segsFor([block('2026-12-07T11:00:00Z', '2026-12-07T12:30:00Z')])).toEqual([]) // 6 to 7:30 AM
    expect(segsFor([block('2026-12-08T04:00:00Z', '2026-12-08T04:30:00Z')])).toEqual([]) // 11 to 11:30 PM
  })

  it('splits a booking that runs past midnight between the two days', () => {
    const overnight = block('2026-12-08T02:00:00Z', '2026-12-08T07:00:00Z') // 9 PM to 2 AM
    expect(segsFor([overnight], ymd(2026, 12, 7))).toEqual([{ start: 1260, end: 1320, status: 'approved' }])
    expect(segsFor([overnight], ymd(2026, 12, 8))).toEqual([])
  })

  it('ignores other rooms and sorts by start time', () => {
    const result = segsFor([
      block('2026-12-07T19:00:00Z', '2026-12-07T20:00:00Z', 'pending'), // 2 PM
      block('2026-12-07T15:00:00Z', '2026-12-07T16:00:00Z'), // 10 AM
      block('2026-12-07T15:00:00Z', '2026-12-07T16:00:00Z', 'approved', 'other-room'),
    ])
    expect(result.map((s) => s.start)).toEqual([600, 840])
    expect(result[1].status).toBe('pending')
  })
})

describe('freeWindows', () => {
  const seg = (start: number, end: number): Segment => ({ start, end, status: 'approved' })

  it('is free all day when nothing is booked', () => {
    expect(freeWindows([])).toEqual([[480, 1320]])
  })
  it('returns the gaps around one booking', () => {
    expect(freeWindows([seg(600, 690)])).toEqual([[480, 600], [690, 1320]])
  })
  it('does not invent a gap between back-to-back bookings', () => {
    expect(freeWindows([seg(480, 540), seg(540, 600)])).toEqual([[600, 1320]])
  })
  it('handles overlapping bookings', () => {
    expect(freeWindows([seg(600, 720), seg(660, 780)])).toEqual([[480, 600], [780, 1320]])
  })
  it('has no free time when the whole window is booked', () => {
    expect(freeWindows([seg(480, 1320)])).toEqual([])
  })
})