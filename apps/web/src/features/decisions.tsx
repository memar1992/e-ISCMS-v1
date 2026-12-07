import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Tables } from '@eiscms/shared/database';
import {
  ArrowRight,
  BookOpenText,
  ChevronDown,
  Clock3,
  ClipboardCheck,
  ListChecks,
  Play,
  Target,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { DateTimePicker } from '../components/date-time-picker';
import {
  Badge,
  Button,
  Empty,
  Field,
  FormActions,
  Loading,
  Modal,
  PageHeader,
  Panel,
  PanelTitle,
  Problem,
} from '../components/ui';
import { formatDate, number, save, useRecord, type Profile } from '../lib/api';
import { decisionText, InterventionBadge, Mastery, type Intervention, type Result } from './evidence';
import { AssessmentForm, CorrectionForm } from './teacher-forms';

type Session = Tables<'recommendation_sessions'> & {
  items: Tables<'recommendation_items'>[];
  learning_gap_records: { result_id: string } | null;
};
type DetailedResult = Result & { sessions: Pick<Session, 'id' | 'created_at' | 'shortage'>[] };
type Snapshot = {
  title: string;
  description: string;
  objectives: string;
  instructions: string;
  materials: string;
  duration_minutes: number;
  difficulty: string;
};
type Signals = { observation_id: string; name: string; observed_at: string }[];
type Version = { label: string; version: number; validation_reference?: string; validation: string };
function SignalsList({ signals, tz }: { signals: Signals; tz: string }) {
  return signals.length ? (
    <ul className="divider-list px-5">
      {signals.map((signal) => (
        <li
          key={signal.observation_id}
          className="flex flex-wrap items-center justify-between gap-1 py-2.5 text-sm"
        >
          <span>{signal.name}</span>
          <span className="caption">{formatDate(signal.observed_at, tz, true)}</span>
        </li>
      ))}
    </ul>
  ) : (
    <p className="px-5 pb-5 text-sm text-muted">
      No relevant classroom observations for this assessment.
    </p>
  );
}

export function AssessmentDetail({ profile }: { profile: Profile }) {
  const { id } = useParams();
  const detail = useRecord<DetailedResult>('/assessment-results/' + id);
  const cycle = useRecord<Intervention>(
    '/interventions/' + detail.data?.intervention_id,
    !!detail.data?.intervention_id,
  );
  const [correcting, setCorrecting] = useState(false);
  if (detail.isPending)
    return (
      <Panel>
        <Loading />
      </Panel>
    );
  if (!detail.data) return <Problem error={detail.error} retry={() => void detail.refetch()} />;
  const row = detail.data;
  const tz = profile.settings.timezone;
  const mayCorrect =
    !row.superseded_at &&
    (profile.role === 'administrator' ||
      (profile.role === 'math_teacher' &&
        row.teacher_id === profile.id &&
        !row.pretest_id &&
        (!row.intervention_id || cycle.data?.status === 'pending_selection')));
  return (
    <>
      <PageHeader
        back="/assessments"
        title={row.assessment_title ?? 'Assessment result'}
        note={[row.student_name, row.assessment_code, formatDate(row.assessed_at, tz)].join(' · ')}
        actions={
          <>
            {mayCorrect && (
              <Button variant="outline" onClick={() => setCorrecting(true)}>
                Correct score
              </Button>
            )}
            {row.intervention_id && (
              <Button asChild>
                <Link to={'/interventions/' + row.intervention_id}>
                  View intervention <ArrowRight size={16} />
                </Link>
              </Button>
            )}
          </>
        }
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Attained score', value: `${row.attained} / ${row.maximum}` },
          { label: 'Competency percentage', value: number(row.cps, 2, '%') },
          { label: 'Mastery criterion', value: number(row.threshold, 2, '%') },
          { label: 'Learning gap', value: number(row.gap, 2, ' pp') },
        ].map(({ label, value }) => (
          <Panel key={label} className="p-4">
            <p className="text-sm text-muted">{label}</p>
            <p className="stat-value">{value}</p>
          </Panel>
        ))}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel>
          <PanelTitle title="Instructional decision" action={<Mastery row={row} />} />
          <div className="grid gap-3 px-5 pb-5 text-sm">
            <p className="font-semibold">{decisionText(row)}</p>
            <p className="text-muted">
              {row.competency_name} · Rule version {row.version}
            </p>
            {row.remarks && <p>{row.remarks}</p>}
            {row.corrects_id && (
              <Link to={'/assessments/' + row.corrects_id} className="text-link">
                View previous revision
              </Link>
            )}
            {row.student_identifier && (
              <Link to={'/students/' + row.student_id} className="text-link">
                Open student record
              </Link>
            )}
          </div>
        </Panel>
        <Panel>
          <PanelTitle title="Classroom context" />
          <SignalsList signals={(row.behavior_context ?? []) as unknown as Signals} tz={tz} />
        </Panel>
        {row.sessions.length > 0 && (
          <Panel>
            <PanelTitle title="Recommendation history" />
            <div className="divider-list px-5">
              {row.sessions.map((session) => (
                <Link
                  className="action-row flex items-center justify-between gap-2 py-3 text-sm"
                  to={'/recommendations/' + session.id}
                  key={session.id}
                >
                  <span>{formatDate(session.created_at, tz, true)}</span>
                  <span className="text-muted">{3 - session.shortage} available</span>
                  <ArrowRight size={15} />
                </Link>
              ))}
            </div>
          </Panel>
        )}
        {row.pretest_id && (
          <Panel>
            <PanelTitle title="Progress since the pretest" />
            <dl className="grid grid-cols-[1fr_auto] gap-2 px-5 pb-5 text-sm">
              <dt>Pretest percentage</dt>
              <dd>{number(row.pretest_cps, 2, '%')}</dd>
              <dt>Follow-up percentage</dt>
              <dd>{number(row.cps, 2, '%')}</dd>
              <dt>Gap reduction</dt>
              <dd>{row.comparison_current ? number(row.gap_reduction, 2, ' pp') : '—'}</dd>
              <dt>Score improvement</dt>
              <dd>
                {row.comparison_current
                  ? number(row.improvement, 2, row.comparison === 'raw_points' ? ' points' : ' pp')
                  : '—'}
              </dd>
              <dt>Normalized learning gain</dt>
              <dd>{row.comparison_current ? number(row.normalized_gain, 4) : '—'}</dd>
              {row.gain_note && <dd className="col-span-2 text-muted">{row.gain_note}</dd>}
              {!row.comparison_current && (
                <dd className="col-span-2 text-muted">
                  The original pretest is unavailable or has been corrected.
                </dd>
              )}
            </dl>
          </Panel>
        )}
      </div>
      {correcting && <CorrectionForm result={row} onClose={() => setCorrecting(false)} />}
    </>
  );
}

