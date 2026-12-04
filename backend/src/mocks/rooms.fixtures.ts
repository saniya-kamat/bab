// Invented rooms and buildings for development and tests. Nothing here is real Brown data.
// This file is the single source of truth: scripts/gen-mock-rooms-sql.ts turns it into SQL.

export type ApprovalPolicy = "single_approver" | "auto_approve";
export type UserRole = "student" | "org_leader" | "faculty_staff" | "admin";
export type BookingSystem = "25live" | "gcal" | "form" | "other";

export interface MockBuilding {
  id: string;
  name: string;
  lat: number;
  lng: number;
  campus_area: string;
}

export interface MockRoom {
  id: string;
  building_id: string;
  name: string;
  formal_name: string | null;
  capacity: number;
  accessible: boolean;
  equipment: string[];
  approval_policy: ApprovalPolicy;
  allowed_roles: UserRole[];
  r25_space_id: number | null;
  booking_system: BookingSystem;
  official_booking_url: string | null;
  /** DB column on_kass_live (legacy name for 'bookable on B@B'). false = request_booking rejects it. */
  on_kass_live: boolean;
  /** What this row exists to test. Not written to the database. */
  note?: string;
}

const ALL_ROLES: UserRole[] = ["student", "org_leader", "faculty_staff", "admin"];

// Fixed UUIDs so booking and history fixtures can reference rooms by id.
const bid = (n: number) => `b0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const rid = (n: number) => `a0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const MOCK_BUILDINGS: MockBuilding[] = [
  { id: bid(1), name: "Hartwell Hall",        lat: 41.82610, lng: -71.40310, campus_area: "Main Green" },
  { id: bid(2), name: "Linden Commons",       lat: 41.82680, lng: -71.40190, campus_area: "Main Green" },
  { id: bid(3), name: "Okafor Science Center",lat: 41.82440, lng: -71.40480, campus_area: "College Hill" },
  { id: bid(4), name: "Pemberton Library",    lat: 41.82570, lng: -71.40420, campus_area: "College Hill" },
  { id: bid(5), name: "Quill Studio Arts",    lat: 41.82790, lng: -71.40050, campus_area: "Arts Corridor" },
  { id: bid(6), name: "Rennick Engineering",  lat: 41.82350, lng: -71.40150, campus_area: "Engineering Quad" },
  { id: bid(7), name: "Saltmarsh Center",     lat: 41.82900, lng: -71.40380, campus_area: "Arts Corridor" },
];

const room = (
  n: number,
  building: number,
  name: string,
  capacity: number,
  equipment: string[],
  extra: Partial<MockRoom> = {},
): MockRoom => ({
  id: rid(n),
  building_id: bid(building),
  name,
  formal_name: null,
  capacity,
  accessible: true,
  equipment,
  approval_policy: "single_approver",
  allowed_roles: ALL_ROLES,
  r25_space_id: null,
  booking_system: "other",
  official_booking_url: null,
  on_kass_live: true,
  ...extra,
});

export const MOCK_ROOMS: MockRoom[] = [
  // Hartwell Hall: general classrooms and seminar rooms
  room(1, 1, "101", 30, ["projector", "whiteboard"]),
  room(2, 1, "102", 12, ["whiteboard", "video_conf"], { formal_name: "Hartwell Seminar Room" }),
  room(3, 1, "210", 60, ["projector", "whiteboard", "microphone"]),
  room(4, 1, "B04", 8, [], { accessible: false, note: "no equipment data, not accessible" }),

  // Linden Commons: student life, easy approvals
  room(5, 2, "Study Room A", 6, ["whiteboard"], { approval_policy: "auto_approve", note: "auto-approve" }),
  room(6, 2, "Study Room B", 6, ["whiteboard"], { approval_policy: "auto_approve" }),
  room(7, 2, "Event Hall", 120, ["projector", "microphone", "av_cart"], { formal_name: "Linden Event Hall" }),
  room(8, 2, "Org Office 3", 10, ["whiteboard"], { allowed_roles: ["org_leader", "admin"], note: "role-restricted" }),

  // Okafor Science Center: labs and lecture halls
  room(9,  3, "L100", 150, ["projector", "microphone", "document_camera"], { formal_name: "Okafor Lecture Hall" }),
  room(10, 3, "221", 24, ["projector", "lab_bench"]),
  room(11, 3, "222", 24, ["projector", "lab_bench"]),
  room(12, 3, "305", 16, ["video_conf", "whiteboard"], { allowed_roles: ["faculty_staff", "admin"], note: "faculty/staff only" }),

  // Pemberton Library: small study spaces
  room(13, 4, "Study Pod 1", 4, ["whiteboard"], { approval_policy: "auto_approve", note: "4-person minimum case" }),
  room(14, 4, "Study Pod 2", 4, [], { approval_policy: "auto_approve" }),
  room(15, 4, "Group Study 2F", 10, ["whiteboard", "monitor"]),
  room(16, 4, "Media Lab", 14, ["monitor", "video_conf", "recording_booth"]),

  // Quill Studio Arts
  room(17, 5, "Studio 1", 20, ["piano", "mirrors"], { accessible: false }),
  room(18, 5, "Studio 2", 20, ["mirrors", "sound_system"]),
  room(19, 5, "Gallery", 80, ["projector", "sound_system"], {
    booking_system: "form",
    official_booking_url: "https://example.edu/quill-gallery-request",
    on_kass_live: false,
    note: "not on B@B: requests go through an external form",
  }),

  // Rennick Engineering
  room(20, 6, "150", 40, ["projector", "whiteboard"]),
  room(21, 6, "Design Studio", 30, ["whiteboard", "monitor", "3d_printer"]),
  room(22, 6, "Conf Room 4", 12, ["video_conf", "whiteboard"], {
    booking_system: "25live",
    r25_space_id: 900022,
    official_booking_url: "https://example.edu/25live/rennick-conf-4",
    on_kass_live: false,
    note: "not on B@B: still booked in 25Live",
  }),

  // Saltmarsh Center: big venues
  room(23, 7, "Main Auditorium", 400, ["projector", "microphone", "sound_system", "stage_lighting"], {
    formal_name: "Saltmarsh Auditorium",
    note: "400-person maximum case",
  }),
  room(24, 7, "Rehearsal Room", 35, ["piano", "sound_system"]),
  room(25, 7, "Green Room", 15, [], { note: "no equipment data" }),
];
