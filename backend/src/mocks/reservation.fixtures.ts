import type { RawReservationT } from "../schemas/reservation.schema";

/** All values below are invented. Nothing is derived from real 25Live data. */

const ORGS = [
  [9001, "Mock Chess Society"],
  [9002, "Mock Dept. of Nonexistent Studies"],
  [9003, "Mock A Cappella Group"],
  [9004, "Mock Robotics Club"],
] as const;
const EVENT_NAMES = ["Weekly meeting", "Rehearsal", "Guest lecture", "Study session", "Workshop", "Info session"];
const EVENT_TYPES = ["Meeting", "Rehearsal", "Lecture", "Workshop / Training", "Study Session"];

export const MOCK_SPACES = [
  { id: 9101, name: "MOCK AUD", formal: "Mock Hall Auditorium", cap: 400 },
  { id: 9102, name: "MOCK 101", formal: "Mock Building Room 101", cap: 30 },
  { id: 9103, name: "MOCK 214", formal: "Mock Building Room 214", cap: 12 },
  { id: 9104, name: "FAKE LAB", formal: "Fake Science Center Lab", cap: 24 },
] as const;

const pad = (n: number) => String(n).padStart(2, "0");
/** local ISO string with explicit offset, e.g. 2026-11-24T07:00:00-05:00 */
export const iso = (date: string, hour: number, min = 0, offset = "-05:00") =>
  `${date}T${pad(hour)}:${pad(min)}:00${offset}`;

export function makeRawReservation(
  i: number,
  date = "2026-11-24",
  overrides: Partial<RawReservationT> = {},
): RawReservationT {
  const startH = 8 + (i % 10);
  const [orgId, orgName] = ORGS[i % ORGS.length];
  const sp = MOCK_SPACES[i % MOCK_SPACES.length];
  return {
    reservation_id: String(9900000 + i),
    reservation_state: "1",
    reservation_state_name: "Standard",
    reservation_start_dt: iso(date, startH),
    pre_event_dt: iso(date, startH),
    event_start_dt: iso(date, startH),
    event_end_dt: iso(date, startH + 1),
    post_event_dt: iso(date, startH + 1),
    event_creation_dt: "2026-09-01T12:00:00-04:00",
    reservation_end_dt: iso(date, startH + 1),
    event_id: String(500000 + i),
    event_locator: `2026-MOCK${pad(i)}`,
    event_name: `${EVENT_NAMES[i % EVENT_NAMES.length]} (mock ${i})`,
    event_title: "",
    event_type_name: EVENT_TYPES[i % EVENT_TYPES.length],
    event_type_class: "",
    organization_id: String(orgId),
    organization_name: orgName,
    profile_id: String(800000 + i),
    profile_name: `Rsrv_${800000 + i}`,
    profile_description: "",
    expected_count: String(5 + ((i * 7) % Math.max(sp.cap - 5, 1))),
    registered_count: "",
    registration_url: "",
    registration_label: "",
    last_mod_user: "mock_user",
    last_mod_dt: "2026-09-01T12:05:00-04:00",
    reservation_comment_id: "",
    reservation_comments: "",
    space_reservation: [
      {
        space_id: String(sp.id),
        space_name: sp.name,
        formal_name: sp.formal,
        building_name: "",
        actual_count: "",
        layout_id: "1",
        layout_name: "As Is",
        default_layout_capacity: String(sp.cap),
        selected_layout_capacity: String(sp.cap),
        shared: "F",
        space_instruction_id: "",
        space_instructions: "",
        space_status: "ASSIGNED",
      },
    ],
    ...overrides,
  };
}

export const makeMockReservations = (n = 8, date = "2026-11-24") =>
  Array.from({ length: n }, (_, i) => makeRawReservation(i, date));

// ---- edge-case fixtures (the shapes that break naive parsers) ----
export const EDGE = {
  /** setup + teardown padding: hold is wider than the event */
  withSetupTeardown: makeRawReservation(50, "2026-11-24", {
    reservation_start_dt: iso("2026-11-24", 13),
    pre_event_dt: iso("2026-11-24", 13),
    event_start_dt: iso("2026-11-24", 14),
    event_end_dt: iso("2026-11-24", 16),
    post_event_dt: iso("2026-11-24", 16, 30),
    reservation_end_dt: iso("2026-11-24", 16, 30),
  }),
  /** one event in two rooms: space_reservation arrives as an array */
  multiSpace: (() => {
    const r = makeRawReservation(51);
    const second = makeRawReservation(52).space_reservation as any[];
    return { ...r, space_reservation: [...(r.space_reservation as any[]), ...second] };
  })(),
  /** virtual/no-room event */
  noSpace: makeRawReservation(53, "2026-11-24", { space_reservation: "" as any }),
  /** crosses midnight */
  overnight: makeRawReservation(54, "2026-11-24", {
    event_start_dt: iso("2026-11-24", 23),
    event_end_dt: iso("2026-11-25", 1),
    reservation_start_dt: iso("2026-11-24", 23),
    pre_event_dt: iso("2026-11-24", 23),
    post_event_dt: iso("2026-11-25", 1),
    reservation_end_dt: iso("2026-11-25", 1),
  }),
  /** DST boundary: Nov 1 2026 is the fall-back day, so offsets differ within a day */
  dstFallBack: makeRawReservation(55, "2026-11-01", {
    event_start_dt: "2026-11-01T00:30:00-04:00",
    event_end_dt: "2026-11-01T03:00:00-05:00",
    reservation_start_dt: "2026-11-01T00:30:00-04:00",
    pre_event_dt: "2026-11-01T00:30:00-04:00",
    post_event_dt: "2026-11-01T03:00:00-05:00",
    reservation_end_dt: "2026-11-01T03:00:00-05:00",
  }),
  /** SHOULD FAIL validation */
  endBeforeStart: makeRawReservation(60, "2026-11-24", {
    event_start_dt: iso("2026-11-24", 10),
    event_end_dt: iso("2026-11-24", 9),
  }),
  /** SHOULD FAIL validation */
  badDate: makeRawReservation(61, "2026-11-24", { event_start_dt: "11/24/2026 7am" }),
} as const;