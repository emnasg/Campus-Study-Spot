-- Follow-up hardening for issue #46: prevent non-admin reassignment of booking member identity fields.

create or replace function public.prevent_booking_member_identity_reassignment()
returns trigger
language plpgsql
as $$
begin
  if not public.is_admin() and (
    new.booking_id is distinct from old.booking_id
    or new.member_id is distinct from old.member_id
  ) then
    raise exception using
      errcode = '42501',
      message = 'booking member identity fields cannot be reassigned by non-admin users';
  end if;

  return new;
end;
$$;

drop trigger if exists booking_members_prevent_identity_reassignment on public.booking_members;
create trigger booking_members_prevent_identity_reassignment
before update on public.booking_members
for each row
execute function public.prevent_booking_member_identity_reassignment();
