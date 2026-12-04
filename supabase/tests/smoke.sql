-- =============================================================================
-- KASS Live smoke test: conflicts, approvals, RLS, signup rules
-- =============================================================================
-- Run on a FRESH LOCAL database only (never the shared project):
--   npx supabase start
--   npx supabase db reset            (applies migrations + seed.sql locally)
--   docker exec -i supabase_db_bab psql -U postgres < supabase/tests/smoke.sql
-- Output: one "PASS : ..." or "FAIL : ..." line per check. Any FAIL = regression.
-- Not re-runnable on the same database (it creates fixed test users).
-- =============================================================================

\set ON_ERROR_STOP off

-- ---------- helpers (temporary, vanish when the session ends) ----------

-- Logs PASS/FAIL for a boolean condition.
create or replace function pg_temp.expect(label text, ok boolean)
returns void language plpgsql as $$
begin
  raise notice '% : %', case when ok then 'PASS' else 'FAIL' end, label;
end $$;

-- Logs PASS if the statement raises an error, FAIL if it succeeds.
create or replace function pg_temp.fails(label text, stmt text)
returns void language plpgsql as $$
begin
  execute stmt;
  raise notice 'FAIL : % (should have errored)', label;
exception when others then
  raise notice 'PASS : % [%]', label, sqlstate;
end $$;

-- Pretends to be a signed-in user (same effect as a Supabase login).
create or replace function pg_temp.as_user(u uuid)
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', u::text, false);
end $$;

-- Looks up a seed room by name.
create or replace function pg_temp.room(n text)
returns uuid language sql as $$
  select id from rooms where name = n
$$;

-- Base time for test bookings: top of the hour, two days from now.
create or replace function pg_temp.t0()
returns timestamptz language sql as $$
  select date_trunc('hour', now()) + interval '2 days'
$$;

-- ---------- setup: users, roles, approver ----------

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000a001', 'sam@brown.edu'),  -- student
  ('00000000-0000-0000-0000-00000000a002', 'pat@brown.edu'),  -- approver
  ('00000000-0000-0000-0000-00000000a003', 'ada@brown.edu');  -- admin

-- Signup rules
select pg_temp.fails(
  'non-brown email rejected at signup',
  $$insert into auth.users (id, email) values (gen_random_uuid(), 'x@gmail.com')$$
);
select pg_temp.fails(
  'lookalike domain rejected',
  $$insert into auth.users (id, email) values (gen_random_uuid(), 'x@notbrown.edu')$$
);

-- booking_system + url rules (task 2)
-- typo'd booking system should get rejected by the enum
select pg_temp.fails('unknown booking_system rejected',
  $$update rooms set booking_system = '25Live' where name = 'MOCK 101'$$);
-- non-https link should get rejected by the check constraint
select pg_temp.fails('non-https booking url rejected',
  $$update rooms set official_booking_url = 'http://example.com' where name = 'MOCK 101'$$);
-- unknown capacity (null) is allowed now, but 0 still isn't
update rooms set capacity = null where name = 'MOCK 214';  -- would error if null weren't allowed
select pg_temp.expect('room with unknown capacity can be stored',
  (select capacity is null from rooms where name = 'MOCK 214'));
select pg_temp.fails('capacity 0 still rejected',
  $$update rooms set capacity = 0 where name = 'MOCK 101'$$);
-- seed should've set FAKE LAB up as the "not on B@B" form room
select pg_temp.expect('seed sets booking system for off-platform room',
  (select booking_system = 'form' and official_booking_url is not null
   from rooms where name = 'FAKE LAB'));

update profiles set role = 'admin' where email = 'ada@brown.edu';

insert into room_approvers (room_id, user_id)
values (pg_temp.room('MOCK AUD'), '00000000-0000-0000-0000-00000000a002');

-- ---------- signed-out visitor (task 3) ----------
set role anon;  -- pretend to be someone not logged in

-- each of these should error out with "permission denied"
select pg_temp.fails('signed-out cannot read rooms',       $$select * from rooms$$);
select pg_temp.fails('signed-out cannot read buildings',   $$select * from buildings$$);
select pg_temp.fails('signed-out cannot read busy blocks', $$select * from room_busy_blocks$$);
select pg_temp.fails('signed-out cannot call search_rooms', $$select * from search_rooms()$$);
select pg_temp.fails('signed-out cannot call approver_queue', $$select * from approver_queue()$$);  -- task 4
select pg_temp.fails('signed-out cannot call cobooking_pairs', $$select * from cobooking_pairs()$$); -- task 9

reset role;  -- back to admin so the setup below still works

