-- Enforce non-overlapping active bookings per spot at the database level.
-- This protects against race conditions where concurrent requests pass API checks.

create extension if not exists btree_gist;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'bookings_spot_active_time_no_overlap'
      and conrelid = 'public.bookings'::regclass
  ) then
    alter table public.bookings
      add constraint bookings_spot_active_time_no_overlap
      exclude using gist (
        spot_id with =,
        tstzrange(start_time, end_time, '[)') with &&
      )
      where (status in ('pending_approval', 'reserved', 'in_use'));
  end if;
end;
$$;
