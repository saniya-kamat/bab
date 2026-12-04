-- Fake data only. Matches the mock spaces in the TS fixtures (r25_space_id 9101-9104).
insert into buildings (id, name, lat, lng, campus_area) values
  ('00000000-0000-0000-0000-0000000000b1', 'Mock Hall',            41.8270, -71.4030, 'Mock East'),
  ('00000000-0000-0000-0000-0000000000b2', 'Fake Science Center',  41.8255, -71.3995, 'Mock West');

insert into rooms (building_id, name, formal_name, capacity, accessible, equipment, approval_policy, on_kass_live, r25_space_id) values
  ('00000000-0000-0000-0000-0000000000b1', 'MOCK AUD', 'Mock Hall Auditorium',     400, true,  '{projector}',              'single_approver', true,  9101),
  ('00000000-0000-0000-0000-0000000000b1', 'MOCK 101', 'Mock Building Room 101',    30, true,  '{projector,whiteboard}',   'auto_approve',    true,  9102),
  ('00000000-0000-0000-0000-0000000000b1', 'MOCK 214', 'Mock Building Room 214',    12, false, '{whiteboard}',             'auto_approve',    true,  9103),
  ('00000000-0000-0000-0000-0000000000b2', 'FAKE LAB', 'Fake Science Center Lab',   24, true,  '{projector}',              'single_approver', false, 9104);

-- give the mock rooms a booking system so the "not on B@B" badge has something to show
update rooms set booking_system = '25live' where name in ('MOCK AUD', 'MOCK 101'); -- pretend these are 25Live rooms
update rooms set booking_system = 'gcal'   where name = 'MOCK 214';                -- pretend this one's a GCal room

-- FAKE LAB is our "not on B@B" edge case: booked through a dept form, so it gets a link out
update rooms
  set booking_system = 'form',
      official_booking_url = 'https://example.com/fake-lab-booking-form' -- example.com = safe fake link
  where name = 'FAKE LAB';