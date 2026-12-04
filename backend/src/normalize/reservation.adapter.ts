// The only file that knows the field names of the zod `Reservation` type
// (backend/src/schemas/reservation.schema.ts). If the names below don't match your schema,
// `npx tsc --noEmit` will point at the exact lines to change. Nothing else needs to move.
import type { ReservationInput } from "./normalizeReservations.ts";

/** Minimal structural view of the normalized Reservation. Adjust to match the schema. */
export interface ReservationLike {
  reservation_id: number | string;
  space_id: number | null; // 25Live space id, matches rooms.r25_space_id
  event_name: string | null;
  reservation_start: Date; // hold window, used for conflict checks
  reservation_end: Date;
  expected_count: number | null;
}

export function fromReservation(
  r: ReservationLike,
  roomIdBySpaceId: ReadonlyMap<number, string>,
): ReservationInput {
  return {
    externalId: String(r.reservation_id),
    roomId: r.space_id === null ? null : (roomIdBySpaceId.get(r.space_id) ?? null),
    title: r.event_name,
    start: r.reservation_start,
    end: r.reservation_end,
    expectedCount: r.expected_count,
  };
}
