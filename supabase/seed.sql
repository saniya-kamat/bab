-- Fake data only. Matches the mock spaces in the TS fixtures (r25_space_id 9101-9104).
insert into buildings (id, name, lat, lng, campus_area) values
  ('00000000-0000-0000-0000-0000000000b1', 'Mock Hall',            41.8270, -71.4030, 'Mock East'),
  ('00000000-0000-0000-0000-0000000000b2', 'Fake Science Center',  41.8255, -71.3995, 'Mock West');

insert into rooms (building_id, name, formal_name, capacity, accessible, equipment, approval_policy, on_kass_live, r25_space_id) values
  ('00000000-0000-0000-0000-0000000000b1', 'MOCK AUD', 'Mock Hall Auditorium',     400, true,  '{projector}',              'single_approver', true,  9101),
  ('00000000-0000-0000-0000-0000000000b1', 'MOCK 101', 'Mock Building Room 101',    30, true,  '{projector,whiteboard}',   'auto_approve',    true,  9102),
  ('00000000-0000-0000-0000-0000000000b1', 'MOCK 214', 'Mock Building Room 214',    12, false, '{whiteboard}',             'auto_approve',    true,  9103),
  ('00000000-0000-0000-0000-0000000000b2', 'FAKE LAB', 'Fake Science Center Lab',   24, true,  '{projector}',              'single_approver', false, 9104);