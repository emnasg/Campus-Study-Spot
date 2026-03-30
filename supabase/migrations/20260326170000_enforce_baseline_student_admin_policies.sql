-- Issue #46: Enforce baseline student/admin policies for Sprint 3.3
-- Applies RLS + baseline policies to the core domain tables introduced in issue #44.

-- Ensure RLS is enabled on all core domain tables.
alter table public.spots enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_members enable row level security;
alter table public.subscriptions enable row level security;
alter table public.ticket_bundles enable row level security;
alter table public.student_ticket_balances enable row level security;
alter table public.ticket_transactions enable row level security;

-- Spots -----------------------------------------------------------------------
-- Authenticated users can browse spots. Admin writes are restricted to owner rows.
drop policy if exists spots_select_authenticated on public.spots;
create policy spots_select_authenticated
on public.spots
for select
to authenticated
using (true);

drop policy if exists spots_insert_admin_owner on public.spots;
create policy spots_insert_admin_owner
on public.spots
for insert
to authenticated
with check (public.is_admin() and auth.uid() = admin_owner_id);

drop policy if exists spots_update_admin_owner on public.spots;
create policy spots_update_admin_owner
on public.spots
for update
to authenticated
using (public.is_admin() and auth.uid() = admin_owner_id)
with check (public.is_admin() and auth.uid() = admin_owner_id);

drop policy if exists spots_delete_admin_owner on public.spots;
create policy spots_delete_admin_owner
on public.spots
for delete
to authenticated
using (public.is_admin() and auth.uid() = admin_owner_id);

-- Bookings --------------------------------------------------------------------
-- Students can write only their own bookings. Admins can read/update/delete for ops.
drop policy if exists bookings_select_own_or_admin on public.bookings;
create policy bookings_select_own_or_admin
on public.bookings
for select
to authenticated
using (auth.uid() = student_id or public.is_admin());

drop policy if exists bookings_insert_own on public.bookings;
create policy bookings_insert_own
on public.bookings
for insert
to authenticated
with check (
  auth.uid() = student_id
  and (
    (booking_type = 'group' and captain_id = auth.uid())
    or (booking_type = 'solo' and captain_id is null)
  )
);

drop policy if exists bookings_update_own_or_admin on public.bookings;
create policy bookings_update_own_or_admin
on public.bookings
for update
to authenticated
using (auth.uid() = student_id or public.is_admin())
with check (auth.uid() = student_id or public.is_admin());

drop policy if exists bookings_delete_own_or_admin on public.bookings;
create policy bookings_delete_own_or_admin
on public.bookings
for delete
to authenticated
using (auth.uid() = student_id or public.is_admin());

-- Booking members -------------------------------------------------------------
-- Captains (booking owners) can manage member rows. Members can view/update their own invite status.
drop policy if exists booking_members_select_participant_or_admin on public.booking_members;
create policy booking_members_select_participant_or_admin
on public.booking_members
for select
to authenticated
using (
  member_id = auth.uid()
  or public.is_admin()
  or exists (
    select 1
    from public.bookings b
    where b.id = booking_id and b.student_id = auth.uid()
  )
);

drop policy if exists booking_members_insert_captain_or_admin on public.booking_members;
create policy booking_members_insert_captain_or_admin
on public.booking_members
for insert
to authenticated
with check (
  public.is_admin()
  or exists (
    select 1
    from public.bookings b
    where b.id = booking_id and b.student_id = auth.uid()
  )
);

drop policy if exists booking_members_update_participant_or_admin on public.booking_members;
create policy booking_members_update_participant_or_admin
on public.booking_members
for update
to authenticated
using (
  member_id = auth.uid()
  or public.is_admin()
  or exists (
    select 1
    from public.bookings b
    where b.id = booking_id and b.student_id = auth.uid()
  )
)
with check (
  member_id = auth.uid()
  or public.is_admin()
  or exists (
    select 1
    from public.bookings b
    where b.id = booking_id and b.student_id = auth.uid()
  )
);

