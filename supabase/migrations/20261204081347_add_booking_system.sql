-- where each room is *actually* booked, so we can show
-- "not yet on B@B" + a link to the real booking page

-- fixed list of allowed values. db rejects anything else (typos like '25Live' get blocked)
create type booking_system as enum ('25live', 'gcal', 'form', 'other');

alter table rooms
  -- every room needs one. existing rooms start as 'other' till the importer fills in the real one
  add column booking_system booking_system not null default 'other',
  -- link to the official booking page. can be empty, but if filled it must be https
  add column official_booking_url text
    check (official_booking_url is null or official_booking_url like 'https://%');