-- Keep group booking approval counters in sync and finalize pending group bookings
-- once at least one invited member approves.

create or replace function public.sync_group_booking_approval_state()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_booking_id uuid;
  approved_count integer;
begin
  target_booking_id := coalesce(new.booking_id, old.booking_id);

  if target_booking_id is null then
    return coalesce(new, old);
  end if;

  select count(*)::integer
  into approved_count
  from public.booking_members
  where booking_id = target_booking_id
    and invite_status = 'approved';

  update public.bookings b
  set
    approved_members_count = approved_count,
    status = case
      when b.booking_type = 'group' and b.status = 'pending_approval' and approved_count >= 1 then 'reserved'::public.booking_status
      else b.status
    end,
    updated_at = now()
  where b.id = target_booking_id;

  return coalesce(new, old);
end;
$$;

drop trigger if exists booking_members_sync_group_booking_state on public.booking_members;
create trigger booking_members_sync_group_booking_state
after insert or update of invite_status or delete on public.booking_members
for each row
execute function public.sync_group_booking_approval_state();