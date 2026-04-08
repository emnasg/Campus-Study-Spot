-- Issue #45: Auto-provision profile and ticket balance rows on first auth
--
-- Extends handle_new_user() to:
--   1. Create a profiles row (idempotent, ON CONFLICT (id) DO NOTHING).
--   2. Create a student_ticket_balances row with zero balance (idempotent,
--      ON CONFLICT (student_id) DO NOTHING).
--   3. Wrap the entire body in an EXCEPTION block so that any unexpected
--      failure emits a WARNING to the Postgres log without aborting the
--      auth.users INSERT that triggered this function.
--
-- The function is SECURITY DEFINER owned by the postgres superuser role, so
-- it bypasses RLS on both target tables — including the admin-only insert
-- policy on student_ticket_balances — while the auth system creates the row.
-- RLS continues to protect normal authenticated access to these tables.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Provision the profile row.
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;

  -- Provision the ticket balance row so billing and booking-extension
  -- features have a stable row to debit from day one.
  insert into public.student_ticket_balances (student_id, tickets_remaining)
  values (new.id, 0)
  on conflict (student_id) do nothing;

  return new;

exception
  when others then
    -- Log but do not re-raise so the auth.users INSERT is never blocked by
    -- a provisioning failure. The application safety net in auth/confirm
    -- will attempt the same idempotent upserts as a second layer.
    raise warning
      '[handle_new_user] provisioning failed for user %: % (SQLSTATE %)',
      new.id, sqlerrm, sqlstate;
    return new;
end;
$$;
