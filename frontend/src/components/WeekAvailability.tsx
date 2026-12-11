import { useId, useMemo, useState } from 'react'
import { useBusyBlocks } from '../lib/useBusyBlocks'
import {
  CLOSE, OPEN, addDays, dayParts, daySegments, formatMinutes, freeWindows,
  mondayOf, todayInEastern, toWallBlocks, weekLabel, type YMD,
} from '../lib/weekCalendar'
import { ErrorMessage, LoadingMessage } from './States'

const MAX_ROOMS = 20 // keep the grid readable, only 20 - narrow with filters

type CalRoom = { id: string; name: string; building_name: string; on_kass_live: boolean }
interface Props {
  rooms: CalRoom[]
  onSelectRoom: (roomId: string) => void
}

export function WeekAvailability({ rooms, onSelectRoom }: Props) {
  const id = useId()
  const [weekStart, setWeekStart] = useState<YMD>(() => mondayOf(todayInEastern()))
  const [picked, setPicked] = useState<{ roomId: string; day: number } | null>(null)

  const visible = rooms.slice(0, MAX_ROOMS)
  const roomKey = visible.map((r) => r.id).join(',')
  const { blocks, loading, error } = useBusyBlocks(roomKey, weekStart.y, weekStart.m, weekStart.d)
  const wall = useMemo(() => toWallBlocks(blocks), [blocks])
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart])
  const range = weekLabel(weekStart)

  function shiftWeek(n: number) {
    setWeekStart(addDays(weekStart, 7 * n))
    setPicked(null)
  }

  const pickedRoom = picked ? visible.find((r) => r.id === picked.roomId) : undefined
  const detail = picked && pickedRoom
    ? { room: pickedRoom, day: days[picked.day], segs: daySegments(wall, pickedRoom.id, days[picked.day]) }
    : null

  return (
    <section aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`}>Weekly availability</h2>
      <div className="week-controls">
        <button type="button" className="secondary" onClick={() => shiftWeek(-1)}>Previous week</button>
        <strong>{range}</strong>
        <button type="button" className="secondary" onClick={() => shiftWeek(1)}>Next week</button>
        <button type="button" className="secondary" onClick={() => { setWeekStart(mondayOf(todayInEastern())); setPicked(null) }}>
          This week
        </button>
      </div>
      <p className="muted">
        Eastern time, {formatMinutes(OPEN)} to {formatMinutes(CLOSE)}. Striped bars are requests waiting for
        approval. Not tracked means the room is booked outside B@B.
      </p>
      <p className="visually-hidden" role="status" aria-live="polite">Showing {range}.</p>

      {rooms.length === 0 ? (
        <p>No rooms match your filters.</p>
      ) : error ? (
        <ErrorMessage message={error} />
      ) : (
        <>
          {loading && <LoadingMessage>Loading availability…</LoadingMessage>}
          {rooms.length > MAX_ROOMS && (
            <p className="muted">Showing the first {MAX_ROOMS} of {rooms.length} rooms. Narrow the filters to see others.</p>
          )}
          <div className="table-wrap" role="region" aria-label="Weekly availability grid" tabIndex={0}>
            <table className="week-grid">
              <caption className="visually-hidden">
                Availability for {range}. Each cell says whether the room is free that day or how many busy periods it has.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Room</th>
                  {days.map((day, i) => {
                    const p = dayParts(day)
                    return (
                      <th scope="col" key={i}>
                        {p.weekday}
                        <span className="sub">{p.date}</span>
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody>
                {visible.map((room) => (
                  <tr key={room.id}>
                    <th scope="row">
                      {room.building_name} {room.name}
                      {!room.on_kass_live && <span className="sub">Not yet on B@B</span>}
                    </th>
                    {days.map((day, i) => {
                      const segs = daySegments(wall, room.id, day)
                      const text = segs.length > 0 ? `${segs.length} busy` : room.on_kass_live ? 'Free' : 'Not tracked'
                      const p = dayParts(day)
                      return (
                        <td key={i}>
                          <button
                            type="button"
                            className="cell"
                            aria-pressed={picked?.roomId === room.id && picked.day === i}
                            aria-label={`${room.building_name} ${room.name}, ${p.weekday} ${p.date}: ${text}. Show times`}
                            onClick={() => setPicked({ roomId: room.id, day: i })}
                          >
                            <span>{text}</span>
                            <span className="bar" aria-hidden="true">
                              {segs.map((s, j) => (
                                <span
                                  key={j}
                                  className={`seg seg-${s.status}`}
                                  style={{
                                    left: `${((s.start - OPEN) / (CLOSE - OPEN)) * 100}%`,
                                    width: `${((s.end - s.start) / (CLOSE - OPEN)) * 100}%`,
                                  }}
                                />
                              ))}
                            </span>
                          </button>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {detail && (
        <section className="day-detail" aria-labelledby={`${id}-detail`}>
          <h3 id={`${id}-detail`}>
            {detail.room.building_name} {detail.room.name}, {dayParts(detail.day).weekday} {dayParts(detail.day).date}
          </h3>
          <p className="visually-hidden" role="status" aria-live="polite">
            Times for {detail.room.building_name} {detail.room.name} on {dayParts(detail.day).weekday} {dayParts(detail.day).date} are listed below the grid.
          </p>
          {detail.segs.length === 0 && !detail.room.on_kass_live ? (
            <p>Availability is not tracked for rooms that are not on B@B yet. Use the official booking route for this room.</p>
          ) : detail.segs.length === 0 ? (
            <p>Free all day ({formatMinutes(OPEN)} to {formatMinutes(CLOSE)}).</p>
          ) : (
            <>
              <h4>Busy</h4>
              <ul>
                {detail.segs.map((s, i) => (
                  <li key={i}>
                    {formatMinutes(s.start)} to {formatMinutes(s.end)}: {s.status === 'approved' ? 'booked' : 'requested, waiting for approval'}
                  </li>
                ))}
              </ul>
              <h4>Free</h4>
              {freeWindows(detail.segs).length === 0 ? (
                <p>No free time in this window.</p>
              ) : (
                <ul>
                  {freeWindows(detail.segs).map(([a, b], i) => (
                    <li key={i}>{formatMinutes(a)} to {formatMinutes(b)}</li>
                  ))}
                </ul>
              )}
            </>
          )}
          <button type="button" onClick={() => onSelectRoom(detail.room.id)}>View details and book this room</button>
        </section>
      )}
    </section>
  )
}