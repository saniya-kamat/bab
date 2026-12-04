// Turns reservations (from 25Live or Google Calendar imports) into rows for the bookings table.
// Pure and deterministic: no database, no clock. Overlaps are skipped and reported, never thrown.
//
// Overlap rule matches the database: ranges are [start, end), so back-to-back is fine,
// and only pending/approved rows count (the importer inserts everything as approved).

/** Values of the booking_source enum. "25live" is assumed; check the enum before importing 25Live data. */
export type BookingSource = "kass" | "gcal" | "25live";

export interface ReservationInput {
  /** Stable id from the source system, used in the skip log. */
  externalId: string;
  /** Resolved B@B room id, or null if the source space is not in our rooms table. */
  roomId: string | null;
  title: string | null;
  start: Date;
  end: Date;
  expectedCount: number | null;
}

export interface ExistingBooking {
  roomId: string;
  start: Date;
  end: Date;
}

export interface BookingRow {
  room_id: string;
  requester_id: string;
  title: string | null;
  expected_count: number | null;
  starts_at: string; // ISO 8601, UTC
  ends_at: string;
  status: "approved";
  source: BookingSource;
  /** The source system's own id. bookings is unique on (source, source_id, room_id), so re-importing is safe. */
  source_id: string;
}

export type SkipReason = "unknown_room" | "invalid_range" | "overlaps_existing" | "overlaps_earlier_in_batch";

export interface SkippedReservation {
  externalId: string;
  reason: SkipReason;
  /** externalId of the earlier row it collided with, when applicable. */
  conflictsWith?: string;
}

export interface NormalizeOptions {
  requesterId: string;
  source: BookingSource;
  existing?: ExistingBooking[];
}

export interface NormalizeResult {
  rows: BookingRow[];
  skipped: SkippedReservation[];
}

const overlaps = (aStart: Date, aEnd: Date, bStart: Date, bEnd: Date) =>
  aStart.getTime() < bEnd.getTime() && bStart.getTime() < aEnd.getTime();

export function normalizeReservations(input: ReservationInput[], opts: NormalizeOptions): NormalizeResult {
  const rows: BookingRow[] = [];
  const skipped: SkippedReservation[] = [];

  // accepted intervals per room, seeded with what is already in the database
  const taken = new Map<string, { start: Date; end: Date; id: string | null }[]>();
  for (const e of opts.existing ?? []) {
    const list = taken.get(e.roomId) ?? [];
    list.push({ start: e.start, end: e.end, id: null });
    taken.set(e.roomId, list);
  }

  // deterministic order: earliest start first, then id, so reruns give identical output
  const ordered = [...input].sort(
    (a, b) => a.start.getTime() - b.start.getTime() || a.externalId.localeCompare(b.externalId),
  );

  for (const r of ordered) {
    if (r.roomId === null) {
      skipped.push({ externalId: r.externalId, reason: "unknown_room" });
      continue;
    }
    if (!(r.end.getTime() > r.start.getTime())) {
      skipped.push({ externalId: r.externalId, reason: "invalid_range" });
      continue;
    }
    const list = taken.get(r.roomId) ?? [];
    const clash = list.find((t) => overlaps(r.start, r.end, t.start, t.end));
    if (clash) {
      skipped.push(
        clash.id === null
          ? { externalId: r.externalId, reason: "overlaps_existing" }
          : { externalId: r.externalId, reason: "overlaps_earlier_in_batch", conflictsWith: clash.id },
      );
      continue;
    }
    list.push({ start: r.start, end: r.end, id: r.externalId });
    taken.set(r.roomId, list);
    rows.push({
      room_id: r.roomId,
      requester_id: opts.requesterId,
      title: r.title,
      expected_count: r.expectedCount,
      starts_at: r.start.toISOString(),
      ends_at: r.end.toISOString(),
      status: "approved",
      source: opts.source,
      source_id: r.externalId,
    });
  }
  return { rows, skipped };
}

/** One line per skip, safe to print: ids and reasons only, no titles or names. */
export const formatSkipLog = (skipped: SkippedReservation[]): string[] =>
  skipped.map((s) => `skipped ${s.externalId}: ${s.reason}${s.conflictsWith ? ` (with ${s.conflictsWith})` : ""}`);