-- Switch to the same role the app uses, so RLS applies from here on.
set role authenticated;

-- ---------- student: booking rules ----------

select pg_temp.as_user('00000000-0000-0000-0000-00000000a001');

select pg_temp.expect(
  'auto-approve room approves immediately',
  (select status from request_booking(
     pg_temp.room('MOCK 101'), pg_temp.t0(), pg_temp.t0() + interval '1 hour')) = 'approved'
);
select pg_temp.expect(
  'approval room goes pending',
  (select status from request_booking(
     pg_temp.room('MOCK AUD'), pg_temp.t0(), pg_temp.t0() + interval '1 hour')) = 'pending'
);

-- Overlap cases (all against the pending MOCK AUD booking above)
select pg_temp.fails('exact overlap blocked', $$
  select request_booking(pg_temp.room('MOCK AUD'),
         pg_temp.t0(), pg_temp.t0() + interval '1 hour')$$);
select pg_temp.fails('partial overlap blocked', $$
  select request_booking(pg_temp.room('MOCK AUD'),
         pg_temp.t0() + interval '30 min', pg_temp.t0() + interval '90 min')$$);
select pg_temp.fails('containing overlap blocked', $$
  select request_booking(pg_temp.room('MOCK AUD'),
         pg_temp.t0() - interval '1 hour', pg_temp.t0() + interval '3 hours')$$);

select pg_temp.expect(
  'back-to-back allowed',
  (select status from request_booking(
     pg_temp.room('MOCK AUD'),
     pg_temp.t0() + interval '1 hour', pg_temp.t0() + interval '2 hours')) = 'pending'
);

-- Bad input
select pg_temp.fails('past booking blocked', $$
  select request_booking(pg_temp.room('MOCK AUD'),
         now() - interval '3 hours', now() - interval '2 hours')$$);
select pg_temp.fails('end before start blocked', $$
  select request_booking(pg_temp.room('MOCK AUD'),
         pg_temp.t0() + interval '5 hours', pg_temp.t0() + interval '4 hours')$$);

-- not-on-B@B room (task 4): FAKE LAB has on_kass_live = false, so booking it should error
select pg_temp.fails('room not on B@B cannot be booked', $$
  select request_booking(pg_temp.room('FAKE LAB'),
         pg_temp.t0(), pg_temp.t0() + interval '1 hour')$$);

-- ---------- student: permissions and visibility ----------

-- students aren't approvers, so the queue should come back empty (no peeking at other requesters)
select pg_temp.expect('student approver_queue is empty',
  (select count(*) from approver_queue()) = 0);

select pg_temp.fails('direct insert into bookings denied', $$
  insert into bookings (room_id, requester_id, starts_at, ends_at)
  values (pg_temp.room('MOCK AUD'), auth.uid(),
          now() + interval '9 days', now() + interval '9 days 1 hour')$$);
select pg_temp.fails(
  'self-promotion to admin denied',
  $$update profiles set role = 'admin' where id = auth.uid()$$
);
select pg_temp.fails('non-approver cannot decide', $$
  select decide_booking(id, true) from bookings
  where room_id = pg_temp.room('MOCK AUD') and requester_id = auth.uid() limit 1$$);

select pg_temp.expect('student sees only own bookings',
  (select count(*) from bookings) = 3);
select pg_temp.expect('busy blocks visible (no personal columns)',
  (select count(*) from room_busy_blocks) >= 3);

-- ---------- approver ----------

select pg_temp.as_user('00000000-0000-0000-0000-00000000a002');

select pg_temp.expect('approver sees queue for their room only',
  (select count(*) from bookings) = 2);
-- approver_queue: pat approves MOCK AUD only, so both pending rows are MOCK AUD and show who asked
select pg_temp.expect('approver_queue shows their pending requests with requester email',
  (select count(*) = 2 and bool_and(room_name = 'MOCK AUD' and requester_email = 'sam@brown.edu')
   from approver_queue()));
select pg_temp.expect(
  'approver rejects pending request',
  (select status from decide_booking(
     (select id from bookings where status = 'pending' order by starts_at limit 1),
     false, 'room unavailable')) = 'rejected'
);
select pg_temp.fails('cannot decide twice', $$
  select decide_booking(id, true) from bookings where status = 'rejected' limit 1$$);

-- ---------- student again: freed slot, cancel, search, audit ----------

select pg_temp.as_user('00000000-0000-0000-0000-00000000a001');

