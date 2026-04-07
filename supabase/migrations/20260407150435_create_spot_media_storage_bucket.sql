-- Issue: Create private storage bucket and object policies for spot media.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'spot-media',
  'spot-media',
  false,
  52428800,
  array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'video/mp4',
    'video/webm'
  ]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists spot_media_objects_select_authenticated on storage.objects;
create policy spot_media_objects_select_authenticated
on storage.objects
for select
to authenticated
using (bucket_id = 'spot-media');

drop policy if exists spot_media_objects_insert_admin_owner on storage.objects;
create policy spot_media_objects_insert_admin_owner
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'spot-media'
  and public.is_admin()
  and exists (
    select 1
    from public.spots s
    where s.id::text = split_part(name, '/', 1)
      and s.admin_owner_id = auth.uid()
  )
);

drop policy if exists spot_media_objects_update_admin_owner on storage.objects;
create policy spot_media_objects_update_admin_owner
on storage.objects
for update
to authenticated
using (
  bucket_id = 'spot-media'
  and public.is_admin()
  and exists (
    select 1
    from public.spots s
    where s.id::text = split_part(name, '/', 1)
      and s.admin_owner_id = auth.uid()
  )
)
with check (
  bucket_id = 'spot-media'
  and public.is_admin()
  and exists (
    select 1
    from public.spots s
    where s.id::text = split_part(name, '/', 1)
      and s.admin_owner_id = auth.uid()
  )
);

drop policy if exists spot_media_objects_delete_admin_owner on storage.objects;
create policy spot_media_objects_delete_admin_owner
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'spot-media'
  and public.is_admin()
  and exists (
    select 1
    from public.spots s
    where s.id::text = split_part(name, '/', 1)
      and s.admin_owner_id = auth.uid()
  )
);
