-- Issue: Ensure setting default media is atomic so spots are never left without a default due to interleaved writes.

create or replace function public.set_default_spot_media(
  p_spot_id uuid,
  p_media_id uuid,
  p_updated_by uuid
)
returns setof public.spot_media
language plpgsql
security invoker
set search_path = public
as $$
begin
  update public.spot_media sm
  set
    is_default_media = (sm.id = p_media_id),
    updated_by = p_updated_by
  where sm.spot_id = p_spot_id
    and exists (
      select 1
      from public.spot_media target
      where target.spot_id = p_spot_id
        and target.id = p_media_id
    )
    and (sm.id = p_media_id or sm.is_default_media = true);

  return query
  select *
  from public.spot_media sm
  where sm.spot_id = p_spot_id
    and sm.id = p_media_id
    and sm.is_default_media = true
  limit 1;
end;
$$;

grant execute on function public.set_default_spot_media(uuid, uuid, uuid) to authenticated;
