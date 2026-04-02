-- =============================================================================
-- Allow service_role to update and insert subscription rows
-- =============================================================================
-- The Stripe webhook handler runs as an unauthenticated server-to-server request
-- (no Supabase JWT / auth.uid()). All previous UPDATE policies require either
-- is_admin() or a matching auth.uid(), which are both null in this context,
-- causing every webhook-triggered subscription update to be silently blocked
-- by RLS.
--
-- This migration grants the service_role (used exclusively in trusted server
-- contexts such as webhook handlers) unrestricted UPDATE and INSERT access on
-- the subscriptions table. The service_role key is never exposed to the browser
-- and the webhook endpoint is protected by Stripe signature verification.
-- =============================================================================

drop policy if exists subscriptions_update_service_role on public.subscriptions;
create policy subscriptions_update_service_role
on public.subscriptions
for update
to service_role
using (true)
with check (true);

drop policy if exists subscriptions_insert_service_role on public.subscriptions;
create policy subscriptions_insert_service_role
on public.subscriptions
for insert
to service_role
with check (true);

drop policy if exists subscriptions_select_service_role on public.subscriptions;
create policy subscriptions_select_service_role
on public.subscriptions
for select
to service_role
using (true);
