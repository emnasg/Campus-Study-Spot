-- Security hardening: prevent direct authenticated RPC access to profile email resolver.
-- This function is intended for trusted server-side use via service-role only.

revoke execute on function public.resolve_profile_ids_by_emails(text[]) from public;
revoke execute on function public.resolve_profile_ids_by_emails(text[]) from authenticated;
grant execute on function public.resolve_profile_ids_by_emails(text[]) to service_role;
