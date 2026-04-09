-- Issue: Allow admins to pick a default media item (image or video) and store optional video thumbnail metadata.

alter table public.spot_media
  add column if not exists is_default_media boolean not null default false,
  add column if not exists video_thumbnail_url text;

create unique index if not exists spot_media_one_default_per_spot_idx
  on public.spot_media (spot_id)
  where is_default_media;

-- Backfill: choose the first media item per spot as default when none exists.
with ranked_media as (
  select
    sm.id,
    sm.spot_id,
    row_number() over (
      partition by sm.spot_id
      order by sm.display_order asc, sm.created_at asc, sm.id asc
    ) as rank_position
  from public.spot_media sm
),
spots_missing_default as (
  select distinct rm.spot_id
  from ranked_media rm
  where not exists (
    select 1
    from public.spot_media existing
    where existing.spot_id = rm.spot_id
      and existing.is_default_media = true
  )
)
update public.spot_media sm
set is_default_media = true
from ranked_media rm
join spots_missing_default missing
  on missing.spot_id = rm.spot_id
where sm.id = rm.id
  and rm.rank_position = 1;