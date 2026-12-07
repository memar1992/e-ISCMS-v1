create schema private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create type public.app_role as enum ('administrator', 'subject_teacher', 'math_teacher');
create type public.validation_state as enum ('draft', 'approved', 'demonstration');
create type public.assessment_kind as enum ('initial', 'reassessment');
create type public.decision as enum ('regular_instruction', 'behavioral_monitoring', 'competency_remediation', 'contextual_remediation');
create type public.intervention_status as enum ('pending_selection', 'selected', 'in_progress', 'awaiting_reassessment', 'closed', 'archived');

create table public.system_settings (
  id boolean primary key default true check (id),
  school_name text not null default 'School workspace',
  timezone text not null default 'Asia/Manila',
  demo boolean not null default false
);
insert into public.system_settings default values;

create table public.profiles (
  id uuid primary key references auth.users on delete restrict,
  email text not null unique,
  name text not null check (length(trim(name)) between 1 and 120),
  role public.app_role not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.sections (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  grade_level smallint not null check (grade_level between 1 and 12),
  academic_year text not null,
  active boolean not null default true,
  unique (name, grade_level, academic_year)
);
create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  general_mathematics boolean not null default false,
  active boolean not null default true
);
create table public.competencies (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects,
  code text not null unique,
  name text not null,
  description text not null default '',
  active boolean not null default true
);
create table public.teacher_assignments (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles,
  section_id uuid not null references public.sections,
  subject_id uuid not null references public.subjects,
  active boolean not null default true,
  unique (teacher_id, section_id, subject_id)
);
create table public.students (
  id uuid primary key default gen_random_uuid(),
  identifier text not null unique,
  name text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.student_enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students,
  section_id uuid not null references public.sections,
  started_at timestamptz not null,
  ended_at timestamptz check (ended_at > started_at),
  unique (student_id, started_at)
);
create unique index one_open_enrollment on public.student_enrollments (student_id) where ended_at is null;
create index enrollment_section on public.student_enrollments (section_id, student_id);
create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  competency_id uuid not null references public.competencies,
  code text not null unique,
  title text not null,
  kind public.assessment_kind not null,
  comparability_group text,
  active boolean not null default true,
  validation public.validation_state not null default 'draft',
  validation_reference text,
  check (validation <> 'approved' or length(trim(coalesce(validation_reference, ''))) > 0)
);
create table public.behavioral_indicators (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  definition text not null,
  active boolean not null default true,
  validation public.validation_state not null default 'draft',
  validation_reference text,
  check (validation <> 'approved' or length(trim(coalesce(validation_reference, ''))) > 0)
);
create table public.behavioral_observations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students,
  section_id uuid not null references public.sections,
  teacher_id uuid not null references public.profiles,
  subject_id uuid not null references public.subjects,
  indicator_id uuid not null references public.behavioral_indicators,
  observed_at timestamptz not null,
  remarks text check (length(remarks) <= 2000),
  created_at timestamptz not null default now(),
  unique (student_id, teacher_id, subject_id, indicator_id, observed_at)
);
create index observation_context on public.behavioral_observations (student_id, section_id, observed_at);
create table public.rule_versions (
  id uuid primary key default gen_random_uuid(),
  competency_id uuid not null references public.competencies,
  version integer not null check (version > 0),
  label text not null,
  threshold numeric(5,2) not null check (threshold between 0 and 100),
  lookback_days integer not null check (lookback_days between 0 and 3650),
  require_behavior_match boolean not null,
  unmatched_behavior_score integer not null check (unmatched_behavior_score between 0 and 10000),
  difficulty_max integer not null check (difficulty_max between 0 and 10000),
  difficulty_targets jsonb not null check (jsonb_typeof(difficulty_targets) = 'object' and difficulty_targets <> '{}'::jsonb),
  alignment_rubric text not null,
  behavior_rubric text not null,
  normalize_different_maxima boolean not null,
  validation public.validation_state not null,
  validation_reference text,
  published_by uuid not null references public.profiles,
  created_at timestamptz not null default now(),
  unique (competency_id, version),
  check (validation <> 'approved' or length(trim(coalesce(validation_reference, ''))) > 0)
);
create table public.remedial_activities (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  instructions text not null,
  objectives text not null,
  materials text not null,
  difficulty text not null,
  duration_minutes integer not null check (duration_minutes between 1 and 1440),
  active boolean not null default true,
  validation public.validation_state not null default 'draft',
  validation_reference text,
  check (validation <> 'approved' or length(trim(coalesce(validation_reference, ''))) > 0)
);
create table public.remedial_activity_competencies (
  activity_id uuid not null references public.remedial_activities,
  competency_id uuid not null references public.competencies,
  alignment integer not null check (alignment between 0 and 10000),
  primary key (activity_id, competency_id)
);
create index activity_alignment on public.remedial_activity_competencies (competency_id, activity_id);
create table public.remedial_activity_behavioral_rules (
  activity_id uuid not null references public.remedial_activities,
  indicator_id uuid not null references public.behavioral_indicators,
  eligible boolean not null,
  suitability integer not null check (suitability between 0 and 10000),
  primary key (activity_id, indicator_id)
);
create table public.assessment_results (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students,
  section_id uuid not null references public.sections,
  teacher_id uuid not null references public.profiles,
  assessment_id uuid not null references public.assessments,
  competency_id uuid not null references public.competencies,
  rule_version_id uuid not null references public.rule_versions,
  instrument_snapshot jsonb not null,
  assessed_at timestamptz not null,
  attained numeric(8,2) not null check (attained >= 0),
  maximum numeric(8,2) not null check (maximum > 0 and attained <= maximum),
  remarks text check (length(remarks) <= 2000),
  cps numeric(9,6) not null check (cps between 0 and 100),
  mastered boolean not null,
  gap numeric(9,6) not null check (gap between 0 and 100),
  decision public.decision not null,
  behavior_context jsonb not null,
  pretest_id uuid references public.assessment_results,
  improvement numeric(14,6),
  normalized_gain numeric(18,8),
  comparison text check (comparison in ('raw_points','percentage_points','incomparable')),
  gain_note text,
  corrects_id uuid unique references public.assessment_results,
  superseded_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index one_current_assessment on public.assessment_results (student_id, assessment_id) where superseded_at is null;
create index results_scope on public.assessment_results (section_id, competency_id, assessed_at desc);
create index results_student_history on public.assessment_results (student_id, assessed_at desc);

create table public.learning_gap_records (
  id uuid primary key default gen_random_uuid(),
  result_id uuid not null unique references public.assessment_results,
  identified_at timestamptz not null default now()
);
create table public.recommendation_sessions (
  id uuid primary key default gen_random_uuid(),
  gap_id uuid not null references public.learning_gap_records,
  rule_snapshot jsonb not null,
  observations jsonb not null,
  candidates jsonb not null,
  shortage integer not null check (shortage between 0 and 3),
  created_at timestamptz not null default now()
);
create index recommendation_gap on public.recommendation_sessions (gap_id, created_at desc);
create table public.recommendation_items (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.recommendation_sessions,
  activity_id uuid not null references public.remedial_activities,
  rank smallint not null check (rank between 1 and 3),
  alignment integer not null check (alignment >= 0),
  behavior integer check (behavior >= 0),
  difficulty integer not null check (difficulty >= 0),
  total integer generated always as (alignment + coalesce(behavior, 0) + difficulty) stored,
  activity_snapshot jsonb not null,
  explanation text not null,
  unique (session_id, rank),
  unique (session_id, activity_id)
);
create table public.interventions (
  id uuid primary key default gen_random_uuid(),
  gap_id uuid not null unique references public.learning_gap_records,
  session_id uuid not null references public.recommendation_sessions,
  item_id uuid references public.recommendation_items,
  teacher_id uuid references public.profiles,
  handoff_section_id uuid references public.sections,
  status public.intervention_status not null default 'pending_selection',
  selected_at timestamptz,
  started_at timestamptz check (started_at >= selected_at),
  completed_at timestamptz check (completed_at >= started_at),
  timeliness_hours numeric(16,6) check (timeliness_hours >= 0),
  notes text check (length(notes) <= 4000),
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  check ((started_at is null) = (timeliness_hours is null))
);
create table public.reassessment_links (
  intervention_id uuid not null references public.interventions,
  result_id uuid primary key references public.assessment_results
);
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references public.profiles,
  event text not null,
  target_id uuid,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_timestamp on public.audit_logs (created_at desc);

create function private.role() returns public.app_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid() and active
$$;
create function private.admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.role() = 'administrator', false)
$$;
create function private.assigned(p_section uuid, p_subject uuid default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.role() is not null and exists (
    select from public.teacher_assignments
    where teacher_id = auth.uid() and active and section_id = p_section
      and (p_subject is null or subject_id = p_subject)
  )
$$;
create function private.can_student(p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.admin() or exists (
    select from public.student_enrollments
    where student_id = p_student and ended_at is null and private.assigned(section_id)
  )
$$;
create function private.approved(p_status public.validation_state) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_status = case when demo then 'demonstration'::public.validation_state else 'approved'::public.validation_state end
  from public.system_settings
$$;
create function private.result_access(p_result uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.admin() or (
    private.role() = 'math_teacher' and exists (
      select from public.assessment_results r join public.competencies c on c.id = r.competency_id
      where r.id = p_result and (
        private.assigned(r.section_id, c.subject_id)
        or exists (
          select from public.learning_gap_records g join public.interventions i on i.gap_id = g.id
          where g.result_id = r.id and private.assigned(i.handoff_section_id, c.subject_id)
        )
      )
    )
  )
$$;
create function private.gap_access(p_gap uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.result_access(result_id) from public.learning_gap_records where id = p_gap
$$;
create function private.session_access(p_session uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.gap_access(gap_id) from public.recommendation_sessions where id = p_session
$$;
create function private.intervention_access(p_intervention uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.gap_access(gap_id) from public.interventions where id = p_intervention
$$;

do $$
declare tab text;
begin
  for tab in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', tab);
    execute format('revoke all on table public.%I from anon, authenticated, public', tab);
    execute format('grant select on table public.%I to authenticated', tab);
  end loop;
  foreach tab in array array['system_settings','subjects','competencies','assessments','behavioral_indicators','rule_versions',
    'remedial_activities','remedial_activity_competencies','remedial_activity_behavioral_rules'] loop
    execute format('create policy read_catalog on public.%I for select to authenticated using ((select private.role()) is not null)', tab);
  end loop;
end $$;

create policy read_profiles on public.profiles for select to authenticated
  using ((select private.admin()) or (id = (select auth.uid()) and active));
create policy read_sections on public.sections for select to authenticated
  using ((select private.admin()) or private.assigned(id));
create policy read_assignments on public.teacher_assignments for select to authenticated
  using ((select private.admin()) or (active and teacher_id = (select auth.uid()) and (select private.role()) is not null));
create policy read_students on public.students for select to authenticated using (private.can_student(id));
create policy read_enrollments on public.student_enrollments for select to authenticated
  using ((select private.admin()) or private.assigned(section_id));
create policy read_observations on public.behavioral_observations for select to authenticated
  using ((select private.admin()) or private.assigned(section_id, subject_id)
    or ((select private.role()) = 'math_teacher' and private.assigned(section_id)));
create policy read_results on public.assessment_results for select to authenticated using (private.result_access(id));
create policy read_gaps on public.learning_gap_records for select to authenticated using (private.result_access(result_id));
create policy read_sessions on public.recommendation_sessions for select to authenticated using (private.gap_access(gap_id));
create policy read_items on public.recommendation_items for select to authenticated using (private.session_access(session_id));
create policy read_interventions on public.interventions for select to authenticated using (private.gap_access(gap_id));
create policy read_feedback on public.reassessment_links for select to authenticated
  using (private.result_access(result_id) and private.intervention_access(intervention_id));
create policy read_audit on public.audit_logs for select to authenticated using ((select private.admin()));

revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
alter default privileges in schema private revoke execute on functions from public;
