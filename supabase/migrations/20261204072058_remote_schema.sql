SET local check_function_bodies = off;

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON SEQUENCES FROM "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON SEQUENCES FROM "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON SEQUENCES FROM "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON FUNCTIONS FROM "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON FUNCTIONS FROM "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON FUNCTIONS FROM "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON TABLES FROM "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON TABLES FROM "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON TABLES FROM "service_role";

CREATE EXTENSION "btree_gist" SCHEMA "public";

CREATE TABLE "public"."booking_events" (
  "id"         bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  "booking_id" uuid   NOT NULL,
  "actor_id"   uuid,
  CONSTRAINT "booking_events_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."booking_events"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."bookings" (
  "id"             uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "room_id"        uuid                     NOT NULL,
  "requester_id"   uuid,
  "title"          text,
  "expected_count" integer,
  "starts_at"      timestamp with time zone NOT NULL,
  "ends_at"        timestamp with time zone NOT NULL,
  CONSTRAINT "bookings_check" CHECK ((ends_at > starts_at)),
  CONSTRAINT "bookings_expected_count_check" CHECK (((expected_count IS NULL) OR (expected_count > 0))),
  CONSTRAINT "bookings_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."bookings"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."buildings" (
  "id"          uuid             NOT NULL DEFAULT gen_random_uuid(),
  "name"        text             NOT NULL,
  "lat"         double precision,
  "lng"         double precision,
  "campus_area" text,
  CONSTRAINT "buildings_name_key" UNIQUE (name),
  CONSTRAINT "buildings_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."buildings"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."profiles" (
  "id"        uuid NOT NULL,
  "email"     text NOT NULL,
  "full_name" text NOT NULL DEFAULT ''::text,
  CONSTRAINT "profiles_email_key" UNIQUE (email),
  CONSTRAINT "profiles_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."profiles"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."room_approvers" (
  "room_id" uuid NOT NULL,
  "user_id" uuid NOT NULL,
  CONSTRAINT "room_approvers_pkey" PRIMARY KEY (room_id, user_id)
);

ALTER TABLE "public"."room_approvers"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."rooms" (
  "id"          uuid    NOT NULL DEFAULT gen_random_uuid(),
  "building_id" uuid    NOT NULL,
  "name"        text    NOT NULL,
  "formal_name" text,
  "capacity"    integer NOT NULL,
  "accessible"  boolean NOT NULL DEFAULT false,
  "equipment"   text[]  NOT NULL DEFAULT '{}'::text[],
  CONSTRAINT "rooms_building_id_name_key" UNIQUE (building_id, name),
  CONSTRAINT "rooms_capacity_check" CHECK ((capacity > 0)),
  CONSTRAINT "rooms_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."rooms"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."saved_rooms" (
  "user_id"    uuid                     NOT NULL,
  "room_id"    uuid                     NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "saved_rooms_pkey" PRIMARY KEY (user_id, room_id)
);

ALTER TABLE "public"."saved_rooms"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON SEQUENCE "public"."booking_events_id_seq" FROM "anon";

REVOKE ALL ON SEQUENCE "public"."booking_events_id_seq" FROM "authenticated";

CREATE TYPE "public"."approval_policy" AS ENUM (
  'auto_approve',
  'single_approver'
);

ALTER TABLE "public"."rooms"
  ADD COLUMN "approval_policy" public.approval_policy NOT NULL DEFAULT 'single_approver'::public.approval_policy;

CREATE TYPE "public"."booking_source" AS ENUM (
  'kass',
  'r25'
);

CREATE TYPE "public"."booking_status" AS ENUM (
  'pending',
  'approved',
  'rejected',
  'cancelled'
);

ALTER TABLE "public"."booking_events"
  ADD COLUMN "from_status" public.booking_status;

ALTER TABLE "public"."booking_events"
  ADD COLUMN "to_status" public.booking_status NOT NULL;

ALTER TABLE "public"."booking_events"
  ADD COLUMN "note" text;

ALTER TABLE "public"."booking_events"
  ADD COLUMN "created_at" timestamp WITH time zone NOT NULL DEFAULT now();

ALTER TABLE "public"."bookings"
  ADD COLUMN "status" public.booking_status NOT NULL DEFAULT 'pending'::public.booking_status;

ALTER TABLE "public"."bookings"
  ADD COLUMN "source" public.booking_source NOT NULL DEFAULT 'kass'::public.booking_source;

ALTER TABLE "public"."bookings"
  ADD COLUMN "source_id" text;

ALTER TABLE "public"."bookings"
  ADD COLUMN "recurrence_id" uuid;