select pg_temp.expect(
  'rejected slot is free again',
  (select status from request_booking(
     pg_temp.room('MOCK AUD'), pg_temp.t0(), pg_temp.t0() + interval '1 hour')) = 'pending'
);
select pg_temp.expect(
  'requester can cancel',
  (select status from cancel_booking(
     (select id from bookings where status = 'pending' order by starts_at limit 1))) = 'cancelled'
);
select pg_temp.expect('search excludes busy room',
  not exists (
    select 1 from search_rooms(pg_temp.t0() + interval '1 hour', pg_temp.t0() + interval '2 hours')
    where name = 'MOCK AUD'));
select pg_temp.expect('search filters by capacity + equipment',
  (select count(*) from search_rooms(null, null, 20, null, '{projector}')) = 3);
-- MOCK 214 has unknown capacity (set above): shows up normally, hidden once you filter by size
select pg_temp.expect('unknown-capacity room shows in unfiltered search',
  exists (select 1 from search_rooms() where name = 'MOCK 214'));
select pg_temp.expect('unknown-capacity room hidden when filtering by capacity',
  not exists (select 1 from search_rooms(null, null, 5) where name = 'MOCK 214'));
select pg_temp.expect('audit log has entries',
  (select count(*) from booking_events) >= 5);
select pg_temp.fails('audit log is read-only',
  $$delete from booking_events$$
);

-- ---------- admin ----------

select pg_temp.as_user('00000000-0000-0000-0000-00000000a003');

select pg_temp.expect('admin sees all bookings',
  (select count(*) from bookings) = 4);
-- admin's queue = every pending booking in the system
select pg_temp.expect('admin approver_queue sees all pending',
  (select count(*) from approver_queue()) = (select count(*) from bookings where status = 'pending'));

-- ---------- co-booking pairs (task 9) ----------
-- put at the very end so the booking counts checked above don't change.
-- all 3 users book MOCK 101 + MOCK 214 (10+ days out, different hours so nothing overlaps)
select pg_temp.as_user('00000000-0000-0000-0000-00000000a001');
select request_booking(pg_temp.room('MOCK 101'), pg_temp.t0() + interval '10 days', pg_temp.t0() + interval '10 days 1 hour');
select request_booking(pg_temp.room('MOCK 214'), pg_temp.t0() + interval '10 days', pg_temp.t0() + interval '10 days 1 hour');
select pg_temp.as_user('00000000-0000-0000-0000-00000000a002');
select request_booking(pg_temp.room('MOCK 101'), pg_temp.t0() + interval '10 days 2 hours', pg_temp.t0() + interval '10 days 3 hours');
select request_booking(pg_temp.room('MOCK 214'), pg_temp.t0() + interval '10 days 2 hours', pg_temp.t0() + interval '10 days 3 hours');
select request_booking(pg_temp.room('MOCK AUD'), pg_temp.t0() + interval '10 days 2 hours', pg_temp.t0() + interval '10 days 3 hours');
select pg_temp.as_user('00000000-0000-0000-0000-00000000a003');
select request_booking(pg_temp.room('MOCK 101'), pg_temp.t0() + interval '10 days 4 hours', pg_temp.t0() + interval '10 days 5 hours');
select request_booking(pg_temp.room('MOCK 214'), pg_temp.t0() + interval '10 days 4 hours', pg_temp.t0() + interval '10 days 5 hours');

-- check as a plain student, not admin
select pg_temp.as_user('00000000-0000-0000-0000-00000000a001');

-- 3 different people booked both 101 and 214 -> pair shows up with count 3
select pg_temp.expect('cobooking pair with 3 users shows up',
  (select user_count from cobooking_pairs()
   where room_id = pg_temp.room('MOCK 101') and other_room_id = pg_temp.room('MOCK 214')) = 3);
-- only sam + pat have both MOCK AUD and MOCK 101 -> under 3, so it must stay hidden
select pg_temp.expect('cobooking pair with < 3 users is hidden',
  not exists (select 1 from cobooking_pairs()
              where room_id = pg_temp.room('MOCK AUD') and other_room_id = pg_temp.room('MOCK 101')));
-- asking about one room only gives pairs for that room
select pg_temp.expect('cobooking_pairs(room) filters to that room',
  (select count(*) > 0 and bool_and(room_id = pg_temp.room('MOCK 214'))
   from cobooking_pairs(pg_temp.room('MOCK 214'))));
-- output columns are rooms + a count only: nothing that could identify a person
select pg_temp.expect('cobooking_pairs returns no user ids',
  pg_get_function_result('cobooking_pairs(uuid)'::regprocedure)
    = 'TABLE(room_id uuid, other_room_id uuid, user_count integer)');

reset role;