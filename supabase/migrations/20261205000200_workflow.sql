create function private.audit(p_event text, p_target uuid, p_details jsonb default '{}') returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_logs (actor_id, event, target_id, details)
  values (auth.uid(), p_event, p_target, p_details)
$$;

create function private.classroom(p_student uuid, p_subject uuid, p_timestamp timestamptz) returns uuid
language plpgsql security definer set search_path = '' as $$
declare classroom uuid;
begin
  if p_timestamp is null or p_timestamp > now() then
    raise exception 'Enter a date and time at or before now.' using errcode = '22023';
  end if;
  perform 1 from public.students where id = p_student and active for update;
  if not found then raise exception 'Student is unavailable.' using errcode = '42501'; end if;
  select e.section_id into classroom from public.student_enrollments e
  join public.sections s on s.id = e.section_id and s.active
  join public.subjects sub on sub.id = p_subject and sub.active
  where e.student_id = p_student and e.started_at <= p_timestamp and (e.ended_at is null or p_timestamp < e.ended_at)
  order by e.started_at desc limit 1;
  if classroom is null or not private.assigned(classroom, p_subject) then
    raise exception 'This student, subject and date are outside your classroom assignment.' using errcode = '42501';
  end if;
  return classroom;
end $$;

create function public.save_observation(
  p_student uuid, p_subject uuid, p_indicator uuid, p_observed_at timestamptz, p_remarks text default null, p_id uuid default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare classroom uuid; saved uuid; prior public.behavioral_observations%rowtype;
begin
  if coalesce(private.role()::text, '') not in ('subject_teacher','math_teacher') then
    raise exception 'Only assigned teachers can record observations.' using errcode = '42501';
  end if;
  classroom := private.classroom(p_student, p_subject, p_observed_at);
  if not exists (select from public.behavioral_indicators where id = p_indicator and active and private.approved(validation)) then
    raise exception 'Choose an active, reviewed classroom indicator.' using errcode = '22023';
  end if;
  if p_id is null then
    insert into public.behavioral_observations (student_id, section_id, teacher_id, subject_id, indicator_id, observed_at, remarks)
    values (p_student, classroom, auth.uid(), p_subject, p_indicator, p_observed_at, p_remarks) returning id into saved;
  else
    select * into prior from public.behavioral_observations where id = p_id and teacher_id = auth.uid() for update;
    if not found or not private.assigned(prior.section_id, prior.subject_id)
      or p_student <> prior.student_id or p_subject <> prior.subject_id then
      raise exception 'You may edit your own observations for an assigned class.' using errcode = '42501';
    end if;
    update public.behavioral_observations set section_id = classroom, indicator_id = p_indicator,
      observed_at = p_observed_at, remarks = p_remarks where id = p_id returning id into saved;
  end if;
  perform private.audit(case when p_id is null then 'observation.created' else 'observation.updated' end, saved,
    jsonb_build_object('student_id', p_student, 'before', to_jsonb(prior)));
  return saved;
end $$;

create function private.generate_recommendations(p_gap uuid, p_rule public.rule_versions, p_context jsonb,
  p_competency uuid, p_gap_size numeric) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  saved uuid; evaluations jsonb; activity jsonb; j integer := 0; shortage integer;
  competency public.competencies%rowtype; names text;
begin
  select * into strict competency from public.competencies where id = p_competency;
  select string_agg(name, ', ' order by indicator_id) into names
  from (select distinct on (indicator_id) indicator_id, name from jsonb_to_recordset(p_context)
    as signal(indicator_id uuid, name text) order by indicator_id, name) s;
  with signals as (
    select distinct indicator_id from jsonb_to_recordset(p_context) as x(indicator_id uuid)
  ), scored as (
    select a.id as activity_id, to_jsonb(a) as snapshot, ac.alignment,
      case when names is null then null else b.score end as behavior,
      case when p_rule.difficulty_targets ? a.difficulty then greatest(0, p_rule.difficulty_max -
        round(p_rule.difficulty_max * abs(p_gap_size - (p_rule.difficulty_targets->>a.difficulty)::numeric) / 100)::integer) end as difficulty,
      b.matches,
      case when not a.active then 'inactive' when not private.approved(a.validation) then 'unvalidated'
        when not (p_rule.difficulty_targets ? a.difficulty) then 'difficulty_not_configured'
        when b.excluded then 'behavior_excluded' when p_rule.require_behavior_match and b.missing then 'behavior_match_required' end as excluded
    from public.remedial_activities a join public.remedial_activity_competencies ac on ac.activity_id = a.id
    cross join lateral (
      select sum(coalesce(br.suitability, p_rule.unmatched_behavior_score))::integer as score,
        bool_or(not br.eligible) as excluded, bool_or(br.indicator_id is null) as missing,
        coalesce(jsonb_object_agg(s.indicator_id, jsonb_build_object('eligible', br.eligible,
          'score', coalesce(br.suitability, p_rule.unmatched_behavior_score))), '{}') as matches
      from signals s left join public.remedial_activity_behavioral_rules br
        on br.activity_id = a.id and br.indicator_id = s.indicator_id
    ) b
    where ac.competency_id = p_competency
  ), totals as (
    select *, case when excluded is null then alignment + coalesce(behavior, 0) + difficulty end as total from scored
  )
  select coalesce(jsonb_agg(to_jsonb(t) order by total desc nulls last, activity_id), '[]'),
    greatest(0, 3 - count(total))::integer into evaluations, shortage from totals t;
  insert into public.recommendation_sessions (gap_id, rule_snapshot, observations, candidates, shortage)
    values (p_gap, to_jsonb(p_rule), p_context, evaluations, shortage) returning id into saved;
  for activity in select value from jsonb_array_elements(evaluations) where value->>'total' is not null limit 3 loop
    j := j + 1;
    insert into public.recommendation_items (session_id, activity_id, rank, alignment, behavior, difficulty, activity_snapshot, explanation)
    values (saved, (activity->>'activity_id')::uuid, j, (activity->>'alignment')::integer, (activity->>'behavior')::integer,
      (activity->>'difficulty')::integer, activity->'snapshot',
      format('Addresses %s (%s). Competency alignment earned %s points and difficulty suitability earned %s points.',
        competency.code, competency.name, activity->>'alignment', activity->>'difficulty')
      || case when names is null then '' else format(' Behavioral suitability earned %s points for %s.', activity->>'behavior', names) end);
  end loop;
  perform private.audit('recommendations.generated', saved, jsonb_build_object('gap_id', p_gap, 'shortage', shortage, 'rule_version', p_rule.version));
  return saved;
end $$;

create function public.record_assessment(
  p_student uuid, p_assessment uuid, p_attained numeric, p_maximum numeric, p_assessed_at timestamptz,
  p_remarks text default null, p_intervention uuid default null, p_corrects uuid default null, p_reason text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  instrument public.assessments%rowtype; competency public.competencies%rowtype; rules public.rule_versions%rowtype;
  previous public.assessment_results%rowtype; correction public.assessment_results%rowtype;
  cycle public.interventions%rowtype; old_cycle public.interventions%rowtype;
  classroom uuid; gap_id uuid; session_id uuid; saved uuid; observations jsonb;
  completed_cycle boolean := false;
  cps_raw numeric; gap_size numeric; is_mastered boolean; next_step public.decision;
  improvement numeric; gain numeric; comparison text; gain_note text; event text := 'assessment.created';
begin
  if coalesce(private.role()::text, '') <> 'math_teacher' and not (p_corrects is not null and private.admin()) then
    raise exception 'Only assigned General Mathematics teachers can enter assessment scores.' using errcode = '42501';
  end if;
  if p_attained is null or p_maximum is null or p_maximum <= 0 or p_maximum > 999999.99
    or p_attained < 0 or p_attained > p_maximum or scale(p_attained) > 2 or scale(p_maximum) > 2 then
    raise exception 'Enter scores with up to two decimals. The maximum must be above zero and the attained score must be within it.' using errcode = '22023';
  end if;

  if p_corrects is not null then
    perform 1 from public.students s join public.assessment_results r on r.student_id = s.id
      where r.id = p_corrects for update of s;
    select * into correction from public.assessment_results where id = p_corrects and superseded_at is null for update;
    if not found or not coalesce(private.result_access(p_corrects), false) then
      raise exception 'That assessment revision is unavailable.' using errcode = '42501';
    end if;
    if p_reason is null or length(trim(p_reason)) not between 1 and 2000 then
      raise exception 'Enter a reason for the correction.' using errcode = '22023';
    end if;
    select i.* into old_cycle from public.interventions i join public.learning_gap_records g on g.id = i.gap_id
      where g.result_id = p_corrects for update of i;
    if not private.admin() and (correction.teacher_id <> auth.uid()
      or correction.pretest_id is not null or (old_cycle.id is not null and old_cycle.status <> 'pending_selection')) then
      raise exception 'Ask an administrator to correct this result.' using errcode = '42501';
    end if;
    select exists (
      select from public.assessment_results r join public.learning_gap_records g on g.result_id = r.id
      join public.interventions i on g.id = i.gap_id
      where r.student_id = correction.student_id and r.assessment_id = correction.assessment_id and i.status = 'closed'
    ) into completed_cycle;
    p_student := correction.student_id; p_assessment := correction.assessment_id; p_assessed_at := correction.assessed_at;
    p_remarks := correction.remarks; classroom := correction.section_id; p_intervention := null;
    select intervention_id into p_intervention from public.reassessment_links where result_id = p_corrects;
    event := 'assessment.corrected';
  end if;

  select * into instrument from public.assessments where id = p_assessment;
  select * into competency from public.competencies where id = instrument.competency_id;
  if instrument.id is null or competency.id is null or (p_corrects is null and (
    not instrument.active or not competency.active or not private.approved(instrument.validation)
    or not exists (select from public.subjects where id = competency.subject_id and general_mathematics and active)
  )) then
    raise exception 'Choose an active, reviewed General Mathematics assessment.' using errcode = '22023';
  end if;
  if classroom is null then
    classroom := private.classroom(p_student, competency.subject_id, p_assessed_at);
  elsif not private.admin() and not private.assigned(classroom, competency.subject_id) then
    raise exception 'This assessment is outside your classroom assignment.' using errcode = '42501';
  end if;

  if p_intervention is not null then
    select * into cycle from public.interventions where id = p_intervention for update;
    select r.* into previous from public.assessment_results r join public.learning_gap_records g on g.result_id = r.id
      where g.id = cycle.gap_id;
    if not found or (p_corrects is null and not private.assigned(coalesce(cycle.handoff_section_id, previous.section_id), competency.subject_id)) then
      raise exception 'The intervention is outside your classroom assignment.' using errcode = '42501';
    end if;
    if (p_corrects is null and cycle.status <> 'awaiting_reassessment') or instrument.kind <> 'reassessment'
      or previous.student_id <> p_student or previous.competency_id <> competency.id or p_assessed_at < cycle.completed_at then
      raise exception 'Choose a follow-up assessment for this competency dated after intervention completion.' using errcode = '22023';
    end if;
    if p_corrects is null then event := 'reassessment.submitted'; end if;
  elsif instrument.kind <> 'initial' then
    raise exception 'Open a completed intervention to enter a follow-up assessment.' using errcode = '22023';
  end if;

  select * into rules from public.rule_versions v where
    (p_corrects is not null and v.id = correction.rule_version_id)
    or (p_corrects is null and previous.id is not null and v.id = previous.rule_version_id)
    or (p_corrects is null and previous.id is null and v.competency_id = competency.id and private.approved(v.validation))
    order by v.version desc limit 1;
  if not found then raise exception 'Insufficient data. Ask your administrator to publish an approved mastery rule.' using errcode = '22023'; end if;

  cps_raw := p_attained * 100 / p_maximum;
  is_mastered := p_attained * 100 >= p_maximum * rules.threshold;
  gap_size := greatest(0, (p_maximum * rules.threshold - p_attained * 100) / p_maximum);
  if p_corrects is not null then
    observations := correction.behavior_context;
  else
    select coalesce(jsonb_agg(jsonb_build_object('observation_id', o.id, 'indicator_id', i.id, 'name', i.name,
      'code', i.code, 'subject_id', o.subject_id, 'observed_at', o.observed_at) order by o.observed_at, o.id), '[]')
    into observations from public.behavioral_observations o join public.behavioral_indicators i on i.id = o.indicator_id
    where o.student_id = p_student and o.section_id = classroom and o.observed_at <= p_assessed_at
      and o.observed_at >= p_assessed_at - make_interval(days => rules.lookback_days) and i.active and private.approved(i.validation);
  end if;
  next_step := (case when is_mastered and observations = '[]' then 'regular_instruction'
    when is_mastered then 'behavioral_monitoring' when observations = '[]' then 'competency_remediation'
    else 'contextual_remediation' end)::public.decision;

  if previous.id is not null then
    if instrument.comparability_group is null or instrument.comparability_group is distinct from previous.instrument_snapshot->>'comparability_group'
      or (p_maximum <> previous.maximum and not rules.normalize_different_maxima) then
      comparison := 'incomparable'; gain_note := 'These assessments do not have an approved comparison scale.';
    else
      comparison := case when p_maximum = previous.maximum then 'raw_points' else 'percentage_points' end;
      improvement := case when comparison = 'raw_points' then p_attained - previous.attained
        else cps_raw - previous.attained * 100 / previous.maximum end;
      if previous.attained = previous.maximum then
        gain_note := 'Normalized gain is unavailable because the pretest was already at the maximum.';
      else
        gain := (p_attained * previous.maximum - previous.attained * p_maximum) /
          (p_maximum * (previous.maximum - previous.attained));
      end if;
    end if;
  end if;

  if p_corrects is not null then
    update public.assessment_results set superseded_at = now() where id = p_corrects;
    if old_cycle.id is not null and old_cycle.status not in ('closed','archived') then
      update public.interventions set status = 'archived', closed_at = now() where id = old_cycle.id;
    end if;
  end if;
  insert into public.assessment_results (student_id, section_id, teacher_id, assessment_id, competency_id, rule_version_id,
    instrument_snapshot, assessed_at, attained, maximum, remarks, cps, mastered, gap, decision, behavior_context,
    pretest_id, improvement, normalized_gain, comparison, gain_note, corrects_id)
  values (p_student, classroom, auth.uid(), instrument.id, competency.id, rules.id,
    case when p_corrects is null then to_jsonb(instrument) || jsonb_build_object('competency_name', competency.name, 'competency_code', competency.code)
      else correction.instrument_snapshot end, p_assessed_at, p_attained, p_maximum, p_remarks, cps_raw, is_mastered, gap_size,
    next_step, observations, previous.id, improvement, gain, comparison, gain_note, p_corrects) returning id into saved;

  if cycle.id is not null then
    insert into public.reassessment_links values (cycle.id, saved);
    if p_corrects is null then
      update public.interventions set status = 'closed', closed_at = now() where id = cycle.id;
    end if;
  end if;
  if not is_mastered then
    insert into public.learning_gap_records (result_id) values (saved) returning id into gap_id;
    if not completed_cycle then
      session_id := private.generate_recommendations(gap_id, rules, observations, competency.id, gap_size);
      insert into public.interventions (gap_id, session_id, handoff_section_id) values (gap_id, session_id, old_cycle.handoff_section_id);
    end if;
  end if;
  perform private.audit(event, saved, jsonb_build_object('student_id', p_student, 'corrects_id', p_corrects, 'reason', p_reason,
    'intervention_id', p_intervention, 'decision', next_step, 'rule_version_id', rules.id));
  return saved;
end $$;

create function public.record_class_scores(p_section uuid, p_assessment uuid, p_maximum numeric, p_assessed_at timestamptz, p_scores jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare item record; saved integer := 0; subject uuid;
begin
  if jsonb_typeof(p_scores) is distinct from 'object' or p_scores = '{}' or (select count(*) from jsonb_each(p_scores)) > 200 then
    raise exception 'Enter between one and 200 student scores.' using errcode = '22023';
  end if;
  select c.subject_id into subject from public.assessments a join public.competencies c on c.id = a.competency_id
  where a.id = p_assessment and a.kind = 'initial';
  if subject is null or coalesce(private.role()::text, '') <> 'math_teacher' or not private.assigned(p_section, subject) then
    raise exception 'Choose an initial assessment for an assigned mathematics class.' using errcode = '42501';
  end if;
  for item in select key::uuid student, value from jsonb_each_text(p_scores) order by key loop
    if private.classroom(item.student, subject, p_assessed_at) is distinct from p_section then
      raise exception 'A student was not enrolled in this section on the assessment date.' using errcode = '22023';
    end if;
    perform public.record_assessment(item.student, p_assessment, item.value::numeric, p_maximum, p_assessed_at);
    saved := saved + 1;
  end loop;
  return saved;
end $$;

create function public.change_intervention(
  p_id uuid, p_action text, p_item uuid default null, p_timestamp timestamptz default null, p_notes text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  cycle public.interventions%rowtype; result public.assessment_results%rowtype; gap_record public.learning_gap_records%rowtype;
  activity public.remedial_activities%rowtype; subject uuid; receiving uuid; rules public.rule_versions%rowtype;
  next_session uuid; changed text := p_action;
begin
  select * into cycle from public.interventions where id = p_id for update;
  select * into gap_record from public.learning_gap_records where id = cycle.gap_id;
  select * into result from public.assessment_results where id = gap_record.result_id;
  select subject_id into subject from public.competencies where id = result.competency_id;
  if cycle.id is null or (
    not (p_action = 'handoff' and private.admin()) and
    (coalesce(private.role()::text, '') <> 'math_teacher' or not private.assigned(coalesce(cycle.handoff_section_id, result.section_id), subject))
  ) then raise exception 'This intervention is outside your classroom assignment.' using errcode = '42501'; end if;
  if result.superseded_at is not null or cycle.status in ('closed','archived') then
    raise exception 'This intervention is no longer open.' using errcode = '22023';
  end if;

  if p_action = 'select' and cycle.status = 'pending_selection' then
    select a.* into activity from public.recommendation_items ri join public.remedial_activities a on a.id = ri.activity_id
      where ri.id = p_item and ri.session_id = cycle.session_id for share of a;
    if not found or not activity.active or not private.approved(activity.validation) then
      raise exception 'Choose a currently available activity from this recommendation list.' using errcode = '22023';
    end if;
    update public.interventions set item_id = p_item, status = 'selected', teacher_id = auth.uid(), selected_at = now() where id = p_id;
  elsif p_action = 'start' and cycle.status = 'selected' then
    select a.* into activity from public.recommendation_items ri join public.remedial_activities a on a.id = ri.activity_id
      where ri.id = cycle.item_id for share of a;
    if not found or not activity.active or not private.approved(activity.validation) then
      raise exception 'This activity is unavailable. Refresh the recommendations before starting.' using errcode = '22023';
    end if;
    if p_timestamp is null or p_timestamp < greatest(gap_record.identified_at, cycle.selected_at) or p_timestamp > now() then
      raise exception 'Enter an actual start after gap identification and activity selection, at or before now.' using errcode = '22023';
    end if;
    update public.interventions set status = 'in_progress', started_at = p_timestamp,
      timeliness_hours = extract(epoch from (p_timestamp - gap_record.identified_at)) / 3600 where id = p_id;
  elsif p_action = 'complete' and cycle.status = 'in_progress' then
    if p_timestamp is null or p_timestamp < cycle.started_at or p_timestamp > now() then
      raise exception 'Enter an actual completion at or after the start and at or before now.' using errcode = '22023';
    end if;
    update public.interventions set status = 'awaiting_reassessment', completed_at = p_timestamp, notes = coalesce(p_notes, notes) where id = p_id;
  elsif p_action = 'notes' and cycle.status in ('selected','in_progress','awaiting_reassessment') then
    update public.interventions set notes = p_notes where id = p_id;
  elsif p_action = 'refresh' and cycle.status in ('pending_selection','selected') then
    if cycle.item_id is not null and exists (
      select from public.remedial_activities a join public.recommendation_items ri on ri.activity_id = a.id
      where ri.id = cycle.item_id and a.active and private.approved(a.validation)
    ) then raise exception 'The selected activity is still available.' using errcode = '22023'; end if;
    select * into strict rules from public.rule_versions where id = result.rule_version_id;
    next_session := private.generate_recommendations(cycle.gap_id, rules, result.behavior_context,
      result.competency_id, greatest(0, (result.maximum * rules.threshold - result.attained * 100) / result.maximum));
    update public.interventions set session_id = next_session, item_id = null, teacher_id = null,
      selected_at = null, status = 'pending_selection' where id = p_id;
  elsif p_action = 'handoff' then
    select section_id into receiving from public.student_enrollments where student_id = result.student_id and ended_at is null;
    if receiving is null or receiving = coalesce(cycle.handoff_section_id, result.section_id) or not exists (
      select from public.teacher_assignments a join public.profiles p on p.id = a.teacher_id
      where a.section_id = receiving and a.subject_id = subject and a.active and p.active and p.role = 'math_teacher'
    ) then raise exception 'Assign a mathematics teacher in the receiving section before handing off this intervention.' using errcode = '22023'; end if;
    update public.interventions set handoff_section_id = nullif(receiving, result.section_id) where id = p_id;
  else
    raise exception 'This intervention changed. Refresh it and review the available actions.' using errcode = '22023';
  end if;
  perform private.audit('intervention.' || changed, p_id, jsonb_build_object('item_id', p_item, 'actual_at', p_timestamp,
    'previous_status', cycle.status, 'receiving_section', receiving, 'previous_session', cycle.session_id));
  return p_id;
end $$;

revoke execute on function public.save_observation, public.record_assessment, public.record_class_scores,
  public.change_intervention from public, anon;
grant execute on function public.save_observation, public.record_assessment, public.record_class_scores,
  public.change_intervention to authenticated;
