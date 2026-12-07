do $$
declare
  administrator uuid; teacher uuid; math uuid; subject uuid; learner uuid;
  sections uuid[] := '{}'; subjects uuid[] := '{}'; competencies uuid[] := '{}';
  initial uuid[] := '{}'; followup uuid[] := '{}'; indicators uuid[] := '{}'; activity uuid; result uuid;
  first_section uuid; cid uuid; gap uuid; work uuid; item uuid; mapped uuid; identity uuid; picked uuid; current_section uuid;
  i integer; j integer; k integer; email text; names text[] := array[
    'General Mathematics','Science','English','Filipino','Social Studies','Physical Education','Research','ICT'];
  given text[] := array['Ari','Bela','Cai','Dani','Eli','Faye','Gia','Hali','Ivo','Jessa','Kai','Lia','Mika','Nico','Oli','Pia','Quin','Rafi','Sari'];
  topics text[] := array['Evaluate functions','Solve rational equations','Interpret simple interest'];
  dates timestamptz; observed timestamptz; attained numeric; admin_email text := 'admin@eiscms.test';
  formats text[] := array['Worked example','Paired practice','Guided error check','Independent practice'];
begin
  lock table public.system_settings in exclusive mode;
  if (select demo from public.system_settings) or exists (select from public.profiles)
    or exists (select from public.students) or exists (select from public.subjects)
    or exists (select from auth.users) then
    raise exception 'The demo requires an empty local eiscms-v1 database.';
  end if;
  update public.system_settings set demo=true, school_name='Community Senior High School';
  for i in 0..8 loop
    email := case when i = 0 then admin_email when i = 1 then 'math@eiscms.test' else format('teacher%s@eiscms.test', i - 1) end;
    identity := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, confirmation_token, recovery_token, email_change, email_change_token_new, created_at, updated_at)
    values ('00000000-0000-0000-0000-000000000000', identity, 'authenticated', 'authenticated', email,
      extensions.crypt('Demo-only-ISCMS-2026!', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', '{}', '', '', '', '', now(), now());
    insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (identity::text, identity, jsonb_build_object('sub', identity, 'email', email, 'email_verified', true), 'email', now(), now(), now());
    insert into public.profiles (id, email, name, role) values (identity, email,
      case when i = 0 then 'School Administrator' when i = 1 then 'Alex Rivera' else format('Subject Teacher %s', i - 1) end,
      case when i = 0 then 'administrator'::public.app_role when i = 1 then 'math_teacher'::public.app_role else 'subject_teacher'::public.app_role end);
    if i = 0 then administrator := identity; continue; end if;
    if i = 1 then
      math := identity;
      insert into public.sections (name, grade_level, academic_year) values ('Acacia', 11, '2026–2027') returning id into first_section;
      sections := array_append(sections, first_section);
      insert into public.sections (name, grade_level, academic_year) values ('Narra', 11, '2026–2027') returning id into first_section;
      sections := array_append(sections, first_section);
    end if;
    insert into public.subjects (code, name, general_mathematics) values ('SUB-' || i, names[i], i = 1) returning id into subject;
    subjects := array_append(subjects, subject);
    foreach current_section in array sections loop
      if i = 1 or current_section = sections[(i % 2) + 1] then
        insert into public.teacher_assignments (teacher_id, section_id, subject_id) values (identity, current_section, subject);
      end if;
    end loop;
  end loop;

  i := 0;
  foreach email in array array['Attention shifted during independent work', 'Limited participation during discussion',
    'Delayed start after a task prompt', 'Class activity remained incomplete', 'Requested repeated instruction'] loop
    i := i + 1;
    insert into public.behavioral_indicators (code, name, definition, validation)
    values ('DEMO-B' || i, email, 'Illustrative classroom event. Describe what you observed.', 'demonstration')
    returning id into mapped;
    indicators := array_append(indicators, mapped);
  end loop;

  for i in 1..3 loop
    insert into public.competencies (subject_id, code, name, description)
    values (subjects[1], 'DEMO-GM' || i, topics[i], 'Fictional example competency for a General Mathematics classroom.')
    returning id into cid;
    competencies := array_append(competencies, cid);
    insert into public.rule_versions (competency_id, version, label, threshold, lookback_days, require_behavior_match,
      unmatched_behavior_score, difficulty_max, difficulty_targets, alignment_rubric, behavior_rubric, normalize_different_maxima,
      validation, published_by)
    values (cid, 1, 'Illustrative rule 1', 75, 30, true, 0, 20, '{"foundation":40,"guided":20,"independent":5}',
      'Example scores 20 for a worked example, 19 for paired practice, 18 for error checks and 17 for independent practice.',
      'Guided activities receive 5 to 7 points. Independent practice is excluded when an observation applies.',
      true, 'demonstration', administrator);
    for j in 1..4 loop
      insert into public.assessments (competency_id, code, title, kind, comparability_group, validation)
      values (cid, format('DEMO-GM%s-%s',i,j), topics[i] || case when j = 1 then ' · Formative assessment' else ' · Follow-up ' || (j - 1) end,
        case when j = 1 then 'initial'::public.assessment_kind else 'reassessment'::public.assessment_kind end,
        'DEMO-GM' || i, 'demonstration') returning id into mapped;
      if j = 1 then initial := array_append(initial, mapped); end if;
      if j = 2 then followup := array_append(followup, mapped); end if;
      insert into public.remedial_activities (title, description, instructions, objectives, materials, difficulty, duration_minutes, validation)
      values (formats[j] || ' · ' || topics[i], 'Practice one part of the competency with guided feedback.',
        'Review one example together. Ask the student to solve a related exercise and explain each step. Give feedback on the final answer.',
        topics[i] || ' using a worked example and an independent response.', 'Printed exercise sheet, pencil',
        (array['foundation','guided','guided','independent'])[j], 10 + j * 5, 'demonstration')
        returning id into activity;
      insert into public.remedial_activity_competencies values (activity, cid, 21 - j);
      foreach mapped in array indicators loop
        insert into public.remedial_activity_behavioral_rules values (activity, mapped, j <> 4, 8 - j);
      end loop;
    end loop;
  end loop;

  perform set_config('request.jwt.claim.sub', math::text, true);
  for i in 1..38 loop
    k := (i - 1) % 3 + 1;
    current_section := sections[case when i <= 19 then 1 else 2 end];
    insert into public.students (identifier, name) values ('DEMO-' || lpad(i::text, 3, '0'),
      given[(i - 1) % 19 + 1] || case when i <= 19 then ' River' else ' Santos' end) returning id into learner;
    insert into public.student_enrollments (student_id, section_id, started_at) values (learner, current_section, now() - interval '100 days');
    if i > 30 then continue; end if;
    dates := date_trunc('day', now()) - make_interval(days => 23 - (i / 2)) + interval '8 hours';
    observed := dates - interval '1 day';
    if i % 2 = 0 then
      perform public.save_observation(learner, subjects[1], indicators[i % 5 + 1], observed, 'Fictional classroom observation.');
    end if;
    attained := case when i % 3 = 0 or i > 24 then 15 + i % 6 else 9 + i % 6 end;
    result := public.record_assessment(learner, initial[k], attained, 20, dates, 'Fictional classwork score.');
    if attained >= 15 then continue; end if;
    select g.id, w.id, w.session_id into gap, work, picked
    from public.learning_gap_records g join public.interventions w on w.gap_id = g.id where g.result_id = result;
    update public.learning_gap_records set identified_at = dates + interval '2 hours' where id = gap;
    update public.recommendation_sessions set created_at = dates + interval '2 hours' where id = picked;
    update public.interventions set created_at = dates + interval '2 hours' where id = work;
    if i % 5 = 1 then continue; end if;
    select id into item from public.recommendation_items where session_id = picked and rank = 1;
    perform public.change_intervention(work, 'select', item);
    update public.interventions set selected_at = dates + interval '5 hours' where id = work;
    if i % 5 = 2 then continue; end if;
    perform public.change_intervention(work, 'start', null, dates + interval '28 hours');
    if i % 5 = 3 then continue; end if;
    perform public.change_intervention(work, 'complete', null, dates + interval '29 hours', 'Reviewed examples and checked the practice response.');
    if i % 5 = 4 then continue; end if;
    perform public.record_assessment(learner, followup[k], case when i % 2 = 0 then 16 else 13 end, 20,
      dates + interval '4 days', 'Fictional follow-up score.', work);
  end loop;
end $$;
