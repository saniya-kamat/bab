-- task 9: "people who booked X also booked Y" counts for the recommender
-- returns room pairs + how many different people booked both. never returns who.

create or replace function public.cobooking_pairs(p_room uuid default null)
  returns table (
    room_id       uuid,     -- the room you're asking about
    other_room_id uuid,     -- a room people also booked
    user_count    integer   -- how many distinct people booked both
  )
  language sql
  stable
  security definer  -- needs to see everyone's bookings to count, but only hands back totals
  set search_path to 'public'
  as $function$
  -- one row per (person, room) they actually booked; rejected/cancelled don't count
  with user_rooms as (
    select distinct requester_id, b.room_id
    from bookings b
    where b.status in ('approved', 'pending')
      and b.requester_id is not null
  )
  select a.room_id, b.room_id, count(distinct a.requester_id)::int
  from user_rooms a
  join user_rooms b
    on b.requester_id = a.requester_id   -- same person...
   and b.room_id <> a.room_id            -- ...booked a different room
  where p_room is null or a.room_id = p_room  -- optional: just pairs for one room
  group by a.room_id, b.room_id
  having count(distinct a.requester_id) >= 3  -- privacy: hide pairs from fewer than 3 people so you can't guess who
  order by 1, 3 desc, 2
$function$;

-- supabase auto-grants new functions to anon, so signed-in only like everything else
revoke execute on function public.cobooking_pairs(uuid) from public, anon;
grant  execute on function public.cobooking_pairs(uuid) to authenticated;
