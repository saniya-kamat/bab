// everything here defaults to Eastern time. 
// we turn an instant into its EST wall clock,
// then count minutes as if that wall clock were UTC. Makes "which day is this" simple
// date math with no time zone library.

export type YMD = { y: number; m: number; d: number }
export type BusyBlock = { room_id: string; starts_at: string; ends_at: string; status: 'pending' | 'approved' }
export type WallBlock = { roomId: string; start: number; end: number; status: BusyBlock['status'] }
export type Segment = { start: number; end: number; status: BusyBlock['status'] } // minutes since midnight

export const OPEN = 8 * 60 // grid shows 8 AM to 10 PM
export const CLOSE = 22 * 60

const wall = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', hourCycle: 'h23',
  year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
})
const md = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })
const wd = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short' })
const utc = (a: YMD) => new Date(Date.UTC(a.y, a.m - 1, a.d))

function wallMinutes(date: Date): number {
  const p = Object.fromEntries(wall.formatToParts(date).map((x) => [x.type, x.value]))
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) / 60000
}

export function todayInEastern(): YMD {
  const t = new Date(wallMinutes(new Date()) * 60000)
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}

export function addDays(a: YMD, n: number): YMD {
  const t = new Date(Date.UTC(a.y, a.m - 1, a.d + n))
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}

export function mondayOf(a: YMD): YMD {
  const dow = utc(a).getUTCDay() // 0 = Sunday
  return addDays(a, -((dow + 6) % 7))
}

/** 
 * A day of wiggle room on each side covers the ET/UTC offset. 
**/
export function fetchWindow(weekStart: YMD) {
  return {
    from: new Date(Date.UTC(weekStart.y, weekStart.m - 1, weekStart.d - 1)).toISOString(),
    to: new Date(Date.UTC(weekStart.y, weekStart.m - 1, weekStart.d + 8)).toISOString(),
  }
}

/** 
 * Convert times once per fetch 
 **/
export const toWallBlocks = (blocks: BusyBlock[]): WallBlock[] =>
  blocks.map((b) => ({
    roomId: b.room_id,
    start: wallMinutes(new Date(b.starts_at)),
    end: wallMinutes(new Date(b.ends_at)),
    status: b.status,
  }))

/** 
 * Busy periods for one room on one day (between 8 AM and 10 PM). 
 **/
export function daySegments(blocks: WallBlock[], roomId: string, day: YMD): Segment[] {
  const base = Date.UTC(day.y, day.m - 1, day.d) / 60000
  const out: Segment[] = []
  for (const b of blocks) {
    if (b.roomId !== roomId) continue
    const start = Math.max(b.start - base, OPEN)
    const end = Math.min(b.end - base, CLOSE)
    if (end > start) out.push({ start, end, status: b.status })
  }
  return out.sort((a, b) => a.start - b.start)
}

export function freeWindows(segs: Segment[]): [number, number][] {
  const out: [number, number][] = []
  let t = OPEN
  for (const s of segs) {
    if (s.start > t) out.push([t, s.start])
    t = Math.max(t, s.end)
  }
  if (t < CLOSE) out.push([t, CLOSE])
  return out
}

export function formatMinutes(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`
}

export const dayParts = (a: YMD) => ({ weekday: wd.format(utc(a)), date: md.format(utc(a)) })

export function weekLabel(start: YMD): string {
  const end = addDays(start, 6)
  return `${md.format(utc(start))} to ${md.format(utc(end))}, ${end.y}`
}