export function RecommendationDetail({ profile }: { profile: Profile }) {
  const { id } = useParams();
  const session = useRecord<Session>('/recommendations/' + id);
  const resultId = session.data?.learning_gap_records?.result_id;
  const result = useRecord<DetailedResult>('/assessment-results/' + resultId, !!resultId);
  const cycle = useRecord<Intervention>(
    '/interventions/' + result.data?.intervention_id,
    !!result.data?.intervention_id,
  );
  return (
    <>
      <PageHeader
        title="Recommended activities"
        back="/recommendations"
        note={result.data ? result.data.student_name + ' · ' + result.data.competency_name : undefined}
        actions={
          cycle.data && (
            <Button variant="outline" asChild>
              <Link to={'/interventions/' + cycle.data.id}>
                View intervention <ArrowRight size={15} />
              </Link>
            </Button>
          )
        }
      />
      {session.isPending && (
        <Panel>
          <Loading />
        </Panel>
      )}
      <Problem error={session.error ?? result.error ?? cycle.error} />
      {session.data && (
        <RecommendationCards
          session={session.data}
          profile={profile}
          selectable={
            profile.role === 'math_teacher' &&
            cycle.data?.session_id === id &&
            cycle.data?.status === 'pending_selection'
          }
        />
      )}
    </>
  );
}

