create table private.rate_limits (
  actor uuid not null,
  bucket text not null,
  window_start timestamptz not null,
  requests integer not null,
  primary key (actor, bucket)
);
create function public.account_request() returns void
language plpgsql security definer set search_path = '' as $$
declare current_count integer;
begin
  if not private.admin() then raise exception 'Administrator access required.' using errcode = '42501'; end if;
  insert into private.rate_limits values (auth.uid(), 'accounts', now(), 1)
  on conflict (actor, bucket) do update set
    requests = case when private.rate_limits.window_start + interval '1 minute' <= now() then 1 else private.rate_limits.requests + 1 end,
    window_start = case when private.rate_limits.window_start + interval '1 minute' <= now() then now() else private.rate_limits.window_start end
  returning requests into current_count;
  if current_count > 12 then raise exception 'Too many account requests. Try again in a minute.' using errcode = 'PT429'; end if;
end $$;

create function private.new_auth_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare actor uuid; target_role public.app_role;
begin
  if new.raw_app_meta_data ? 'eiscms_role' then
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
create trigger eiscms_auth_profile after insert on auth.users for each row execute function private.new_auth_profile();

create function public.configure_school(p_resource text, p_data jsonb, p_id uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  target text; cols text; expr text; allowed text[]; key text; payload jsonb; before_data jsonb; after_data jsonb;
  saved uuid := coalesce(p_id, gen_random_uuid()); row_item jsonb; section uuid; started timestamptz; enrolled public.student_enrollments%rowtype;
  review public.validation_state; school_demo boolean; event text;
begin
  if not private.admin() then raise exception 'Administrator access required.' using errcode = '42501'; end if;
  select demo into school_demo from public.system_settings;
  if jsonb_typeof(p_data) is distinct from 'object' then raise exception 'Enter valid configuration values.' using errcode = '22023'; end if;
  if p_resource = 'system-settings' then
    if not exists (select from pg_timezone_names where name = p_data->>'timezone') or
      length(trim(coalesce(p_data->>'school_name',''))) not between 1 and 120 then
      raise exception 'Enter a school name and a valid IANA time zone.' using errcode = '22023';
    end if;
    select to_jsonb(t) into before_data from public.system_settings t where id for update;
    update public.system_settings t set school_name = trim(p_data->>'school_name'), timezone = p_data->>'timezone'
      where id returning to_jsonb(t) into after_data;
    perform private.audit('settings.updated', null, jsonb_build_object('before', before_data, 'after', after_data));
    return null;
  end if;

  case p_resource
    when 'users' then target := 'profiles'; allowed := array['name','role','active'];
    when 'students' then target := 'students'; allowed := array['identifier','name','active'];
    when 'sections' then target := 'sections'; allowed := array['name','grade_level','academic_year','active'];
    when 'subjects' then target := 'subjects'; allowed := array['code','name','general_mathematics','active'];
    when 'competencies' then target := 'competencies'; allowed := array['subject_id','code','name','description','active'];
    when 'teacher-assignments' then target := 'teacher_assignments'; allowed := array['teacher_id','section_id','subject_id','active'];
    when 'assessment-instruments' then target := 'assessments'; allowed := array['competency_id','code','title','kind','comparability_group','active','validation','validation_reference'];
    when 'behavioral-indicators' then target := 'behavioral_indicators'; allowed := array['code','name','definition','active','validation','validation_reference'];
    when 'educational-rules' then target := 'rule_versions'; allowed := array['competency_id','version','label','threshold','lookback_days','require_behavior_match',
      'unmatched_behavior_score','difficulty_max','difficulty_targets','alignment_rubric','behavior_rubric','normalize_different_maxima','validation','validation_reference','published_by'];
    when 'remedial-activities' then target := 'remedial_activities'; allowed := array['title','description','instructions','objectives','materials',
      'difficulty','duration_minutes','active','validation','validation_reference'];
    else raise exception 'Configuration resource does not exist.' using errcode = '22023';
  end case;
  if (p_resource = 'users' and p_id is null) or (p_resource = 'educational-rules' and p_id is not null) then
    raise exception 'Create accounts through Auth and publish rule changes as a new version.' using errcode = '22023';
  end if;
  if p_id is not null then
    execute format('select to_jsonb(t) from public.%I t where id = $1 for update', target) into before_data using p_id;
    if before_data is null then raise exception 'This record is unavailable.' using errcode = 'PT404'; end if;
  end if;
  payload := coalesce(before_data, '{}') || p_data;

  if p_resource = 'users' then
    if p_id = auth.uid() and (payload->>'role' <> 'administrator' or not (payload->>'active')::boolean) then
      raise exception 'An administrator cannot remove their own access.' using errcode = '42501';
    end if;
    if payload->>'role' = 'administrator' and exists (select from public.teacher_assignments where teacher_id = p_id and active) then
      raise exception 'Disable this teacher’s classroom assignments before changing their role to administrator.' using errcode = '22023';
    end if;
  elsif p_resource = 'teacher-assignments' then
    if not exists (select from public.profiles where id = (payload->>'teacher_id')::uuid and role in ('math_teacher','subject_teacher')) then
      raise exception 'Choose a teacher for this assignment.' using errcode = '22023';
    end if;
  elsif p_resource = 'competencies' and before_data is not null and before_data->>'subject_id' <> payload->>'subject_id'
    and exists (select from public.assessment_results where competency_id = p_id) then
    raise exception 'Create a new competency to change the subject of recorded assessments.' using errcode = '22023';
  elsif p_resource = 'assessment-instruments' and before_data is not null
    and exists (select from public.assessment_results where assessment_id = p_id)
    and (payload->>'competency_id' <> before_data->>'competency_id' or payload->>'kind' <> before_data->>'kind'
      or payload->>'comparability_group' is distinct from before_data->>'comparability_group') then
    raise exception 'Create a new instrument to change the competency, type or comparison group of recorded assessments.' using errcode = '22023';
  end if;

  if 'validation' = any(allowed) then
    review := (payload->>'validation')::public.validation_state;
    if (school_demo and review = 'approved') or (not school_demo and review = 'demonstration') then
      raise exception 'Choose a review status for this workspace.' using errcode = '22023';
    end if;
    if review = 'approved' and length(trim(coalesce(payload->>'validation_reference',''))) not between 1 and 500 then
      raise exception 'Enter the expert review reference.' using errcode = '22023';
    end if;
  end if;

  if p_resource = 'educational-rules' then
    perform 1 from public.competencies where id = (payload->>'competency_id')::uuid for update;
    if not found then raise exception 'Choose a competency.' using errcode = '22023'; end if;
    if jsonb_typeof(payload->'difficulty_targets') is distinct from 'object' or payload->'difficulty_targets' = '{}' then
      raise exception 'Set at least one difficulty target.' using errcode = '22023';
    end if;
    for key, row_item in select * from jsonb_each(payload->'difficulty_targets') loop
      if key !~ '^[a-z][a-z0-9_-]{0,39}$' or jsonb_typeof(row_item) <> 'number' or (row_item::text)::numeric not between 0 and 100 then
        raise exception 'Use named difficulty classes with targets between zero and 100.' using errcode = '22023';
      end if;
    end loop;
    payload := payload || jsonb_build_object('published_by', auth.uid(), 'version', 1 + coalesce(
      (select max(version) from public.rule_versions where competency_id = (payload->>'competency_id')::uuid), 0));
  end if;

  select string_agg(format('%I', v), ', '), string_agg(format('t.%I', v), ', ')
  into cols, expr from unnest(allowed) as v where payload ? v;
  if cols is null then raise exception 'Enter at least one change.' using errcode = '22023'; end if;
  if p_id is null then
    execute format('insert into public.%1$I as x (id, %2$s) select $1, %3$s from jsonb_populate_record(null::public.%1$I, $2) t returning to_jsonb(x)',
      target, cols, expr) into after_data using saved, payload;
  else
    execute format('update public.%1$I x set (%2$s) = (select %3$s from jsonb_populate_record(null::public.%1$I, $2) t) where x.id = $1 returning to_jsonb(x)',
      target, cols, expr) into after_data using saved, payload;
  end if;

  if p_resource = 'students' and (p_id is null or p_data ? 'section_id') then
    section := (p_data->>'section_id')::uuid;
    if not exists (select from public.sections where id = section and active) then
      raise exception 'Choose an active section.' using errcode = '22023';
    end if;
    select * into enrolled from public.student_enrollments where student_id = saved and ended_at is null;
    if enrolled.section_id is distinct from section then
      started := case when enrolled.id is null then coalesce((p_data->>'enrolled_at')::timestamptz, now()) else now() end;
      if started > now() then raise exception 'The enrollment date must be at or before now.' using errcode = '22023'; end if;
      update public.student_enrollments set ended_at = started where id = enrolled.id;
      insert into public.student_enrollments (student_id, section_id, started_at) values (saved, section, started);
      after_data := after_data || jsonb_build_object('section_id', section);
      before_data := before_data || jsonb_build_object('section_id', enrolled.section_id);
    end if;
  elsif p_resource = 'remedial-activities' then
    if p_id is null or p_data ? 'alignments' then
      if jsonb_typeof(p_data->'alignments') is distinct from 'array' or p_data->'alignments' = '[]' then
        raise exception 'Link at least one competency to the activity.' using errcode = '22023';
      end if;
      delete from public.remedial_activity_competencies where activity_id = saved;
      insert into public.remedial_activity_competencies
        select saved, x.competency_id, x.alignment from jsonb_to_recordset(p_data->'alignments') as x(competency_id uuid, alignment integer);
    end if;
    if p_data ? 'behavior_rules' then
      delete from public.remedial_activity_behavioral_rules where activity_id = saved;
      insert into public.remedial_activity_behavioral_rules
        select saved, x.indicator_id, x.eligible, x.suitability
        from jsonb_to_recordset(p_data->'behavior_rules') as x(indicator_id uuid, eligible boolean, suitability integer);
    end if;
  end if;
  event := case when p_resource = 'users' then 'user.permissions_changed'
    when p_resource = 'educational-rules' then 'rules.published'
    when p_resource = 'remedial-activities' and
      (before_data->>'validation', before_data->>'validation_reference') is distinct from (after_data->>'validation', after_data->>'validation_reference')
      then 'activity.validation_changed'
    else p_resource || case when p_id is null then '.created' else '.updated' end end;
  perform private.audit(event, saved, jsonb_build_object('before', before_data, 'after', after_data,
    'alignments', p_data->'alignments', 'behavior_rules', p_data->'behavior_rules'));
  return saved;
end $$;

revoke execute on function public.account_request, public.configure_school from public, anon;
grant execute on function public.account_request, public.configure_school to authenticated;
