-- Add spot-level booking policy controls and replace strict no-overlap behavior.
-- Policies added:
-- 1) allowed_booking_mode: solo | group | both
-- 2) default_booking_hours and max_booking_hours for initial booking duration
-- Note: Capacity-aware overlap enforcement is implemented in API route logic.

create extension if not exists btree_gist;

do $$ begin
  create type public.spot_booking_mode as enum ('solo', 'group', 'both');
exception
  when duplicate_object then null;
end $$;

alter table public.spots
  add column if not exists allowed_booking_mode public.spot_booking_mode not null default 'both',
  add column if not exists default_booking_hours integer not null default 1,
  add column if not exists max_booking_hours integer not null default 2;

-- Ensure defaults stay inside a valid range and preserve max >= default.
alter table public.spots
  drop constraint if exists spots_default_booking_hours_positive,
  drop constraint if exists spots_max_booking_hours_positive,
  drop constraint if exists spots_default_booking_hours_lte_max;

alter table public.spots
  add constraint spots_default_booking_hours_positive check (default_booking_hours > 0),
  add constraint spots_max_booking_hours_positive check (max_booking_hours > 0),
  add constraint spots_default_booking_hours_lte_max check (default_booking_hours <= max_booking_hours);

-- Remove strict non-overlap exclusion so same-time bookings can coexist up to capacity.
alter table public.bookings
  drop constraint if exists bookings_spot_active_time_no_overlap;