function RecommendationCards({
  session,
  profile,
  selectable,
}: {
  session: Session;
  profile: Profile;
  selectable: boolean;
}) {
  const rules = session.rule_snapshot as unknown as Version;
  const [selected, setSelected] = useState<Tables<'recommendation_items'>>();
  const cache = useQueryClient();
  const write = useMutation({
    mutationFn: (item: string) => save('/recommendations/' + session.id + '/select', { item_id: item }),
    onSuccess: () => {
      void cache.invalidateQueries();
      setSelected(undefined);
      toast.success('Activity selected. Record its actual start when it begins.');
    },
  });
  return (
    <div className="grid gap-3">
      <Panel>
        <PanelTitle
          title={`Rule version ${rules.version} · ${rules.label}`}
          note={`Generated ${formatDate(session.created_at, profile.settings.timezone, true)}`}
          action={
            <Badge tone={rules.validation === 'approved' ? 'green' : 'amber'}>
              {rules.validation === 'approved' ? 'Expert reviewed' : 'Demonstration'}
            </Badge>
          }
        />
        <SignalsList
          signals={session.observations as unknown as Signals}
          tz={profile.settings.timezone}
        />
      </Panel>
      {session.shortage > 0 && (
        <p
          className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
          role="status"
        >
          {session.items.length
            ? `Only ${session.items.length} of 3 activities met the rules for this assessment.`
            : 'No activities met the rules for this assessment.'}
        </p>
      )}
      {session.items.map((item) => {
        const entry = item.activity_snapshot as unknown as Snapshot;
        return (
          <Panel key={item.id} className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 gap-3">
                <span className="indicator font-bold">{item.rank}</span>
                <div>
                  <h3 className="text-base font-semibold tracking-tight">{entry.title}</h3>
                  <p className="caption">
                    {entry.duration_minutes} minutes · {entry.difficulty}
                  </p>
                </div>
              </div>
              <Badge>{item.total} ranking points</Badge>
            </div>
            <p className="my-3 text-sm text-muted">{entry.description}</p>
            <p className="mb-3 text-sm">{item.explanation}</p>
            <div className="mb-4 flex flex-wrap gap-2">
              <Badge>Competency {item.alignment}</Badge>
              {item.behavior != null && <Badge>Behavior {item.behavior}</Badge>}
              <Badge>Difficulty {item.difficulty}</Badge>
            </div>
            <details className="group mb-2 rounded-lg border border-line text-sm">
              <summary className="flex min-h-13 list-none items-center gap-3 rounded-lg bg-paper px-3 py-2.5 font-semibold group-open:rounded-b-none group-open:bg-surface-container [&::-webkit-details-marker]:hidden">
                <span className="grid size-8 shrink-0 place-items-center rounded-md bg-surface-container text-ink group-open:bg-surface">
                  <BookOpenText size={18} strokeWidth={1.8} aria-hidden="true" />
                </span>
                <span className="flex-1 leading-snug">Activity instructions and materials</span>
                <ChevronDown
                  size={17}
                  aria-hidden="true"
                  className="shrink-0 text-text-secondary group-open:rotate-180"
                />
              </summary>
              <dl className="grid gap-4 border-t border-line px-4 py-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <dt className="font-semibold">Instructions</dt>
                  <dd className="mt-1 leading-relaxed whitespace-pre-wrap text-muted">
                    {entry.instructions}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold">Objective</dt>
                  <dd className="mt-1 leading-relaxed whitespace-pre-wrap text-muted">
                    {entry.objectives}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold">Materials</dt>
                  <dd className="mt-1 leading-relaxed whitespace-pre-wrap text-muted">
                    {entry.materials}
                  </dd>
                </div>
              </dl>
            </details>
            {selectable && (
              <Button size="small" onClick={() => setSelected(item)} className="mt-2">
                Choose this activity
              </Button>
            )}
          </Panel>
        );
      })}
      {selected && (
        <Modal
          title="Choose this activity?"
          description={(selected.activity_snapshot as unknown as Snapshot).title}
          onClose={() => setSelected(undefined)}
        >
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              write.mutate(selected.id);
            }}
          >
            <Problem error={write.error} />
            <FormActions
              busy={write.isPending}
              label="Confirm activity"
              onClose={() => setSelected(undefined)}
            />
          </form>
        </Modal>
      )}
    </div>
  );
}

type Change = 'start' | 'complete' | 'notes' | 'refresh' | 'handoff';
const actions = {
  start: ['Record actual start', 'Use the date and time the activity actually began.'],
  complete: [
    'Record completion',
    'Record when the activity ended and add implementation notes if needed.',
  ],
  notes: ['Save implementation notes', 'Document what happened during the activity.'],
  refresh: [
    'Update recommendations',
    'Rank the current activity library using the saved rule and evidence. Earlier rankings stay in the assessment history.',
  ],
  handoff: [
    'Hand off intervention',
    'Transfer responsibility for this open intervention to the mathematics teachers in the student’s current section.',
  ],
} as const;

