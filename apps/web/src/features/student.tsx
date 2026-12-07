import { schoolDateTime } from '@eiscms/shared';
import type { Tables } from '@eiscms/shared/database';
import { ArrowRight, ClipboardPlus, Plus, Users } from 'lucide-react';
import { useSearchParams, Link, useParams } from 'react-router-dom';
import {
  Badge,
  Button,
  DataTable,
  Empty,
  Loading,
  PageHeader,
  Panel,
  PanelTitle,
  Problem,
} from '../components/ui';
import { formatDate, number, useRecord, type Profile } from '../lib/api';
import { CatalogForm } from './administration';
import { TrendChart } from './dashboard';
import {
  EvidenceTable,
  StudentLink,
  interventionColumns,
  observationColumns,
  resultColumns,
  Mastery,
  type Student,
  type Intervention,
  type Observation,
  type RecommendationRow,
  type Result,
} from './evidence';

type History = {
  student: Student;
  results: Result[];
  observations: Observation[];
  interventions: Intervention[];
  recommendations: RecommendationRow[];
  enrollments: (Tables<'student_enrollments'> & { sections: { name: string } | null })[];
};
const studentColumns = [
  {
    label: 'Student',
    render: (row: Student) => <StudentLink id={row.id} name={row.name} code={row.identifier} />,
  },
  { label: 'Section', render: (row: Student) => row.section_name ?? '—' },
  {
    label: 'Status',
    render: (row: Student) => (
      <Badge tone={row.active ? 'green' : 'muted'}>{row.active ? 'Active' : 'Inactive'}</Badge>
    ),
  },
  {
    label: 'Record',
    render: (row: Student) => (
      <Button asChild size="small" variant="ghost">
        <Link to={'/students/' + row.id} aria-label={'View ' + row.name}>
          <ArrowRight size={16} />
        </Link>
      </Button>
    ),
  },
];
export function Students({ profile }: { profile: Profile }) {
  const [params, update] = useSearchParams();
  const opening = params.get('new') === '1' && profile.role === 'administrator';
  function toggle(open: boolean) {
    update((prior) => {
      const next = new URLSearchParams(prior);
      if (open) next.set('new', '1');
      else next.delete('new');
      return next;
    });
  }
  return (
    <>
      <PageHeader
        title="Students"
        note={
          profile.role === 'administrator'
            ? 'Manage student records and section enrollments.'
            : 'Find a student and open their classroom record.'
        }
        actions={
          profile.role === 'administrator' && (
            <Button onClick={() => toggle(true)}>
              <Plus size={16} /> Add student
            </Button>
          )
        }
      />
      <EvidenceTable path="/students" filter="section" columns={studentColumns} />
      {opening && <CatalogForm resource="students" profile={profile} onClose={() => toggle(false)} />}
    </>
  );
}

