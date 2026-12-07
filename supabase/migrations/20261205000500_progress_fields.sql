create or replace view public.student_directory with (security_invoker = true) as
select s.*, e.section_id, sec.name as section_name, e.started_at as enrolled_at, concat_ws(' ', s.name, s.identifier) as search_label
from public.students s left join public.student_enrollments e on e.student_id = s.id and e.ended_at is null
left join public.sections sec on sec.id = e.section_id;

create or replace view public.result_directory with (security_invoker = true) as
select r.*, coalesce(s.name, 'Student record') as student_name, s.identifier as student_identifier, sec.name as section_name,
  coalesce(r.instrument_snapshot->>'competency_name', c.name) as competency_name,
  r.instrument_snapshot->>'code' as assessment_code, r.instrument_snapshot->>'title' as assessment_title,
  r.instrument_snapshot->>'kind' as kind, v.threshold, v.version,
  g.id as gap_id, g.identified_at, i.id as intervention_id, i.session_id,
  pre.cps as pretest_cps, pre.attained as pretest_attained, pre.maximum as pretest_maximum,
  pre.gap as pretest_gap, (pre.id is not null and pre.superseded_at is null) as comparison_current,
  case when pre.id is not null and pre.superseded_at is null then pre.gap - r.gap end as gap_reduction
from public.assessment_results r
left join public.students s on s.id = r.student_id
left join public.sections sec on sec.id = r.section_id
left join public.competencies c on c.id = r.competency_id
left join public.rule_versions v on v.id = r.rule_version_id
left join public.learning_gap_records g on g.result_id = r.id
left join public.interventions i on i.gap_id = g.id
left join public.assessment_results pre on pre.id = r.pretest_id;