ALTER TABLE "public"."bookings"
  ADD COLUMN "created_at" timestamp WITH time zone NOT NULL DEFAULT now();

ALTER TABLE "public"."bookings"
  ADD COLUMN "updated_at" timestamp WITH time zone NOT NULL DEFAULT now();

CREATE TYPE "public"."user_role" AS ENUM (
  'student',
  'org_leader',
  'faculty_staff',
  'admin'
);

ALTER TABLE "public"."profiles"
  ADD COLUMN "role" public.user_role NOT NULL DEFAULT 'student'::public.user_role;

ALTER TABLE "public"."profiles"
  ADD COLUMN "created_at" timestamp WITH time zone NOT NULL DEFAULT now();

ALTER TABLE "public"."rooms"
  ADD COLUMN "allowed_roles" public.user_role[] NOT NULL DEFAULT '{student,org_leader,faculty_staff,admin}'::public.user_role[];

ALTER TABLE "public"."rooms"
  ADD COLUMN "on_kass_live" boolean NOT NULL DEFAULT false;

ALTER TABLE "public"."rooms"
  ADD COLUMN "r25_space_id" integer;

CREATE OR REPLACE FUNCTION public.cancel_booking (
  p_booking_id uuid
)
  RETURNS public.bookings
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
declare v_b bookings;
begin
  select * into v_b from bookings where id = p_booking_id for update;
  if not found then raise exception 'unknown booking' using errcode = 'P0002'; end if;
  if not (v_b.requester_id = auth.uid() or is_admin()) then
    raise exception 'not your booking' using errcode = '42501';
  end if;
  update bookings set status = 'cancelled' where id = p_booking_id returning * into v_b;  -- trigger rejects illegal transitions
  return v_b;
end $function$;

REVOKE ALL ON FUNCTION "public"."cancel_booking"(uuid) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.decide_booking (
  p_booking_id uuid,
  p_approve    boolean,
  p_note       text    DEFAULT NULL::text
)
  RETURNS public.bookings
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
declare v_b bookings;
begin
  select * into v_b from bookings where id = p_booking_id for update;
  if not found then raise exception 'unknown booking' using errcode = 'P0002'; end if;
  if not (is_admin() or is_room_approver(v_b.room_id)) then
    raise exception 'not an approver for this room' using errcode = '42501';
  end if;
  if v_b.status <> 'pending' then raise exception 'booking is not pending' using errcode = 'P0001'; end if;
  update bookings set status = case when p_approve then 'approved' else 'rejected' end::booking_status
   where id = p_booking_id returning * into v_b;
  if p_note is not null then
    update booking_events set note = p_note
     where id = (select max(id) from booking_events where booking_id = p_booking_id);
  end if;
  return v_b;
end $function$;

REVOKE ALL ON FUNCTION "public"."decide_booking"(uuid, boolean, text) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.enforce_booking_transition()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  AS $function$
begin
  if new.status = old.status then return new; end if;
  if (old.status, new.status) not in (
    ('pending','approved'), ('pending','rejected'), ('pending','cancelled'), ('approved','cancelled')
  ) then
    raise exception 'illegal booking transition % -> %', old.status, new.status using errcode = 'P0001';
  end if;
  return new;
end $function$;

REVOKE ALL ON FUNCTION "public"."enforce_booking_transition"() FROM "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.handle_new_user()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
begin
  if new.email is null or lower(new.email) !~ '@brown\.edu$' then
    raise exception 'Only brown.edu accounts are allowed';
  end if;
  insert into profiles (id, email, full_name)
  values (new.id, lower(new.email), coalesce(new.raw_user_meta_data->>'full_name', ''));
  return new;
end $function$;

REVOKE ALL ON FUNCTION "public"."handle_new_user"() FROM "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.is_admin()
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin') $function$;

REVOKE ALL ON FUNCTION "public"."is_admin"() FROM "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.is_room_approver (
  p_room uuid
)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
  select exists (select 1 from room_approvers where room_id = p_room and user_id = auth.uid()) $function$;

REVOKE ALL ON FUNCTION "public"."is_room_approver"(uuid) FROM "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.log_booking_event()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
begin
  if tg_op = 'INSERT' then
    insert into booking_events (booking_id, actor_id, from_status, to_status)
    values (new.id, auth.uid(), null, new.status);
  elsif new.status is distinct from old.status then
    insert into booking_events (booking_id, actor_id, from_status, to_status)
    values (new.id, auth.uid(), old.status, new.status);
  end if;
  return new;
end $function$;

