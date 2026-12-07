create or replace function private.new_auth_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare actor uuid; target_role public.app_role;
begin
  if new.raw_app_meta_data ? 'eiscms_role' and not exists (select from public.profiles where id = new.id) then
    actor := (new.raw_app_meta_data->>'eiscms_actor')::uuid;
    target_role := (new.raw_app_meta_data->>'eiscms_role')::public.app_role;
    if not exists (select from public.profiles where id = actor and active and role = 'administrator') then
      raise exception 'Administrator access required.' using errcode = '42501';
    end if;
    insert into public.profiles (id, email, name, role, active)
    values (new.id, new.email, new.raw_app_meta_data->>'eiscms_name', target_role, true);
    insert into public.audit_logs (actor_id, event, target_id, details)
    values (actor, 'user.created', new.id, jsonb_build_object('role', target_role));
  end if;
  return new;
end $$;

-- GoTrue adds administrator metadata after inserting the user.
drop trigger eiscms_auth_profile on auth.users;
create trigger eiscms_auth_profile after insert or update of raw_app_meta_data on auth.users
for each row execute function private.new_auth_profile();
