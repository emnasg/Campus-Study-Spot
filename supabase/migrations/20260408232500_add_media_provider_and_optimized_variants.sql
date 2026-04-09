-- Issue: Add provider metadata for hybrid image CDN + video storage media pipeline.

alter table public.spot_media
  add column if not exists media_provider text not null default 'supabase',
  add column if not exists cloudinary_public_id text,
  add column if not exists optimized_variants jsonb;

-- Keep provider values explicit and constrained.
alter table public.spot_media
  drop constraint if exists spot_media_media_provider_check;

alter table public.spot_media
  add constraint spot_media_media_provider_check
  check (media_provider in ('supabase', 'cloudinary'));

-- Backfill existing rows so legacy media remains valid.
update public.spot_media
set media_provider = 'supabase'
where media_provider is null;
