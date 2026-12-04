-- Checks the overlap rules against the mock data. Run after mock_rooms.sql and mock_bookings.sql.
-- Everything is rolled back at the end. Expect three PASS lines.
begin;

do $$
declare
  v_room uuid := 'a0000000-0000-4000-8000-000000000005'; -- Linden Commons, Study Room A
  v_user uuid := 'c0000000-0000-4000-8000-000000000001';
  v_base timestamptz := (date_trunc('week', now() at time zone 'America/New_York') + interval '9 days 10 hours') at time zone 'America/New_York'; -- next Wed 10:00
begin
  -- 1) a booking that overlaps an approved one must be rejected by no_double_booking
  begin
    insert into bookings (room_id, requester_id, title, starts_at, ends_at, status)
    values (v_room, v_user, 'overlap', v_base + interval '30 minutes', v_base + interval '90 minutes', 'approved');
    raise notice 'FAIL overlap was accepted';
  exception when exclusion_violation then
    raise notice 'PASS overlap rejected (23P01)';
  end;

  -- 2) back-to-back after the last mock booking (ends 13:00) is allowed
  begin
    insert into bookings (room_id, requester_id, title, starts_at, ends_at, status)
    values (v_room, v_user, 'back to back', v_base + interval '3 hours', v_base + interval '4 hours', 'approved');
    raise notice 'PASS back-to-back accepted';
  exception when others then
    raise notice 'FAIL back-to-back rejected: %', sqlerrm;
  end;

  -- 3) a rejected booking may overlap an approved one
  begin
    insert into bookings (room_id, requester_id, title, starts_at, ends_at, status)
    values (v_room, v_user, 'rejected overlap', v_base, v_base + interval '1 hour', 'rejected');
    raise notice 'PASS rejected overlap accepted';
  exception when others then
    raise notice 'FAIL rejected overlap blocked: %', sqlerrm;
  end;
end $$;

rollback;
