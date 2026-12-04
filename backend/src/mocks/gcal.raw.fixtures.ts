// Invented Google Calendar style reservations in the same wire shape as the 25Live mocks
// (validated by RawReservation in backend/src/schemas/reservation.schema.ts).
// Calendar resources have no 25Live space ids, so these use made-up ids (7001 to 7004, 7999)
// and MOCK_GCAL_SPACE_TO_ROOM says which mock room each one stands for.
import { MOCK_ROOMS } from "./rooms.fixtures.ts";
import type { RawReservationT } from "../schemas/reservation.schema.ts";

export const MOCK_GCAL_SPACE_TO_ROOM: ReadonlyMap<number, string> = new Map([
  [7001, MOCK_ROOMS[19].id], // Rennick 150
  [7002, MOCK_ROOMS[20].id], // Rennick Design Studio
  [7003, MOCK_ROOMS[23].id], // Saltmarsh Rehearsal Room
  [7004, MOCK_ROOMS[24].id], // Saltmarsh Green Room
]);

const addDays = (date: string, n: number) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

export interface MockGcalRaw {
  raw: RawReservationT;
  note: string;
}

/** `monday` is a YYYY-MM-DD date (winter, so the offset is -05:00). */
export function makeMockGcalRaw(monday: string): MockGcalRaw[] {
  const at = (day: number, minutes: number) => `${addDays(monday, day)}T${hhmm(minutes)}:00-05:00`;

  const make = (
    id: number, spaces: number[], day: number, startMin: number, endMin: number,
    opts: { pad?: number; count?: number | ""; note: string; name?: string },
  ): MockGcalRaw => {
    const pad = opts.pad ?? 0;
    return {
      note: opts.note,
      raw: {
        reservation_id: String(id),
        reservation_state: "1",
        reservation_state_name: "Standard",
        reservation_start_dt: at(day, startMin - pad),
        pre_event_dt: at(day, startMin - pad),
        event_start_dt: at(day, startMin),
        event_end_dt: at(day, endMin),
        post_event_dt: at(day, endMin + pad),
        reservation_end_dt: at(day, endMin + pad),
        event_id: String(id + 100),
        event_locator: `2027-GCAL${id}`,
        event_name: opts.name ?? `Mock calendar event ${id}`,
        expected_count: opts.count === undefined ? "12" : String(opts.count),
        space_reservation: (spaces.length === 1 ? { space_id: String(spaces[0]), space_name: `GCAL ${spaces[0]}`, space_status: "ASSIGNED" } : spaces.map((s) => ({ space_id: String(s), space_name: `GCAL ${s}`, space_status: "ASSIGNED" }))) as never,
      } as RawReservationT,
    };
  };

  return [
    make(9001, [7001], 0, 600, 660, { pad: 15, note: "plain, with 15 min setup and teardown" }),
    make(9002, [7001], 0, 660, 720, { pad: 15, note: "back-to-back events, but the HOLD windows overlap 9001" }),
    make(9003, [7001], 0, 750, 810, { note: "plain, no padding" }),
    make(9004, [7001], 0, 810, 870, { note: "back-to-back with 9003, holds just touch, allowed" }),
    make(9005, [7002, 7003], 1, 840, 960, { note: "one reservation in two rooms" }),
    make(9006, [7002], 1, 900, 1020, { note: "overlaps 9005 in room 7002" }),
    make(9007, [7999], 2, 540, 600, { note: "space we do not have" }),
    make(9008, [7003], 2, 720, 660, { note: "event ends before it starts: the zod schema rejects it" }),
    make(9009, [7003], 3, 780, 780, { note: "zero-length event: schema accepts, normalizer skips" }),
    make(9010, [7004], 4, 1020, 1140, { count: "", note: "no expected count" }),
  ];
}
