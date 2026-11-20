import { describe, it, expect } from "vitest";
import { XMLParser } from "fast-xml-parser";
import { RawReservation, ReservationsResponse } from "../../src/schemas/reservation.schema";
import { makeMockReservations, makeRawReservation, EDGE } from "../../src/mocks/reservation.fixtures";
import { toR25Xml } from "../../src/mocks/reservation.toXml";

const parser = new XMLParser({ removeNSPrefix: true, ignoreAttributes: true, parseTagValue: false });
const parseXml = (xml: string) => ReservationsResponse.parse(parser.parse(xml));

describe("25Live reservations schema", () => {
  it("round-trips many mock reservations through XML", () => {
    const out = parseXml(toR25Xml(makeMockReservations(8)));
    expect(out).toHaveLength(8);
    expect(out[0].start).toBeInstanceOf(Date);
    expect(out[0].eventTitle).toBeUndefined(); // empty tag -> undefined
    expect(out[0].spaces[0].capacity).toBe(400);
  });
  it("handles exactly one reservation (parser gives object, not array)", () => {
    expect(parseXml(toR25Xml([makeRawReservation(1)]))).toHaveLength(1);
  });
  it("handles an empty result set", () => {
    expect(parseXml(toR25Xml([]))).toEqual([]);
  });
  it("handles multi-room and no-room events", () => {
    const [multi, none] = parseXml(toR25Xml([EDGE.multiSpace, EDGE.noSpace]));
    expect(multi.spaces).toHaveLength(2);
    expect(none.spaces).toEqual([]);
  });
  it("keeps setup/teardown hold wider than the event", () => {
    const [r] = parseXml(toR25Xml([EDGE.withSetupTeardown]));
    expect(r.holdStart < r.start && r.holdEnd > r.end).toBe(true);
  });
  it("handles overnight and DST fall-back offsets", () => {
    const [a, b] = parseXml(toR25Xml([EDGE.overnight, EDGE.dstFallBack]));
    expect(a.end > a.start).toBe(true);
    expect(b.end.getTime() - b.start.getTime()).toBe(3.5 * 3600_000); // 00:30 EDT -> 03:00 EST
  });
  it("drops the last_mod_user username", () => {
    const [r] = parseXml(toR25Xml([makeRawReservation(2)]));
    expect(JSON.stringify(r)).not.toContain("mock_user");
  });
  it("rejects bad data", () => {
    expect(RawReservation.safeParse(EDGE.endBeforeStart).success).toBe(false);
    expect(RawReservation.safeParse(EDGE.badDate).success).toBe(false);
    expect(RawReservation.safeParse({ ...makeRawReservation(3), reservation_id: "abc" }).success).toBe(false);
  });
  it("emits xl:href links like the real API (and the parser ignores them)", () => {
    const xml = toR25Xml([makeRawReservation(4)]);
    expect(xml).toContain('<r25:reservation xl:href="reservation.xml?rsrv_id=9900004">');
    expect(xml).toContain('<r25:event_id xl:href="event.xml?event_id=500004">500004</r25:event_id>');
    expect(xml).toContain('<r25:space_reservation xl:href="space.xml?space_id=9101">');
    expect(parseXml(xml)[0].eventId).toBe(500004);
  });
});
