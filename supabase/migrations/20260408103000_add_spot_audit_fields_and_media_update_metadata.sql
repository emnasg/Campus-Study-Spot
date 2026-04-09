-- Issue: Add creator/updater audit metadata for spot inventory and spot media.

alter table public.spots
  add column if not exists created_by uuid references public.profiles (id) on delete restrict,
  add column if not exists updated_by uuid references public.profiles (id) on delete restrict;

update public.spots
set created_by = admin_owner_id
where created_by is null;

update public.spots
set updated_by = coalesce(updated_by, admin_owner_id)
where updated_by is null;

alter table public.spots
  alter column created_by set not null,
  alter column updated_by set not null;

alter table public.spot_media
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists updated_by uuid references public.profiles (id) on delete set null;

update public.spot_media
set updated_at = created_at
where updated_at is null;

drop trigger if exists spot_media_set_updated_at on public.spot_media;
create trigger spot_media_set_updated_at
before update on public.spot_media
for each row
execute function public.set_updated_at();
