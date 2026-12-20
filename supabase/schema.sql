-- TravelPal database schema
-- Run this whole file in the Supabase SQL Editor.
-- It is safe to run more than once.

-- =========================================================
-- 1. CITIES: cities the app works in (only Istanbul is open)
-- =========================================================
create table if not exists public.cities (
  id bigint generated always as identity primary key,
  name text not null unique,
  country text not null,
  is_open boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.cities enable row level security;

drop policy if exists "Anyone can read cities" on public.cities;
create policy "Anyone can read cities"
  on public.cities for select
  using (true);

insert into public.cities (name, country, is_open)
values ('Istanbul', 'Turkey', true)
on conflict (name) do nothing;

-- =========================================================
-- 2. PROFILES: one row per user, linked to Supabase Auth
-- =========================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  birth_year int check (birth_year between 1900 and 2100),
  gender text,
  nationality text,
  languages jsonb not null default '[]',
  interests text[] not null default '{}',
  bio text,
  avatar_url text,
  is_local boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Signed-in users can read profiles" on public.profiles;
create policy "Signed-in users can read profiles"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "Users can create their own profile" on public.profiles;
create policy "Users can create their own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Create an empty profile automatically when someone signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =========================================================
-- 3. PLACES: known places in a city (museums, cafes, ...)
-- =========================================================
create table if not exists public.places (
  id bigint generated always as identity primary key,
  city_id bigint not null references public.cities (id),
  name text not null,
  category text,
  description text,
  latitude double precision,
  longitude double precision,
  created_at timestamptz not null default now()
);

alter table public.places enable row level security;

drop policy if exists "Anyone can read places" on public.places;
create policy "Anyone can read places"
  on public.places for select
  using (true);

-- =========================================================
-- 4. TRIPS: AI-planned trips of a traveller
-- =========================================================
create table if not exists public.trips (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  city_id bigint not null references public.cities (id),
  title text,
  start_date date not null,
  end_date date not null,
  interests text[] not null default '{}',
  pace text not null default 'balanced' check (pace in ('relaxed', 'balanced', 'packed')),
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

alter table public.trips enable row level security;

drop policy if exists "Users manage their own trips" on public.trips;
create policy "Users manage their own trips"
  on public.trips for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- =========================================================
-- 5. TRIP_STOPS: the stops of each day of a trip
-- =========================================================
create table if not exists public.trip_stops (
  id bigint generated always as identity primary key,
  trip_id bigint not null references public.trips (id) on delete cascade,
  day int not null check (day >= 1),
  position int not null check (position >= 1),
  place_id bigint references public.places (id),
  name text not null,
  description text,
  category text,
  start_time time,
  duration_minutes int,
  latitude double precision,
  longitude double precision
);

alter table public.trip_stops enable row level security;

drop policy if exists "Users manage stops of their own trips" on public.trip_stops;
create policy "Users manage stops of their own trips"
  on public.trip_stops for all
  to authenticated
  using (exists (
    select 1 from public.trips
    where trips.id = trip_stops.trip_id
      and trips.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.trips
    where trips.id = trip_stops.trip_id
      and trips.user_id = (select auth.uid())
  ));

-- =========================================================
-- 6. LOCAL_TRIPS: trips that locals host
-- =========================================================
create table if not exists public.local_trips (
  id bigint generated always as identity primary key,
  host_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  city_id bigint not null references public.cities (id),
  title text not null,
  description text,
  trip_date date not null,
  start_time time,
  meeting_point text,
  meeting_latitude double precision,
  meeting_longitude double precision,
  interests text[] not null default '{}',
  group_size int not null default 4 check (group_size > 0),
  status text not null default 'open' check (status in ('open', 'full', 'cancelled')),
  created_at timestamptz not null default now()
);

alter table public.local_trips enable row level security;

drop policy if exists "Signed-in users can read local trips" on public.local_trips;
create policy "Signed-in users can read local trips"
  on public.local_trips for select
  to authenticated
  using (true);

drop policy if exists "Hosts can create local trips" on public.local_trips;
create policy "Hosts can create local trips"
  on public.local_trips for insert
  to authenticated
  with check ((select auth.uid()) = host_id);

drop policy if exists "Hosts can update their local trips" on public.local_trips;
create policy "Hosts can update their local trips"
  on public.local_trips for update
  to authenticated
  using ((select auth.uid()) = host_id)
  with check ((select auth.uid()) = host_id);

drop policy if exists "Hosts can delete their local trips" on public.local_trips;
create policy "Hosts can delete their local trips"
  on public.local_trips for delete
  to authenticated
  using ((select auth.uid()) = host_id);

-- =========================================================
-- 7. JOIN_REQUESTS: a traveller asks to join a local trip
-- =========================================================
create table if not exists public.join_requests (
  id bigint generated always as identity primary key,
  local_trip_id bigint not null references public.local_trips (id) on delete cascade,
  traveler_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  message text,
  created_at timestamptz not null default now(),
  unique (local_trip_id, traveler_id)
);

alter table public.join_requests enable row level security;

-- Helper: is the current user the host of this local trip?
create or replace function public.is_local_trip_host(trip_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.local_trips
    where id = trip_id
      and host_id = (select auth.uid())
  );
$$;

drop policy if exists "Travellers and hosts can read requests" on public.join_requests;
create policy "Travellers and hosts can read requests"
  on public.join_requests for select
  to authenticated
  using (
    (select auth.uid()) = traveler_id
    or public.is_local_trip_host(local_trip_id)
  );

drop policy if exists "Travellers can send requests" on public.join_requests;
create policy "Travellers can send requests"
  on public.join_requests for insert
  to authenticated
  with check (
    (select auth.uid()) = traveler_id
    and status = 'pending'
    and not public.is_local_trip_host(local_trip_id)
  );

drop policy if exists "Hosts can accept or reject requests" on public.join_requests;
create policy "Hosts can accept or reject requests"
  on public.join_requests for update
  to authenticated
  using (public.is_local_trip_host(local_trip_id))
  with check (public.is_local_trip_host(local_trip_id));

drop policy if exists "Travellers can cancel their requests" on public.join_requests;
create policy "Travellers can cancel their requests"
  on public.join_requests for delete
  to authenticated
  using ((select auth.uid()) = traveler_id);

-- =========================================================
-- 8. MESSAGES: chat between host and traveller after acceptance
-- =========================================================
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  join_request_id bigint not null references public.join_requests (id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

alter table public.messages enable row level security;

-- Helper: is the current user in this ACCEPTED request (traveller or host)?
create or replace function public.is_chat_member(request_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.join_requests jr
    join public.local_trips lt on lt.id = jr.local_trip_id
    where jr.id = request_id
      and jr.status = 'accepted'
      and (select auth.uid()) in (jr.traveler_id, lt.host_id)
  );
$$;

drop policy if exists "Chat members can read messages" on public.messages;
create policy "Chat members can read messages"
  on public.messages for select
  to authenticated
  using (public.is_chat_member(join_request_id));

drop policy if exists "Chat members can send messages" on public.messages;
create policy "Chat members can send messages"
  on public.messages for insert
  to authenticated
  with check (
    (select auth.uid()) = sender_id
    and public.is_chat_member(join_request_id)
  );

-- =========================================================
-- 9. RATINGS: travellers rate the host after a local trip
-- =========================================================
create table if not exists public.ratings (
  id bigint generated always as identity primary key,
  local_trip_id bigint not null references public.local_trips (id) on delete cascade,
  rater_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  host_id uuid not null references public.profiles (id) on delete cascade,
  score int not null check (score between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  unique (local_trip_id, rater_id)
);

alter table public.ratings enable row level security;

drop policy if exists "Signed-in users can read ratings" on public.ratings;
create policy "Signed-in users can read ratings"
  on public.ratings for select
  to authenticated
  using (true);

drop policy if exists "Accepted travellers can rate the host" on public.ratings;
create policy "Accepted travellers can rate the host"
  on public.ratings for insert
  to authenticated
  with check (
    (select auth.uid()) = rater_id
    and exists (
      select 1
      from public.join_requests jr
      join public.local_trips lt on lt.id = jr.local_trip_id
      where jr.local_trip_id = ratings.local_trip_id
        and jr.traveler_id = (select auth.uid())
        and jr.status = 'accepted'
        and lt.host_id = ratings.host_id
    )
  );

-- =========================================================
-- 10. BLOCKS: a user blocks another user
-- =========================================================
create table if not exists public.blocks (
  blocker_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table public.blocks enable row level security;

drop policy if exists "Users manage their own blocks" on public.blocks;
create policy "Users manage their own blocks"
  on public.blocks for all
  to authenticated
  using ((select auth.uid()) = blocker_id)
  with check ((select auth.uid()) = blocker_id);

-- =========================================================
-- 11. REPORTS: a user reports another user
-- =========================================================
create table if not exists public.reports (
  id bigint generated always as identity primary key,
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reported_user_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null,
  details text,
  created_at timestamptz not null default now()
);

alter table public.reports enable row level security;

drop policy if exists "Users can send reports" on public.reports;
create policy "Users can send reports"
  on public.reports for insert
  to authenticated
  with check ((select auth.uid()) = reporter_id);

drop policy if exists "Users can read their own reports" on public.reports;
create policy "Users can read their own reports"
  on public.reports for select
  to authenticated
  using ((select auth.uid()) = reporter_id);

-- Session 8: local trips
-- 1. How long a local trip lasts, in hours
alter table public.local_trips
  add column if not exists duration_hours int not null default 3
  check (duration_hours between 1 and 12);

-- 2. How many travellers a host has accepted for a trip.
-- Travellers can only read their own requests (RLS), so this function
-- counts for them. It returns a number only, never who the people are.
create or replace function public.accepted_count(trip_id bigint)
returns int
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::int
  from public.join_requests
  where local_trip_id = trip_id
    and status = 'accepted';
$$;

revoke execute on function public.accepted_count(bigint) from public, anon;
grant execute on function public.accepted_count(bigint) to authenticated;


-- Session 9: live chat
-- Send new rows of the messages table to the app as they arrive (Supabase Realtime).
-- Realtime still follows RLS: only the two chat members receive a message.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end
$$;
