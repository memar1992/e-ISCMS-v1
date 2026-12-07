create view public.student_directory with (security_invoker = true) as
select s.*, e.section_id, sec.name as section_name, e.started_at as enrolled_at
from public.students s left join public.student_enrollments e on e.student_id = s.id and e.ended_at is null
left join public.sections sec on sec.id = e.section_id;

create view public.result_directory with (security_invoker = true) as
select r.*, coalesce(s.name, 'Student record') as student_name, s.identifier as student_identifier, sec.name as section_name,
  coalesce(r.instrument_snapshot->>'competency_name', c.name) as competency_name,
  r.instrument_snapshot->>'code' as assessment_code, r.instrument_snapshot->>'title' as assessment_title,
  r.instrument_snapshot->>'kind' as kind, v.threshold, v.version,
  g.id as gap_id, g.identified_at, i.id as intervention_id, i.session_id,
  pre.cps as pretest_cps, pre.attained as pretest_attained, pre.maximum as pretest_maximum,
  pre.gap as pretest_gap, (pre.id is not null and pre.superseded_at is null) as comparison_current
from public.assessment_results r
left join public.students s on s.id = r.student_id
left join public.sections sec on sec.id = r.section_id
left join public.competencies c on c.id = r.competency_id
left join public.rule_versions v on v.id = r.rule_version_id
left join public.learning_gap_records g on g.result_id = r.id
left join public.interventions i on i.gap_id = g.id
left join public.assessment_results pre on pre.id = r.pretest_id;

create view public.observation_directory with (security_invoker = true) as
select o.*, s.name as student_name, s.identifier as student_identifier, sec.name as section_name,
  sub.name as subject_name, i.name as indicator_name, p.name as teacher_name
from public.behavioral_observations o
left join public.students s on s.id = o.student_id
left join public.sections sec on sec.id = o.section_id
join public.subjects sub on sub.id = o.subject_id
join public.behavioral_indicators i on i.id = o.indicator_id
left join public.profiles p on p.id = o.teacher_id;

create view public.intervention_directory with (security_invoker = true) as
select i.*, r.id as result_id, r.student_id, r.student_name, r.student_identifier, r.section_id, r.section_name,
  r.competency_id, r.competency_name, r.identified_at, r.gap, r.cps, r.threshold,
  ri.activity_snapshot->>'title' as activity_title, s.shortage, feedback.id as reassessment_id
from public.interventions i
join public.result_directory r on r.gap_id = i.gap_id
join public.recommendation_sessions s on s.id = i.session_id
left join public.recommendation_items ri on ri.id = i.item_id
left join lateral (
  select f.id from public.reassessment_links l join public.assessment_results f on f.id = l.result_id
  where l.intervention_id = i.id and f.superseded_at is null limit 1
) feedback on true;

create view public.recommendation_directory with (security_invoker = true) as
select ri.*, r.id as result_id, r.student_id, r.student_name, r.student_identifier, r.section_id, r.section_name,
  r.competency_id, r.competency_name, r.assessed_at, s.shortage, s.created_at, s.rule_snapshot->>'version' as version,
  ri.activity_snapshot->>'title' as activity_title
from public.recommendation_items ri join public.recommendation_sessions s on s.id = ri.session_id
join public.result_directory r on r.gap_id = s.gap_id;

revoke all on public.student_directory, public.result_directory, public.observation_directory,
  public.intervention_directory, public.recommendation_directory from public, anon, authenticated;
grant select on public.student_directory, public.result_directory, public.observation_directory,
  public.intervention_directory, public.recommendation_directory to authenticated;

create function public.dashboard() returns jsonb
language sql stable security invoker set search_path = '' as $$
  with evidence as (
    select * from public.result_directory where superseded_at is null
  ), work as (
    select * from public.intervention_directory
  ), trend as (
    select (assessed_at at time zone (select timezone from public.system_settings))::date as day,
      round(avg(cps), 1) as score
    from evidence where assessed_at >= now() - interval '60 days' group by 1 order by 1
  )
  select jsonb_build_object(
    'students', (select count(*) from public.students where active),
    'teachers', (select count(*) from public.profiles where active and role <> 'administrator' and private.admin()),
    'assessments', (select count(*) from evidence),
    'observations', (select count(*) from public.behavioral_observations),
    'mastery_rate', (select round(100.0 * count(*) filter (where mastered) / nullif(count(*), 0), 1) from evidence),
    'learning_gaps', (select count(*) from evidence where not mastered),
    'students_requiring_intervention', (select count(distinct student_id) from work where status not in ('closed','archived')),
    'pending', (select count(*) from work where status = 'pending_selection'),
    'active', (select count(*) from work where status in ('selected','in_progress')),
    'awaiting', (select count(*) from work where status = 'awaiting_reassessment'),
    'completed', (select count(*) from work where status in ('awaiting_reassessment','closed')),
    'average_hours', (select round(avg(timeliness_hours), 1) from work where status <> 'archived'),
    'trend', coalesce((select jsonb_agg(to_jsonb(t) order by day) from trend t), '[]'),
    'recent_gaps', coalesce((select jsonb_agg(to_jsonb(t)) from
      (select id, student_name, competency_name, gap, identified_at, intervention_id from evidence
       where identified_at is not null order by identified_at desc, id limit 6) t), '[]'),
    'recent_improvements', coalesce((select jsonb_agg(to_jsonb(t)) from
      (select id, student_name, competency_name, improvement, comparison, assessed_at from evidence
       where comparison_current and improvement > 0 order by assessed_at desc, id limit 6) t), '[]'),
    'recent_observations', coalesce((select jsonb_agg(to_jsonb(t)) from
      (select id, student_name, indicator_name, observed_at from public.observation_directory
       order by observed_at desc, id limit 6) t), '[]')
  );
$$;
revoke execute on function public.dashboard from public, anon;
grant execute on function public.dashboard to authenticated;
