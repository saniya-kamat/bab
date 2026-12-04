// Bridges the zod `Reservation` output (backend/src/schemas/reservation.schema.ts) to the normalizer.
//  - Conflict checks use the HOLD window (holdStart..holdEnd, which includes setup and teardown),
//    as the schema comments require.
//  - One reservation can cover several spaces, so it becomes one input per space.
//  - externalId is `${reservation id}:${space id}`; it becomes bookings.source_id, and the table is
//    unique on (source, source_id, room_id), so re-running an import never creates duplicates.
import type { ReservationT } from "../schemas/reservation.schema.ts";
import type { ReservationInput } from "./normalizeReservations.ts";

export function fromReservation(
  r: ReservationT,
  roomIdBySpaceId: ReadonlyMap<number, string>,
): ReservationInput[] {
  return r.spaces.map((s) => ({
    externalId: `${r.id}:${s.spaceId}`,
    roomId: roomIdBySpaceId.get(s.spaceId) ?? null,
    title: r.eventTitle ?? r.eventName,
    start: r.holdStart,
    end: r.holdEnd,
    expectedCount: r.expectedCount ?? null,
  }));
}

export const fromReservations = (
  list: ReservationT[],
  roomIdBySpaceId: ReadonlyMap<number, string>,
): ReservationInput[] => list.flatMap((r) => fromReservation(r, roomIdBySpaceId));