export function InterventionDetail({ profile }: { profile: Profile }) {
  const { id } = useParams();
  const data = useRecord<Intervention>('/interventions/' + id);
  const session = useRecord<Session>(
    '/recommendations/' + data.data?.session_id,
    !!data.data?.session_id,
  );
  const [action, change] = useState<Change | 'reassess'>();
  const tz = profile.settings.timezone;
  if (data.isPending)
    return (
      <Panel>
        <Loading />
      </Panel>
    );
  if (!data.data) return <Problem error={data.error} retry={() => void data.refetch()} />;
  const row = data.data;
  const math = profile.role === 'math_teacher';
  const open = row.status !== 'closed' && row.status !== 'archived';
  const next =
    row.status === 'selected' ? (
      <Button onClick={() => change('start')}>
        <Play size={16} /> Record actual start
      </Button>
    ) : row.status === 'in_progress' ? (
      <Button onClick={() => change('complete')}>
        <ClipboardCheck size={16} /> Record completion
      </Button>
    ) : row.status === 'awaiting_reassessment' ? (
      <Button onClick={() => change('reassess')}>
        <ListChecks size={16} /> Enter reassessment
      </Button>
    ) : undefined;

  return (
    <>
      <PageHeader
        back="/interventions"
        title={row.student_name ?? 'Intervention'}
        note={row.competency_name ?? undefined}
        actions={
          <>
            {profile.role === 'administrator' && open && (
              <Button variant="outline" onClick={() => change('handoff')}>
                Hand off intervention
              </Button>
            )}
            {math && next}
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Panel>
          <PanelTitle
            title="Classroom intervention"
            action={<InterventionBadge status={row.status} />}
          />
          <div className="grid gap-3 px-5 pb-5 text-sm">
            <p className="font-semibold">
              {row.activity_title ?? 'Choose an activity from the recommendations below.'}
            </p>
            {row.result_id && (
              <Link className="text-link" to={'/assessments/' + row.result_id}>
                Review original assessment
              </Link>
            )}
            {row.reassessment_id && (
              <Link className="text-link" to={'/assessments/' + row.reassessment_id}>
                Review follow-up result
              </Link>
            )}
            {row.notes && <p className="whitespace-pre-wrap text-muted">{row.notes}</p>}
            {math && open && row.status !== 'pending_selection' && (
              <Button
                className="justify-self-start"
                variant="outline"
                size="small"
                onClick={() => change('notes')}
              >
                Edit implementation notes
              </Button>
            )}
          </div>
        </Panel>
        <Panel>
          <PanelTitle
            title="Intervention timeline"
            action={<Clock3 size={18} className="text-text-secondary" />}
          />
          <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-2 px-5 pb-5 text-sm">
            {[
              ['Gap identified', row.identified_at],
              ['Activity selected', row.selected_at],
              ['Actual start', row.started_at],
              ['Completed', row.completed_at],
            ].map(([label, stamp]) => (
              <div className="contents" key={label}>
                <dt className="text-muted">{label}</dt>
                <dd>{formatDate(stamp, tz, true)}</dd>
              </div>
            ))}
            <dt className="font-semibold">Time to start</dt>
            <dd className="font-semibold">
              {row.timeliness_hours == null
                ? 'Awaiting actual start'
                : number(row.timeliness_hours, 2, ' hours')}
            </dd>
          </dl>
        </Panel>
      </div>
      <div className="mt-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Target size={17} /> Ranked activities
          </h2>
          {math && (row.status === 'pending_selection' || row.status === 'selected') && (
            <Button variant="outline" size="small" onClick={() => change('refresh')}>
              Update recommendations
            </Button>
          )}
        </div>
        {session.isPending && (
          <Panel>
            <Loading />
          </Panel>
        )}
        <Problem error={session.error} />
        {session.data ? (
          <RecommendationCards
            key={session.data.id}
            session={session.data}
            profile={profile}
            selectable={math && row.status === 'pending_selection'}
          />
        ) : (
          !session.isPending &&
          !session.error && (
            <Panel>
              <Empty title="No recommendation history" />
            </Panel>
          )
        )}
      </div>
      {action === 'reassess' && (
        <AssessmentForm profile={profile} intervention={row} onClose={() => change(undefined)} />
      )}
      {action && action !== 'reassess' && (
        <InterventionForm
          action={action}
          profile={profile}
          row={row}
          onClose={() => change(undefined)}
        />
      )}
    </>
  );
}

function InterventionForm({
  action,
  profile,
  row,
  onClose,
}: {
  action: Change;
  profile: Profile;
  row: Intervention;
  onClose: () => void;
}) {
  const tz = profile.settings.timezone;
  const [date, setDate] = useState('');
  const [notes, setNotes] = useState(row.notes ?? '');
  const client = useQueryClient();
  const write = useMutation({
    mutationFn: (payload: unknown) => save('/interventions/' + row.id + '/' + action, payload),
    onSuccess: () => {
      void client.invalidateQueries();
      toast.success('Intervention updated.');
      onClose();
    },
  });
  const timed = action === 'start' || action === 'complete';
  function submit(event: FormEvent) {
    event.preventDefault();
    if (timed)
      write.mutate({
        actual_at: date || new Date().toISOString(),
        ...(action === 'complete' && { notes }),
      });
    else write.mutate(action === 'notes' ? { notes: notes || null } : undefined);
  }
  return (
    <Modal title={actions[action][0]} description={actions[action][1]} onClose={onClose}>
      <form className="grid gap-4" onSubmit={submit}>
        <Problem error={write.error} />
        {timed && (
          <DateTimePicker
            label={action === 'start' ? 'Actual start' : 'Actual completion'}
            timezone={tz}
            value={date}
            onChange={setDate}
            placeholder="Use time of saving"
            clearable
          />
        )}
        {(action === 'complete' || action === 'notes') && (
          <Field label="Implementation notes">
            <textarea
              className="control"
              maxLength={4000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
        )}
        <FormActions busy={write.isPending} label={actions[action][0]} onClose={onClose} />
      </form>
    </Modal>
  );
}
