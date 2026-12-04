// Invented Google Calendar style reservations for testing the importer and normalizer.
// Rooms are the mock rooms from rooms.fixtures.ts. Planted cases are labelled in `note`.
import { MOCK_ROOMS } from "./rooms.fixtures.ts";
import type { ReservationInput } from "../normalize/normalizeReservations.ts";

export interface MockGcalEvent extends ReservationInput {
  note?: string;
}

const room = (n: number) => MOCK_ROOMS[n - 1].id;

/** `monday` should be a Monday 00:00 in the zone you care about; hours are added as UTC offsets of it. */
export function makeMockGcalReservations(monday: Date): MockGcalEvent[] {
  const t = (day: number, h: number, m = 0) =>
    new Date(monday.getTime() + ((day * 24 + h) * 60 + m) * 60_000);
  const ev = (
    externalId: string, roomNum: number | null, title: string,
    start: Date, end: Date, expectedCount: number | null, note?: string,
  ): MockGcalEvent => ({
    externalId, roomId: roomNum === null ? null : room(roomNum), title, start, end, expectedCount, note,
  });

  return [
    ev("gcal-001", 20, "Dept seminar", t(0, 10), t(0, 11), 30, "plain"),
    ev("gcal-002", 20, "Design review", t(0, 11), t(0, 12), 12, "back-to-back with gcal-001"),
    ev("gcal-003", 21, "Studio crit", t(1, 14), t(1, 16), 20, "plain"),
    ev("gcal-004", 21, "Double-booked crit", t(1, 15), t(1, 17), 20, "overlaps gcal-003"),
    ev("gcal-005", null, "Room we do not have", t(2, 9), t(2, 10), 5, "unknown room"),
    ev("gcal-006", 24, "Backwards event", t(2, 12), t(2, 11), 5, "end before start"),
    ev("gcal-007", 24, "Zero length", t(2, 13), t(2, 13), 5, "end equals start"),
    ev("gcal-008", 24, "Band rehearsal", t(3, 18), t(3, 20), 8, "plain"),
    ev("gcal-009", 24, "Band rehearsal (dup)", t(3, 19), t(3, 21), 8, "overlaps gcal-008"),
    ev("gcal-010", 25, "Green room hold", t(4, 17), t(4, 19), null, "no expected count"),
  ];
}
