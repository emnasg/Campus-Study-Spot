-- Issue: Persist spot media metadata with owner-scoped RLS.

do $$ begin
  create type public.spot_media_type as enum ('image', 'video');
exception
  when duplicate_object then null;
end $$;

create table if not exists public.spot_media (
  id uuid primary key default gen_random_uuid(),
  spot_id uuid not null references public.spots (id) on delete cascade,
  storage_path text not null,
  media_type public.spot_media_type not null,
  display_order integer not null default 0 check (display_order >= 0),
  uploaded_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (spot_id, storage_path)
);

create index if not exists spot_media_spot_id_display_order_idx
  on public.spot_media (spot_id, display_order asc, created_at asc);

alter table public.spot_media enable row level security;

drop policy if exists spot_media_select_authenticated on public.spot_media;
create policy spot_media_select_authenticated
on public.spot_media
for select
to authenticated
using (true);

drop policy if exists spot_media_insert_admin_owner on public.spot_media;
create policy spot_media_insert_admin_owner
on public.spot_media
for insert
to authenticated
with check (
  public.is_admin()
  and uploaded_by = auth.uid()
  and exists (
    select 1
    from public.spots s
    where s.id = spot_id
      and s.admin_owner_id = auth.uid()
  )
);

drop policy if exists spot_media_update_admin_owner on public.spot_media;
create policy spot_media_update_admin_owner
on public.spot_media
for update
to authenticated
using (
  public.is_admin()
  and exists (
    select 1
    from public.spots s
    where s.id = spot_id
      and s.admin_owner_id = auth.uid()
  )
)
with check (
  public.is_admin()
  and exists (
    select 1
    from public.spots s
    where s.id = spot_id
      and s.admin_owner_id = auth.uid()
  )
);

drop policy if exists spot_media_delete_admin_owner on public.spot_media;
create policy spot_media_delete_admin_owner
on public.spot_media
for delete
to authenticated
using (
  public.is_admin()
  and exists (
    select 1
    from public.spots s
    where s.id = spot_id
      and s.admin_owner_id = auth.uid()
  )
);
