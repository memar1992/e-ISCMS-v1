create table public.school_logo (
  id boolean primary key default true check (id),
  data_url text not null
);

alter table public.school_logo enable row level security;
revoke all on table public.school_logo from public, anon, authenticated;
grant select on table public.school_logo to authenticated;
create policy read_school_logo on public.school_logo for select to authenticated
  using ((select private.role()) is not null);

create function public.set_school_logo(p_logo text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  image bytea;
  image_type text;
begin
  if not private.admin() then
    raise exception 'Administrator access required.' using errcode = '42501';
  end if;

  if p_logo is null then
    delete from public.school_logo where id;
    if found then perform private.audit('settings.logo_removed', null); end if;
    return;
  end if;

  if length(p_logo) > (1048576 + 2) / 3 * 4 + 23 then
    raise exception 'Image exceeds 1 MB.' using errcode = '22023';
  end if;

  image_type := split_part(p_logo, ',', 1);
  image := decode(substr(p_logo, strpos(p_logo, ',') + 1), 'base64');
  if octet_length(image) > 1048576 or not (
    (image_type = 'data:image/png;base64' and substring(image for 8) = '\x89504e470d0a1a0a'::bytea) or
    (image_type = 'data:image/jpeg;base64' and substring(image for 3) = '\xffd8ff'::bytea) or
    (image_type = 'data:image/webp;base64' and substring(image for 4) = '\x52494646'::bytea
      and substring(image from 9 for 4) = '\x57454250'::bytea)
  ) then
    raise exception 'Image format is unsupported.' using errcode = '22023';
  end if;

  insert into public.school_logo (data_url) values (p_logo)
  on conflict (id) do update set data_url = excluded.data_url;
  perform private.audit('settings.logo_uploaded', null);
exception when invalid_parameter_value then
  raise exception 'Choose a valid PNG, JPEG, or WebP image up to 1 MB.' using errcode = '22023';
end $$;

revoke execute on function public.set_school_logo from public, anon;
grant execute on function public.set_school_logo to authenticated;