REVOKE ALL ON FUNCTION "public"."log_booking_event"() FROM "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.request_booking (
  p_room_id  uuid,
  p_starts   timestamp with time zone,
  p_ends     timestamp with time zone,
  p_title    text                     DEFAULT NULL::text,
  p_expected integer                  DEFAULT NULL::integer
)
  RETURNS public.bookings
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
declare v_room rooms; v_role user_role; v_booking bookings;
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select * into v_room from rooms where id = p_room_id;
  if not found then raise exception 'unknown room' using errcode = 'P0002'; end if;
  select role into v_role from profiles where id = auth.uid();
  if v_role is null or not (v_role = any (v_room.allowed_roles)) then
    raise exception 'your role cannot book this room' using errcode = '42501';
  end if;
  if p_ends <= p_starts then raise exception 'end must be after start' using errcode = '22023'; end if;
  if p_starts < now()   then raise exception 'cannot book in the past' using errcode = '22023'; end if;
  -- An overlap raises exclusion_violation (23P01) here, atomically, even under concurrency.
  insert into bookings (room_id, requester_id, title, expected_count, starts_at, ends_at, status)
  values (p_room_id, auth.uid(), p_title, p_expected, p_starts, p_ends,
          case when v_room.approval_policy = 'auto_approve' then 'approved' else 'pending' end::booking_status)
  returning * into v_booking;
  return v_booking;
end $function$;

REVOKE ALL ON FUNCTION "public"."request_booking"(uuid, timestamp WITH time zone, timestamp WITH time zone, text, integer) FROM PUBLIC, "anon", "service_role";

CREATE OR REPLACE FUNCTION public.search_rooms (
  p_start        timestamp with time zone DEFAULT NULL::timestamp WITH time zone,
  p_end          timestamp with time zone DEFAULT NULL::timestamp WITH time zone,
  p_min_capacity integer                  DEFAULT NULL::integer,
  p_building_id  uuid                     DEFAULT NULL::uuid,
  p_equipment    text[]                   DEFAULT '{}'::text[],
  p_accessible   boolean                  DEFAULT NULL::boolean
)
  RETURNS SETOF public.rooms
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
  select r.* from rooms r
  where (p_min_capacity is null or r.capacity >= p_min_capacity)
    and (p_building_id is null or r.building_id = p_building_id)
    and r.equipment @> coalesce(p_equipment, '{}')
    and (p_accessible is null or r.accessible = p_accessible)
    and (p_start is null or p_end is null or not exists (
          select 1 from bookings b
          where b.room_id = r.id and b.status in ('pending', 'approved')
            and tstzrange(b.starts_at, b.ends_at, '[)') && tstzrange(p_start, p_end, '[)')))
  order by r.capacity $function$;

REVOKE ALL ON FUNCTION "public"."search_rooms"(timestamp WITH time zone, timestamp WITH time zone, integer, uuid, text[], boolean) FROM "anon", "service_role";

CREATE OR REPLACE FUNCTION public.set_updated_at()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  AS $function$
begin new.updated_at = now(); return new; end $function$;

REVOKE ALL ON FUNCTION "public"."set_updated_at"() FROM "anon", "authenticated", "service_role";

ALTER TABLE "public"."booking_events"
  ADD CONSTRAINT "booking_events_booking_id_fkey" FOREIGN KEY (booking_id) REFERENCES public.bookings(id) ON DELETE CASCADE;

ALTER TABLE "public"."bookings"
  ADD CONSTRAINT "bookings_source_source_id_room_id_key" UNIQUE (source, source_id, room_id);

ALTER TABLE "public"."bookings"
  ADD CONSTRAINT "no_double_booking" EXCLUDE USING gist (room_id WITH =, tstzrange(starts_at, ends_at, '[)'::text) WITH &&)
    WHERE ((status = ANY (ARRAY['pending'::public.booking_status, 'approved'::public.booking_status])));

ALTER TABLE "public"."profiles"
  ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."bookings"
  ADD CONSTRAINT "bookings_requester_id_fkey" FOREIGN KEY (requester_id) REFERENCES public.profiles(id);

ALTER TABLE "public"."room_approvers"
  ADD CONSTRAINT "room_approvers_user_id_fkey" FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE "public"."rooms"
  ADD CONSTRAINT "rooms_building_id_fkey" FOREIGN KEY (building_id) REFERENCES public.buildings(id);

ALTER TABLE "public"."bookings"
  ADD CONSTRAINT "bookings_room_id_fkey" FOREIGN KEY (room_id) REFERENCES public.rooms(id);

