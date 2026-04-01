-- =============================================================================
-- Allow students to self-insert their own subscription row
-- =============================================================================
-- The previous policy (subscriptions_insert_admin_only) blocked students from
-- creating their own subscription when selecting a plan on the pricing page.
-- This migration adds a separate INSERT policy so students can insert a row
-- only for themselves (student_id must equal their own auth.uid()).
-- Admin insert is preserved by the existing admin-only policy.
-- =============================================================================

drop policy if exists subscriptions_insert_own on public.subscriptions;
create policy subscriptions_insert_own
on public.subscriptions
for insert
to authenticated
with check (auth.uid() = student_id);
