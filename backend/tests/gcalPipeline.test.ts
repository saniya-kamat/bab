import { describe, expect, it } from "vitest";
import { MOCK_GCAL_SPACE_TO_ROOM, makeMockGcalRaw } from "../src/mocks/gcal.raw.fixtures.ts";
import { fromReservations } from "../src/normalize/reservation.adapter.ts";
import { formatSkipLog, normalizeReservations } from "../src/normalize/normalizeReservations.ts";
import { Reservation, type ReservationT } from "../src/schemas/reservation.schema.ts";

const mock = makeMockGcalRaw("2027-01-04");
const parsed = mock.map((m) => ({ id: m.raw.reservation_id, result: Reservation.safeParse(m.raw) }));
const good = parsed.flatMap((p) => (p.result.success ? [p.result.data as ReservationT] : []));
const opts = { requesterId: "importer-user", source: "gcal" as const };

describe("mock GCal reservations through the real zod schema", () => {
  it("all validate except the one planted with an end before its start", () => {
    const failed = parsed.filter((p) => !p.result.success).map((p) => p.id);
    expect(failed).toEqual(["9008"]);
    expect(good).toHaveLength(9);
  });

  it("turns a multi-space reservation into one input per space and uses the hold window", () => {
    const inputs = fromReservations(good, MOCK_GCAL_SPACE_TO_ROOM);
    expect(inputs.filter((i) => i.externalId.startsWith("9005:")).map((i) => i.externalId).sort()).toEqual(["9005:7002", "9005:7003"]);
    const first = inputs.find((i) => i.externalId === "9001:7001")!;
    // event is 10:00 to 11:00 New York, hold adds 15 minutes each side
    expect(first.start.toISOString()).toBe("2027-01-04T14:45:00.000Z");
    expect(first.end.toISOString()).toBe("2027-01-04T16:15:00.000Z");
  });

  it("normalizes: keeps 6 rows, skips overlapping holds, unknown spaces and zero-length holds", () => {
    const { rows, skipped } = normalizeReservations(fromReservations(good, MOCK_GCAL_SPACE_TO_ROOM), opts);
    expect(rows.map((r) => r.source_id).sort()).toEqual(["9001:7001", "9003:7001", "9004:7001", "9005:7002", "9005:7003", "9010:7004"]);
    expect(skipped.map((s) => [s.externalId, s.reason])).toEqual(
      expect.arrayContaining([
        ["9002:7001", "overlaps_earlier_in_batch"],
        ["9006:7002", "overlaps_earlier_in_batch"],
        ["9007:7999", "unknown_room"],
        ["9009:7003", "invalid_range"],
      ]),
    );
    expect(skipped).toHaveLength(4);
    expect(skipped.find((s) => s.externalId === "9002:7001")?.conflictsWith).toBe("9001:7001");
  });

  it("back-to-back holds that only touch are both kept", () => {
    const { rows } = normalizeReservations(fromReservations(good, MOCK_GCAL_SPACE_TO_ROOM), opts);
    expect(rows.filter((r) => r.source_id === "9003:7001" || r.source_id === "9004:7001")).toHaveLength(2);
  });

  it("a missing expected count becomes null, and titles fall back to the event name", () => {
    const { rows } = normalizeReservations(fromReservations(good, MOCK_GCAL_SPACE_TO_ROOM), opts);
    const row = rows.find((r) => r.source_id === "9010:7004")!;
    expect(row.expected_count).toBeNull();
    expect(row.title).toBe("Mock calendar event 9010");
  });

  it("is safe to re-run: the same input gives identical rows and identical source_ids", () => {
    const a = normalizeReservations(fromReservations(good, MOCK_GCAL_SPACE_TO_ROOM), opts);
    const b = normalizeReservations(fromReservations([...good].reverse(), MOCK_GCAL_SPACE_TO_ROOM), opts);
    expect(b).toEqual(a);
    expect(formatSkipLog(a.skipped).join("\n")).not.toMatch(/Mock calendar event/);
  });
});
