-- Issue: Add draft workflow support for admin-created spots.

alter type public.spot_status add value if not exists 'draft';
