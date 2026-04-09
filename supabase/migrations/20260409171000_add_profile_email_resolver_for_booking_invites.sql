-- Issue: Allow captains to invite registered members by email without exposing profile table reads.

create or replace function public.resolve_profile_ids_by_emails(emails text[])
returns table (id uuid, email text)
language sql
security definer
set search_path = public
as $$
  select p.id, lower(p.email) as email
  from public.profiles p
  where lower(p.email) = any (
    select lower(trim(value))
    from unnest(emails) as value
  );
$$;

grant execute on function public.resolve_profile_ids_by_emails(text[]) to authenticated;
