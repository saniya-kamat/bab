import { describe, expect, it } from "vitest";
import { makeMockGcalReservations } from "../src/mocks/gcal.fixtures.ts";
import { formatSkipLog, normalizeReservations } from "../src/normalize/normalizeReservations.ts";
import { MOCK_ROOMS } from "../src/mocks/rooms.fixtures.ts";

const monday = new Date("2027-01-04T05:00:00Z"); // a Monday, midnight New York
const opts = { requesterId: "importer-user", source: "gcal" as const };

describe("normalizeReservations", () => {
  const events = makeMockGcalReservations(monday);

  it("keeps good rows, including back-to-back, and skips the planted bad ones", () => {
    const { rows, skipped } = normalizeReservations(events, opts);
    const kept = rows.map((r) => r.title);
    expect(kept).toContain("Dept seminar");
    expect(kept).toContain("Design review"); // back-to-back is allowed
    expect(kept).toContain("Studio crit");
    expect(kept).not.toContain("Double-booked crit");
    expect(skipped.map((s) => [s.externalId, s.reason])).toEqual(
      expect.arrayContaining([
        ["gcal-004", "overlaps_earlier_in_batch"],
        ["gcal-005", "unknown_room"],
        ["gcal-006", "invalid_range"],
        ["gcal-007", "invalid_range"],
        ["gcal-009", "overlaps_earlier_in_batch"],
      ]),
    );
    expect(rows).toHaveLength(events.length - 5);
  });

  it("names which earlier row an overlap collided with", () => {
    const { skipped } = normalizeReservations(events, opts);
    expect(skipped.find((s) => s.externalId === "gcal-004")?.conflictsWith).toBe("gcal-003");
  });

  it("skips rows that overlap bookings already in the database", () => {
    const room20 = MOCK_ROOMS[19].id;
    const { rows, skipped } = normalizeReservations(events, {
      ...opts,
      existing: [{ roomId: room20, start: new Date(monday.getTime() + 10.5 * 3600_000), end: new Date(monday.getTime() + 11.5 * 3600_000) }],
    });
    expect(skipped.filter((s) => s.reason === "overlaps_existing").map((s) => s.externalId).sort()).toEqual(["gcal-001", "gcal-002"]);
    expect(rows.some((r) => r.title === "Dept seminar")).toBe(false);
  });

  it("is deterministic regardless of input order", () => {
    const a = normalizeReservations(events, opts);
    const b = normalizeReservations([...events].reverse(), opts);
    expect(b).toEqual(a);
  });

  it("writes UTC ISO strings, approved status and the requested source", () => {
    const { rows } = normalizeReservations(events, opts);
    expect(rows[0]).toMatchObject({ status: "approved", source: "gcal", requester_id: "importer-user", source_id: "gcal-001" });
    expect(rows[0].starts_at).toBe(monday.toISOString().replace("05:00", "15:00"));
  });

  it("gives every kept row a unique source_id matching its external id", () => {
    const { rows } = normalizeReservations(events, opts);
    expect(new Set(rows.map((r) => r.source_id)).size).toBe(rows.length);
    expect(rows.map((r) => r.source_id).sort()).toEqual(["gcal-001", "gcal-002", "gcal-003", "gcal-008", "gcal-010"]);
  });

  it("log lines contain ids and reasons only", () => {
    const lines = formatSkipLog(normalizeReservations(events, opts).skipped);
    expect(lines).toContain("skipped gcal-004: overlaps_earlier_in_batch (with gcal-003)");
    expect(lines.join("\n")).not.toMatch(/crit|seminar|rehearsal/i);
  });
});