const tabs = [
  'Overview',
  'Assessments',
  'Observations',
  'Learning gaps',
  'Recommendations',
  'Interventions',
  'Progress',
] as const;
export function StudentDetail({ profile }: { profile: Profile }) {
  const { id } = useParams();
  const [params, update] = useSearchParams();
  const data = useRecord<History>('/students/' + id + '/progress');
  const tz = profile.settings.timezone;
  const allowed = profile.role === 'subject_teacher' ? ['Overview', 'Observations'] : tabs;
  const tab = allowed.find((value) => value === params.get('tab')) ?? 'Overview';
  if (data.isPending)
    return (
      <Panel>
        <Loading />
      </Panel>
    );
  if (data.error || !data.data) return <Problem error={data.error} retry={() => void data.refetch()} />;
  const { student, results, observations, interventions, recommendations, enrollments } = data.data;
  const current = results.filter((r) => !r.superseded_at);
  const latest = [...new Map([...current].reverse().map((r) => [r.competency_id, r])).values()];
  const requestedCompetency = params.get('competency');
  const chartCompetency = requestedCompetency ?? latest.at(-1)?.competency_id;
  const trend = current
    .filter((r) => r.competency_id === chartCompetency && r.assessed_at && r.cps != null)
    .map((r) => ({ day: schoolDateTime(new Date(r.assessed_at!), tz).slice(0, 10), score: r.cps! }))
    .reverse();
  const changing = params.get('edit') === '1' && profile.role === 'administrator';
  const updateEdit = (edit: boolean) =>
    update((prior) => {
      const next = new URLSearchParams(prior);
      if (edit) next.set('edit', '1');
      else next.delete('edit');
      return next;
    });
  return (
    <>
      <PageHeader
        back="/students"
        title={student.name ?? 'Student record'}
        note={[student.identifier, student.section_name].filter(Boolean).join(' · ')}
        actions={
          profile.role === 'administrator' ? (
            <Button variant="outline" onClick={() => updateEdit(true)}>
              Edit student
            </Button>
          ) : (
            student.active && (
              <>
                <Button asChild variant={profile.role === 'math_teacher' ? 'outline' : 'primary'}>
                  <Link to={'/observations?new=1&student=' + id}>
                    <Plus size={16} /> Record observation
                  </Link>
                </Button>
                {profile.role === 'math_teacher' && (
                  <Button asChild>
                    <Link to={'/assessments?new=1&student=' + id}>
                      <ClipboardPlus size={16} /> Enter assessment
                    </Link>
                  </Button>
                )}
              </>
            )
          )
        }
      />
      <nav
        aria-label="Student record sections"
        className="mb-4 flex flex-wrap gap-1 rounded-lg border border-line bg-surface p-1.5"
      >
        {allowed.map((name) => (
          <Button
            key={name}
            size="small"
            variant={name === tab ? 'primary' : 'ghost'}
            aria-current={name === tab ? 'page' : undefined}
            onClick={() => update({ tab: name })}
          >
            {name}
          </Button>
        ))}
      </nav>
      {tab === 'Overview' && (
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <Panel>
            <PanelTitle
              title={profile.role === 'subject_teacher' ? 'Class information' : 'Competency mastery'}
              note={
                profile.role === 'subject_teacher'
                  ? undefined
                  : 'Latest current score for each competency'
              }
            />
            {profile.role === 'subject_teacher' ? (
              <div className="flex gap-3 p-5">
                <span className="indicator">
                  <Users size={18} />
                </span>
                <div>
                  <p className="font-semibold">{student.section_name ?? 'Section unavailable'}</p>
                  <p className="caption">{student.active ? 'Active student' : 'Inactive student'}</p>
                </div>
              </div>
            ) : (
              <DataTable
                rows={latest}
                columns={[
                  {
                    label: 'Competency',
                    render: (r) => (
                      <Link className="text-link" to={'/assessments/' + r.id}>
                        {r.competency_name}
                      </Link>
                    ),
                  },
                  { label: 'Score', render: (r) => number(r.cps, 2, '%') },
                  { label: 'Outcome', render: (r) => <Mastery row={r} /> },
                ]}
              />
            )}
          </Panel>
          <Panel>
            <PanelTitle title="Section history" />
            <DataTable
              rows={enrollments}
              columns={[
                { label: 'Section', render: (r) => r.sections?.name ?? 'Section record' },
                { label: 'From', render: (r) => formatDate(r.started_at, tz) },
                { label: 'Until', render: (r) => (r.ended_at ? formatDate(r.ended_at, tz) : 'Current') },
              ]}
            />
          </Panel>
        </div>
      )}
      {(tab === 'Assessments' || tab === 'Learning gaps') && (
        <Panel>
          <PanelTitle title={tab === 'Assessments' ? 'Assessment history' : 'Learning gap history'} />
          <DataTable
            rows={tab === 'Assessments' ? results : results.filter((r) => !r.mastered)}
            columns={resultColumns(tz, tab === 'Learning gaps').slice(1)}
          />
        </Panel>
      )}
      {tab === 'Observations' && (
        <Panel>
          <PanelTitle title="Classroom observations" />
          <DataTable rows={observations} columns={observationColumns(tz).slice(1)} />
        </Panel>
      )}
      {tab === 'Interventions' && (
        <Panel>
          <PanelTitle title="Intervention history" />
          <DataTable rows={interventions} columns={interventionColumns(tz).slice(1)} />
        </Panel>
      )}
      {tab === 'Recommendations' && (
        <Panel>
          <PanelTitle title="Recommendation history" />
          <DataTable
            rows={recommendations}
            columns={[
              {
                label: 'Activity',
                render: (r) => (
                  <Link className="text-link" to={'/recommendations/' + r.session_id}>
                    {r.activity_title}
                  </Link>
                ),
              },
              { label: 'Competency', render: (r) => r.competency_name },
              { label: 'Rank', render: (r) => r.rank },
              { label: 'Generated', render: (r) => formatDate(r.created_at, tz) },
            ]}
          />
        </Panel>
      )}
      {tab === 'Progress' && (
        <div className="grid gap-4">
          <Panel>
            <PanelTitle
              title="Competency scores"
              action={
                latest.length > 1 && (
                  <select
                    aria-label="Chart competency"
                    className="control max-w-64"
                    value={chartCompetency ?? ''}
                    onChange={(e) => update({ tab, competency: e.target.value })}
                  >
                    {latest.map((r) => (
                      <option key={r.competency_id} value={r.competency_id ?? ''}>
                        {r.competency_name}
                      </option>
                    ))}
                  </select>
                )
              }
            />
            <TrendChart trend={trend} />
          </Panel>
          <Panel>
            <PanelTitle title="Pretest and follow-up comparisons" />
            {current.some((r) => r.pretest_id) ? (
              <DataTable
                rows={current.filter((r) => r.pretest_id)}
                columns={[
                  {
                    label: 'Competency',
                    render: (r) => (
                      <Link className="text-link" to={'/assessments/' + r.id}>
                        {r.competency_name}
                      </Link>
                    ),
                  },
                  { label: 'Pretest', render: (r) => number(r.pretest_cps, 2, '%') },
                  { label: 'Follow-up', render: (r) => number(r.cps, 2, '%') },
                  {
                    label: 'Improvement',
                    render: (r) =>
                      r.comparison_current
                        ? number(r.improvement, 2, r.comparison === 'raw_points' ? ' points' : ' pp')
                        : '—',
                  },
                  {
                    label: 'Normalized gain',
                    render: (r) =>
                      r.comparison_current && r.normalized_gain != null
                        ? number(r.normalized_gain, 4)
                        : (r.gain_note ?? 'Comparison unavailable'),
                  },
                  { label: 'Outcome', render: (r) => <Mastery row={r} /> },
                ]}
              />
            ) : (
              <Empty
                title="No follow-up scores yet"
                note="Comparisons appear after the teacher records a reassessment."
              />
            )}
          </Panel>
        </div>
      )}
      {changing && (
        <CatalogForm
          resource="students"
          profile={profile}
          record={student.id ?? undefined}
          onClose={() => updateEdit(false)}
        />
      )}
    </>
  );
}
