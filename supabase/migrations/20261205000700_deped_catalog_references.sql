alter table public.rule_versions
  add column source jsonb,
  alter column threshold drop not null,
  alter column lookback_days drop not null,
  alter column unmatched_behavior_score drop not null,
  alter column difficulty_max drop not null,
  alter column difficulty_targets drop not null,
  add constraint usable_rules_require_scoring_parameters check (
    validation = 'draft' or (
      threshold is not null
      and lookback_days is not null
      and unmatched_behavior_score is not null
      and difficulty_max is not null
      and difficulty_targets is not null
    )
  );

alter table public.assessments add column source jsonb;
alter table public.behavioral_indicators add column source jsonb;