drop policy if exists booking_members_delete_captain_or_admin on public.booking_members;
create policy booking_members_delete_captain_or_admin
on public.booking_members
for delete
to authenticated
using (
  public.is_admin()
  or exists (
    select 1
    from public.bookings b
    where b.id = booking_id and b.student_id = auth.uid()
  )
);

-- Subscriptions ---------------------------------------------------------------
-- Students can read own subscription. Admin writes are restricted to admin role.
drop policy if exists subscriptions_select_own_or_admin on public.subscriptions;
create policy subscriptions_select_own_or_admin
on public.subscriptions
for select
to authenticated
using (auth.uid() = student_id or public.is_admin());

drop policy if exists subscriptions_insert_admin_only on public.subscriptions;
create policy subscriptions_insert_admin_only
on public.subscriptions
for insert
to authenticated
with check (public.is_admin());

drop policy if exists subscriptions_update_admin_only on public.subscriptions;
create policy subscriptions_update_admin_only
on public.subscriptions
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists subscriptions_delete_admin_only on public.subscriptions;
create policy subscriptions_delete_admin_only
on public.subscriptions
for delete
to authenticated
using (public.is_admin());

-- Ticket bundles --------------------------------------------------------------
-- Authenticated users can read bundles. Admin writes are restricted to admin role.
drop policy if exists ticket_bundles_select_authenticated on public.ticket_bundles;
create policy ticket_bundles_select_authenticated
on public.ticket_bundles
for select
to authenticated
using (true);

drop policy if exists ticket_bundles_insert_admin_only on public.ticket_bundles;
create policy ticket_bundles_insert_admin_only
on public.ticket_bundles
for insert
to authenticated
with check (public.is_admin());

drop policy if exists ticket_bundles_update_admin_only on public.ticket_bundles;
create policy ticket_bundles_update_admin_only
on public.ticket_bundles
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists ticket_bundles_delete_admin_only on public.ticket_bundles;
create policy ticket_bundles_delete_admin_only
on public.ticket_bundles
for delete
to authenticated
using (public.is_admin());

-- Student ticket balances -----------------------------------------------------
-- Students can read own balance. Admin writes are restricted to admin role.
drop policy if exists student_ticket_balances_select_own_or_admin on public.student_ticket_balances;
create policy student_ticket_balances_select_own_or_admin
on public.student_ticket_balances
for select
to authenticated
using (auth.uid() = student_id or public.is_admin());

drop policy if exists student_ticket_balances_insert_admin_only on public.student_ticket_balances;
create policy student_ticket_balances_insert_admin_only
on public.student_ticket_balances
for insert
to authenticated
with check (public.is_admin());

drop policy if exists student_ticket_balances_update_admin_only on public.student_ticket_balances;
create policy student_ticket_balances_update_admin_only
on public.student_ticket_balances
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists student_ticket_balances_delete_admin_only on public.student_ticket_balances;
create policy student_ticket_balances_delete_admin_only
on public.student_ticket_balances
for delete
to authenticated
using (public.is_admin());

-- Ticket transactions ---------------------------------------------------------
-- Students can read own transactions. Admin writes are restricted to admin role.
drop policy if exists ticket_transactions_select_own_or_admin on public.ticket_transactions;
create policy ticket_transactions_select_own_or_admin
on public.ticket_transactions
for select
to authenticated
using (auth.uid() = student_id or public.is_admin());

drop policy if exists ticket_transactions_insert_admin_only on public.ticket_transactions;
create policy ticket_transactions_insert_admin_only
on public.ticket_transactions
for insert
to authenticated
with check (public.is_admin());

drop policy if exists ticket_transactions_update_admin_only on public.ticket_transactions;
create policy ticket_transactions_update_admin_only
on public.ticket_transactions
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists ticket_transactions_delete_admin_only on public.ticket_transactions;
create policy ticket_transactions_delete_admin_only
on public.ticket_transactions
for delete
to authenticated
using (public.is_admin());

-- Align legacy admin read policy with the shared profiles.role helper.
drop policy if exists example_items_admin_read_all on public.example_items;
create policy example_items_admin_read_all
on public.example_items
for select
to authenticated
using (public.is_admin());
