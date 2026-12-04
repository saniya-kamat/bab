-- task 4: approver queue + block booking rooms that aren't on B@B
-- (column is still called on_kass_live in the db; renaming it would break the frontend, so we keep the name)

-- 1) request_booking: same as before, plus one new check for on_kass_live
create or replace function public.request_booking (
  p_room_id  uuid,
  p_starts   timestamptz,
  p_ends     timestamptz,
  p_title    text    default null,
  p_expected integer default null
)
  returns public.bookings
  language plpgsql
  security definer
  set search_path to 'public'
  as $function$
declare v_room rooms; v_role user_role; v_booking bookings;
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select * into v_room from rooms where id = p_room_id;
  if not found then raise exception 'unknown room' using errcode = 'P0002'; end if;
  -- new: rooms not on B@B have to be booked through their official system (25Live/form/etc.)
  if not v_room.on_kass_live then
    raise exception 'this room is not bookable on B@B, use its official booking link' using errcode = '42501';
  end if;
  select role into v_role from profiles where id = auth.uid();
  if v_role is null or not (v_role = any (v_room.allowed_roles)) then
    raise exception 'your role cannot book this room' using errcode = '42501';
  end if;
  if p_ends <= p_starts then raise exception 'end must be after start' using errcode = '22023'; end if;
  if p_starts < now()   then raise exception 'cannot book in the past' using errcode = '22023'; end if;
  -- overlap still blows up here via the no_double_booking constraint (23P01)
  insert into bookings (room_id, requester_id, title, expected_count, starts_at, ends_at, status)
  values (p_room_id, auth.uid(), p_title, p_expected, p_starts, p_ends,
          case when v_room.approval_policy = 'auto_approve' then 'approved' else 'pending' end::booking_status)
  returning * into v_booking;
  return v_booking;
end $function$;

-- 2) approver_queue: pending requests for rooms you approve, with who asked
-- profiles RLS hides other people's names/emails, so this runs as definer and does its own filtering
create or replace function public.approver_queue()
  returns table (
    booking_id      uuid,
    room_id         uuid,
    room_name       text,
    starts_at       timestamptz,
    ends_at         timestamptz,
    title           text,
    expected_count  integer,
    requester_name  text,
    requester_email text,
    requested_at    timestamptz
  )
  language sql
  stable
  security definer
  set search_path to 'public'
  as $function$
  select b.id, b.room_id, r.name, b.starts_at, b.ends_at, b.title, b.expected_count,
         p.full_name, p.email, b.created_at
  from bookings b
  join rooms r    on r.id = b.room_id
  left join profiles p on p.id = b.requester_id  -- left join so a deleted user doesn't hide the request
  where b.status = 'pending'
    and (is_admin() or is_room_approver(b.room_id))  -- the privacy line: only your rooms (admins see all)
  order by b.starts_at
$function$;

-- supabase auto-grants new functions to anon, so lock it down to signed-in users only
revoke execute on function public.approver_queue() from public, anon;
grant  execute on function public.approver_queue() to authenticated;
