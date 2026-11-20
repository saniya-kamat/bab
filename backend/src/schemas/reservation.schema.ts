import { z } from "zod";

/**
 * Zod schemas for 25Live `reservations.xml` responses.
 *
 * Expected parser setup (fast-xml-parser):
 *   new XMLParser({ removeNSPrefix: true, ignoreAttributes: true, parseTagValue: false })
 * That gives: no "r25:" prefixes, no xl:href attributes, every value a string,
 * and empty tags (<r25:event_title/>) as "". The schema still tolerates numbers.
 */

// ---------- helpers for XML-flavored JSON ----------

/** "" / null -> undefined, otherwise validate with `inner`. */
const blank = <T extends z.ZodTypeAny>(inner: T) =>
  z.preprocess((v) => (v === "" || v === null ? undefined : v), inner.optional());

const str = z.union([z.string().min(1), z.number()]).transform(String);
const int = z
  .union([z.string().regex(/^-?\d+$/, "expected integer"), z.number().int()])
  .transform(Number);
const dt = z.string().datetime({ offset: true }); // e.g. 2026-11-24T07:00:00-05:00
const flag = z.string().transform((v) => v === "T"); // 25Live uses "T"/"F"

/** XML parsers return an object for 1 child, an array for 2+, "" for 0. */
const oneOrMany = <T extends z.ZodTypeAny>(item: T) =>
  z.preprocess(
    (v) => (v === undefined || v === "" ? [] : Array.isArray(v) ? v : [v]),
    z.array(item),
  );

// ---------- raw (wire-shaped) schemas ----------

export const RawSpaceReservation = z.object({
  space_id: int,
  space_name: str,
  formal_name: blank(str),
  building_name: blank(str),
  actual_count: blank(int),
  layout_id: blank(int),
  layout_name: blank(str),
  default_layout_capacity: blank(int),
  selected_layout_capacity: blank(int),
  shared: blank(flag),
  space_instruction_id: blank(int),
  space_instructions: blank(str),
  space_status: str, // seen: "ASSIGNED"; other values unverified, so kept as string
});

export const RawReservation = z
  .object({
    reservation_id: int,
    reservation_state: int,
    reservation_state_name: str, // seen: "Standard"
    reservation_start_dt: dt,
    pre_event_dt: dt,
    event_start_dt: dt,
    event_end_dt: dt,
    post_event_dt: dt,
    event_creation_dt: blank(dt),
    reservation_end_dt: dt,
    event_id: int,
    event_locator: str,
    event_name: str,
    event_title: blank(str),
    event_type_name: blank(str),
    event_type_class: blank(str),
    organization_id: blank(int),
    organization_name: blank(str),
    profile_id: blank(int),
    profile_name: blank(str),
    profile_description: blank(str),
    expected_count: blank(int),
    registered_count: blank(int),
    registration_url: blank(str),
    registration_label: blank(str),
    last_mod_user: blank(str), // a username: personal data, dropped on normalize
    last_mod_dt: blank(dt),
    reservation_comment_id: blank(str),
    reservation_comments: blank(str),
    space_reservation: oneOrMany(RawSpaceReservation),
  })
  .refine((r) => new Date(r.event_end_dt) >= new Date(r.event_start_dt), {
    message: "event_end_dt is before event_start_dt",
    path: ["event_end_dt"],
  });

// ---------- normalized (app-facing) shape ----------

export const Reservation = RawReservation.transform((r) => ({
  id: r.reservation_id,
  eventId: r.event_id,
  eventLocator: r.event_locator,
  eventName: r.event_name,
  eventTitle: r.event_title,
  eventType: r.event_type_name,
  organizationId: r.organization_id,
  organizationName: r.organization_name,
  expectedCount: r.expected_count,
  state: { code: r.reservation_state, name: r.reservation_state_name },
  // the booked window people care about:
  start: new Date(r.event_start_dt),
  end: new Date(r.event_end_dt),
  // the full hold, including setup/teardown. Use THIS for conflict checks:
  holdStart: new Date(r.reservation_start_dt),
  holdEnd: new Date(r.reservation_end_dt),
  createdAt: r.event_creation_dt ? new Date(r.event_creation_dt) : undefined,
  spaces: r.space_reservation.map((s) => ({
    spaceId: s.space_id,
    spaceName: s.space_name,
    formalName: s.formal_name,
    capacity: s.selected_layout_capacity ?? s.default_layout_capacity,
    layoutName: s.layout_name,
    shared: s.shared ?? false,
    instructions: s.space_instructions,
    status: s.space_status,
  })),
}));

export const ReservationsResponse = z
  .object({
    reservations: z.preprocess(
      (v) => (v === "" || v === undefined ? {} : v),
      z.object({ reservation: oneOrMany(Reservation) }),
    ),
  })
  .transform((d) => d.reservations.reservation);

export type RawReservationT = z.input<typeof RawReservation>;
export type ReservationT = z.output<typeof Reservation>;