ALTER TABLE "public"."room_approvers"
  ADD CONSTRAINT "room_approvers_room_id_fkey" FOREIGN KEY (room_id) REFERENCES public.rooms(id) ON DELETE CASCADE;

ALTER TABLE "public"."rooms"
  ADD CONSTRAINT "rooms_r25_space_id_key" UNIQUE (r25_space_id);

ALTER TABLE "public"."saved_rooms"
  ADD CONSTRAINT "saved_rooms_room_id_fkey" FOREIGN KEY (room_id) REFERENCES public.rooms(id) ON DELETE CASCADE;

ALTER TABLE "public"."saved_rooms"
  ADD CONSTRAINT "saved_rooms_user_id_fkey" FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

CREATE VIEW "public"."room_busy_blocks" AS  SELECT room_id,
    starts_at,
    ends_at,
    status
   FROM public.bookings
  WHERE (status = ANY (ARRAY['pending'::public.booking_status, 'approved'::public.booking_status]));

REVOKE ALL ON TABLE "public"."room_busy_blocks" FROM "anon";

CREATE INDEX bookings_requester_idx ON public.bookings USING btree (requester_id);

CREATE INDEX bookings_room_time_idx ON public.bookings USING btree (room_id, starts_at);

CREATE INDEX rooms_building_idx ON public.rooms USING btree (building_id);

CREATE INDEX rooms_equipment_gin ON public.rooms USING gin (equipment);

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

CREATE TRIGGER bookings_audit
  AFTER INSERT OR UPDATE OF status ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.log_booking_event();

CREATE TRIGGER bookings_transition
  BEFORE UPDATE OF status ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_booking_transition();

CREATE TRIGGER bookings_updated_at
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "events_read" ON "public"."booking_events"
  FOR SELECT
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.bookings b
  WHERE (b.id = booking_events.booking_id))));

CREATE POLICY "bookings_read" ON "public"."bookings"
  FOR SELECT
  TO "authenticated"
  USING (((requester_id = auth.uid()) OR public.is_admin() OR public.is_room_approver(room_id)));

CREATE POLICY "buildings_admin" ON "public"."buildings"
  FOR ALL
  TO "authenticated"
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "buildings_read" ON "public"."buildings"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "profiles_read" ON "public"."profiles"
  FOR SELECT
  TO "authenticated"
  USING (((id = auth.uid()) OR public.is_admin()));

CREATE POLICY "profiles_update" ON "public"."profiles"
  FOR UPDATE
  TO "authenticated"
  USING ((id = auth.uid()))
  WITH CHECK ((id = auth.uid()));

CREATE POLICY "approvers_admin" ON "public"."room_approvers"
  FOR ALL
  TO "authenticated"
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "approvers_read" ON "public"."room_approvers"
  FOR SELECT
  TO "authenticated"
  USING (((user_id = auth.uid()) OR public.is_admin()));

CREATE POLICY "rooms_admin" ON "public"."rooms"
  FOR ALL
  TO "authenticated"
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "rooms_read" ON "public"."rooms"
  FOR SELECT
  TO "authenticated"
  USING (true);

CREATE POLICY "saved_own" ON "public"."saved_rooms"
  FOR ALL
  TO "authenticated"
  USING ((user_id = auth.uid()))
  WITH CHECK ((user_id = auth.uid()));

COMMENT ON EXTENSION "btree_gist" IS 'support for indexing common datatypes in GiST';

