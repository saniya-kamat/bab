-- task 3: only signed-in users can search rooms
-- (tables were already locked down. search_rooms was the last way in for signed-out visitors)

-- "public" = every role, including anon (signed-out). that grant was the leak, so take it away
revoke execute on function search_rooms(timestamptz, timestamptz, int, uuid, text[], boolean)
  from public, anon;

-- signed-in users still need it for the browse page
grant execute on function search_rooms(timestamptz, timestamptz, int, uuid, text[], boolean)
  to authenticated;