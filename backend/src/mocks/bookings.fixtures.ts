// Invented users and bookings for development and tests. All fake.
// Times are relative to the Monday of the week the seed is loaded (America/New_York),
// so the data always looks current. Source of truth for scripts/gen-mock-bookings-sql.ts.
import { MOCK_ROOMS } from "./rooms.fixtures.ts";
import type { UserRole } from "./rooms.fixtures.ts";

export interface MockUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
}

export type MockBookingStatus = "pending" | "approved" | "rejected";

export interface MockBooking {
  id: string;
  room_number: number; // 1-based index into MOCK_ROOMS, same numbering as rooms.fixtures.ts
  user: number; // 1-based index into MOCK_USERS
  title: string;
  expected_count: number | null;
  /** weeks from this week's Monday (negative = past) */
  week: number;
  /** 0 = Monday ... 6 = Sunday */
  dow: number;
  start: [number, number]; // [hour, minute]
  end: [number, number];
  status: MockBookingStatus;
  source?: "kass" | "gcal";
  /** What this row exists to test. Not written to the database. */
  note?: string;
}

const uid = (n: number) => `c0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const bkid = (n: number) => `d0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const MOCK_USERS: MockUser[] = [
  { id: uid(1), email: "mock.student1@brown.edu", full_name: "Avery Student", role: "student" },
  { id: uid(2), email: "mock.student2@brown.edu", full_name: "Blake Student", role: "student" },
  { id: uid(3), email: "mock.student3@brown.edu", full_name: "Casey Student", role: "student" },
  { id: uid(4), email: "mock.student4@brown.edu", full_name: "Devon Student", role: "student" },
  { id: uid(5), email: "mock.orgleader@brown.edu", full_name: "Emery OrgLeader", role: "org_leader" },
  { id: uid(6), email: "mock.faculty@brown.edu", full_name: "Finley Faculty", role: "faculty_staff" },
  { id: uid(7), email: "mock.admin@brown.edu", full_name: "Gray Admin", role: "admin" },
];

/** Rooms the mock faculty user approves (room numbers as in rooms.fixtures.ts). Single-approver rooms only. */
export const MOCK_APPROVER_ROOMS = [3, 7, 9, 20, 23, 24];

let n = 0;
const b = (
  room_number: number, user: number, title: string, expected_count: number | null,
  week: number, dow: number, start: [number, number], end: [number, number],
  status: MockBookingStatus, extra: Partial<MockBooking> = {},
): MockBooking => ({
  id: bkid(++n), room_number, user, title, expected_count, week, dow, start, end, status, ...extra,
});

export const MOCK_BOOKINGS: MockBooking[] = [
  // Recurring weekly series (one row per occurrence): Hartwell 101, Tuesdays 2:00 to 3:30 pm
  ...[-1, 0, 1, 2].map((w) =>
    b(1, 1, "Study group (weekly)", 8, w, 1, [14, 0], [15, 30], "approved", { note: "recurring series" })),

  // Back-to-back: allowed because the range is [start, end). Auto-approve room.
  b(5, 2, "Pair programming", 2, 1, 2, [10, 0], [11, 0], "approved", { note: "back-to-back 1/3" }),
  b(5, 3, "Interview prep", 2, 1, 2, [11, 0], [12, 0], "approved", { note: "back-to-back 2/3" }),
  b(5, 4, "Thesis meeting", 3, 1, 2, [12, 0], [13, 0], "approved", { note: "back-to-back 3/3" }),

  // Pending requests on a single-approver room, plus a rejected one overlapping a pending one.
  // The rejected row is legal because the exclusion constraint only covers pending/approved.
  b(3, 2, "Club info session", 40, 1, 3, [13, 0], [15, 0], "pending"),
  b(3, 3, "Guest talk rehearsal", 25, 1, 4, [9, 0], [10, 0], "pending"),
  b(3, 4, "Overlapping request", 30, 1, 3, [13, 30], [14, 30], "rejected", { note: "rejected overlap" }),

  // Big event, org leader
  b(23, 5, "Spring showcase", 350, 2, 5, [18, 0], [21, 0], "approved", { note: "400-person room" }),
  b(23, 5, "Showcase tech rehearsal", 40, 2, 4, [17, 0], [19, 0], "pending"),

  // Past bookings (last week), faculty
  b(9, 6, "Lecture: intro seminar", 120, -1, 0, [10, 0], [11, 0], "approved", { note: "past" }),
  b(9, 6, "Lecture: intro seminar", 120, -1, 2, [10, 0], [11, 0], "approved", { note: "past" }),

  // Role-restricted room used by the org leader
  ...[0, 1, 2].map((w) =>
    b(8, 5, "Org weekly sync", 6, w, 3, [18, 0], [19, 0], "approved", { note: "role-restricted room" })),

  // Auto-approve study pods, small groups
  b(13, 1, "Quiet study", 2, 0, 0, [9, 0], [11, 0], "approved"),
  b(13, 2, "Quiet study", 3, 0, 1, [9, 0], [11, 0], "approved"),
  b(14, 3, "Problem set", 4, 0, 2, [15, 0], [17, 0], "approved"),

  // Imported-from-GCal source
  b(20, 1, "Imported: dept meeting", 25, 1, 0, [16, 0], [17, 0], "approved", { source: "gcal", note: "source = gcal" }),
];

export const roomIdByNumber = (num: number): string => MOCK_ROOMS[num - 1].id;