GRANT EXECUTE ON FUNCTION "public"."cancel_booking"(uuid) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."cancel_booking"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."cancel_booking"(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."decide_booking"(uuid, boolean, text) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."decide_booking"(uuid, boolean, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."decide_booking"(uuid, boolean, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."enforce_booking_transition"() TO PUBLIC;

REVOKE ALL ON FUNCTION "public"."enforce_booking_transition"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."enforce_booking_transition"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."handle_new_user"() TO PUBLIC;

REVOKE ALL ON FUNCTION "public"."handle_new_user"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."handle_new_user"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."is_admin"() TO PUBLIC;

REVOKE ALL ON FUNCTION "public"."is_admin"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."is_admin"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."is_room_approver"(uuid) TO PUBLIC;

REVOKE ALL ON FUNCTION "public"."is_room_approver"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."is_room_approver"(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."log_booking_event"() TO PUBLIC;

REVOKE ALL ON FUNCTION "public"."log_booking_event"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."log_booking_event"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."request_booking"(uuid, timestamp WITH time zone, timestamp WITH time zone, text, integer) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."request_booking"(uuid, timestamp WITH time zone, timestamp WITH time zone, text, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."request_booking"(uuid, timestamp WITH time zone, timestamp WITH time zone, text, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."search_rooms"(timestamp WITH time zone, timestamp WITH time zone, integer, uuid, text[], boolean) TO PUBLIC, "authenticated";

REVOKE ALL ON FUNCTION "public"."search_rooms"(timestamp WITH time zone, timestamp WITH time zone, integer, uuid, text[], boolean) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."search_rooms"(timestamp WITH time zone, timestamp WITH time zone, integer, uuid, text[], boolean) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."set_updated_at"() TO PUBLIC;

REVOKE ALL ON FUNCTION "public"."set_updated_at"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."set_updated_at"() TO "postgres";

REVOKE ALL ON SEQUENCE "public"."booking_events_id_seq" FROM "service_role";

GRANT SELECT, USAGE ON SEQUENCE "public"."booking_events_id_seq" TO "service_role";

REVOKE ALL ON TABLE "public"."booking_events" FROM "anon";

GRANT MAINTAIN ON TABLE "public"."booking_events" TO "anon";

REVOKE ALL ON TABLE "public"."booking_events" FROM "authenticated";

GRANT MAINTAIN, SELECT ON TABLE "public"."booking_events" TO "authenticated";

REVOKE ALL ON TABLE "public"."booking_events" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."booking_events" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."booking_events" TO "service_role";

REVOKE ALL ON TABLE "public"."bookings" FROM "anon";

GRANT MAINTAIN ON TABLE "public"."bookings" TO "anon";

REVOKE ALL ON TABLE "public"."bookings" FROM "authenticated";

GRANT MAINTAIN, SELECT ON TABLE "public"."bookings" TO "authenticated";

REVOKE ALL ON TABLE "public"."bookings" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."bookings" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."bookings" TO "service_role";

REVOKE ALL ON TABLE "public"."buildings" FROM "anon";

GRANT MAINTAIN ON TABLE "public"."buildings" TO "anon";

REVOKE ALL ON TABLE "public"."buildings" FROM "authenticated";

GRANT MAINTAIN, SELECT ON TABLE "public"."buildings" TO "authenticated";

REVOKE ALL ON TABLE "public"."buildings" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."buildings" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."buildings" TO "service_role";

REVOKE ALL ON TABLE "public"."profiles" FROM "anon";

GRANT MAINTAIN ON TABLE "public"."profiles" TO "anon";

REVOKE ALL ON TABLE "public"."profiles" FROM "authenticated";

REVOKE ALL ("full_name") ON TABLE "public"."profiles" FROM "authenticated";

GRANT UPDATE ("full_name") ON TABLE "public"."profiles" TO "authenticated";

GRANT MAINTAIN, SELECT ON TABLE "public"."profiles" TO "authenticated";

REVOKE ALL ON TABLE "public"."profiles" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "service_role";

REVOKE ALL ON TABLE "public"."room_approvers" FROM "anon";

GRANT MAINTAIN ON TABLE "public"."room_approvers" TO "anon";

REVOKE ALL ON TABLE "public"."room_approvers" FROM "authenticated";

GRANT MAINTAIN, SELECT ON TABLE "public"."room_approvers" TO "authenticated";

REVOKE ALL ON TABLE "public"."room_approvers" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."room_approvers" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."room_approvers" TO "service_role";

REVOKE ALL ON TABLE "public"."rooms" FROM "anon";

GRANT MAINTAIN ON TABLE "public"."rooms" TO "anon";

REVOKE ALL ON TABLE "public"."rooms" FROM "authenticated";

GRANT MAINTAIN, SELECT ON TABLE "public"."rooms" TO "authenticated";

REVOKE ALL ON TABLE "public"."rooms" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."rooms" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."rooms" TO "service_role";

REVOKE ALL ON TABLE "public"."saved_rooms" FROM "anon";

GRANT MAINTAIN ON TABLE "public"."saved_rooms" TO "anon";

REVOKE ALL ON TABLE "public"."saved_rooms" FROM "authenticated";

GRANT DELETE, INSERT, MAINTAIN, SELECT ON TABLE "public"."saved_rooms" TO "authenticated";

REVOKE ALL ON TABLE "public"."saved_rooms" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."saved_rooms" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."saved_rooms" TO "service_role";

REVOKE ALL ON TABLE "public"."room_busy_blocks" FROM "authenticated";

GRANT MAINTAIN, SELECT ON TABLE "public"."room_busy_blocks" TO "authenticated";

REVOKE ALL ON TABLE "public"."room_busy_blocks" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."room_busy_blocks" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."room_busy_blocks" TO "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLES TO "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLES TO "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLES TO "service_role";

