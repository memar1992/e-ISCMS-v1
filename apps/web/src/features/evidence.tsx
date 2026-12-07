import { decisionLabels, statusLabels } from '@eiscms/shared';
import type { Tables } from '@eiscms/shared/database';
import { Filter, Plus, Search } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Badge,
  Button,
  DataTable,
  Field,
  Loading,
  PageHeader,
  Pagination,
  Panel,
  Problem,
} from '../components/ui';
import { formatDate, number, useList, useOptions, type Params, type Profile } from '../lib/api';
import { AssessmentForm, ObservationForm } from './teacher-forms';

export type Student = Tables<'student_directory'>;
export type Result = Tables<'result_directory'>;
export type Observation = Tables<'observation_directory'>;
export type Intervention = Tables<'intervention_directory'>;
export type RecommendationRow = Tables<'recommendation_directory'>;

export function Mastery({ row }: { row: Result }) {
  return (
    <Badge tone={row.superseded_at ? 'muted' : row.mastered ? 'green' : 'amber'}>
      {row.superseded_at ? 'Corrected' : row.mastered ? 'Mastery reached' : 'Learning gap'}
    </Badge>
  );
}
export function InterventionBadge({ status }: { status: Intervention['status'] }) {
  return (
    <Badge
      tone={
        status === 'closed'
          ? 'green'
          : status === 'in_progress'
            ? 'blue'
            : status === 'archived'
              ? 'muted'
              : 'amber'
      }
    >
      {status ? statusLabels[status] : '—'}
    </Badge>
  );
}
export function StudentLink({
  id,
  name,
  code,
}: {
  id: string | null;
  name: string | null;
  code?: string | null;
}) {
  return (
    <>
      {id && code ? (
        <Link className="text-link" to={'/students/' + id}>
          {name}
        </Link>
      ) : (
        <strong>{name ?? 'Student record'}</strong>
      )}
      {code && <span className="caption">{code}</span>}
    </>
  );
}
export function resultColumns(timezone: string, gap = false) {
  return [
    {
      label: 'Student',
      render: (r: Result) => (
        <StudentLink id={r.student_id} name={r.student_name} code={r.student_identifier} />
      ),
    },
    {
      label: 'Assessment',
      render: (r: Result) => (
        <>
          <Link className="text-link" to={'/assessments/' + r.id}>
            {r.competency_name}
          </Link>
          <span className="caption">{r.assessment_code}</span>
        </>
      ),
    },
    {
      label: 'Date',
      render: (r: Result) => formatDate(gap ? r.identified_at : r.assessed_at, timezone),
    },
    { label: 'Score', render: (r: Result) => number(r.cps, 2, '%') },
    {
      label: gap ? 'Gap' : 'Outcome',
      render: (r: Result) =>
        gap ? <Badge tone="amber">{number(r.gap, 2, ' pp')}</Badge> : <Mastery row={r} />,
    },
  ];
}
export function interventionColumns(timezone: string) {
  return [
    {
      label: 'Student',
      render: (r: Intervention) => (
        <StudentLink id={r.student_id} name={r.student_name} code={r.student_identifier} />
      ),
    },
    {
      label: 'Competency',
      render: (r: Intervention) => (
        <>
          <Link className="text-link" to={'/interventions/' + r.id}>
            {r.competency_name}
          </Link>
          <span className="caption">{r.activity_title}</span>
        </>
      ),
    },
    { label: 'Status', render: (r: Intervention) => <InterventionBadge status={r.status} /> },
    { label: 'Actual start', render: (r: Intervention) => formatDate(r.started_at, timezone, true) },
    { label: 'Time to start', render: (r: Intervention) => number(r.timeliness_hours, 2, ' h') },
  ];
}
export function observationColumns(timezone: string, action?: (row: Observation) => ReactNode) {
  return [
    {
      label: 'Student',
      render: (r: Observation) => (
        <StudentLink id={r.student_id} name={r.student_name} code={r.student_identifier} />
      ),
    },
    {
      label: 'Observation',
      render: (r: Observation) => (
        <>
          <span className="font-medium">{r.indicator_name}</span>
          <span className="caption">{r.remarks}</span>
        </>
      ),
    },
    { label: 'Subject', render: (r: Observation) => r.subject_name },
    { label: 'Observed', render: (r: Observation) => formatDate(r.observed_at, timezone, true) },
    ...(action ? [{ label: 'Action', render: action }] : []),
  ];
}

export function EvidenceTable<T>({
  path,
  initial,
  columns,
  filter,
  actions,
}: {
  path: string;
  initial?: Params;
  columns: { label: string; render: (row: T) => ReactNode }[];
  filter?: 'status' | 'mastery' | 'section';
  actions?: ReactNode;
}) {
  const [searchParams, update] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const currentPage = Number(searchParams.get('page')) || 1;
  const sections = useOptions<Tables<'sections'>>('/sections', {}, filter === 'section');
  const query = useList<T>(path, {
    ...initial,
    page: currentPage,
    search: searchParams.get('search') ?? undefined,
    ...(filter ? { [filter]: searchParams.get(filter) ?? undefined } : {}),
  });
  function change(name: string, value: string) {
    update((prior) => {
      const next = new URLSearchParams(prior);
      if (name !== 'page') next.delete('page');
      if (value) next.set(name, value);
      else next.delete(name);
      return next;
    });
  }
  return (
    <Panel>
      <div className="flex flex-wrap items-end justify-between gap-3 px-5 py-4">
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            change('search', search.trim());
          }}
        >
          <Field label={path === '/audit-logs' ? 'Search events' : 'Search'}>
            <input
              className="control"
              placeholder={path === '/audit-logs' ? 'Event name' : 'Name or keyword'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </Field>
          <Button variant="outline" size="icon" type="submit" aria-label="Apply search">
            <Search size={17} />
          </Button>
          {filter && (
            <Field
              label={
                filter === 'status'
                  ? 'Intervention status'
                  : filter === 'mastery'
                    ? 'Mastery'
                    : 'Section'
              }
            >
              <select
                className="control"
                value={searchParams.get(filter) ?? ''}
                onChange={(e) => change(filter, e.target.value)}
              >
                <option value="">All</option>
                {filter === 'status' &&
                  Object.entries(statusLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                {filter === 'mastery' && (
                  <>
                    <option value="mastered">Mastery reached</option>
                    <option value="gap">Learning gap</option>
                  </>
                )}
                {filter === 'section' &&
                  sections.data?.map((section) => (
                    <option key={section.id} value={section.id}>
                      {section.name}
                    </option>
                  ))}
              </select>
            </Field>
          )}
        </form>
        {actions}
      </div>
      {query.isPending && <Loading />}
      <Problem error={query.error} retry={() => void query.refetch()} />
      {query.data && (
        <>
          <DataTable rows={query.data.data} columns={columns} />
          <Pagination
            {...query.data}
            disabled={query.isFetching}
            setPage={(p) => change('page', String(p))}
          />
        </>
      )}
    </Panel>
  );
}

const pages = {
  assessments: {
    title: 'Formative assessments',
    note: 'Enter scores from classroom assessments and review the mastery result.',
    path: '/assessment-results',
  },
  observations: {
    title: 'Behavioral observations',
    note: 'Record observable behavior and its classroom context.',
    path: '/behavioral-observations',
  },
  'learning-gaps': {
    title: 'Learning gaps',
    note: 'Review scores below a competency’s mastery criterion.',
    path: '/learning-gaps',
  },
  recommendations: {
    title: 'Recommendations',
    note: 'Review ranked activities and the points behind each recommendation.',
    path: '/recommendations',
  },
  interventions: {
    title: 'Interventions',
    note: 'Review activity selections and record classroom support as it happens.',
    path: '/interventions',
  },
  reassessments: {
    title: 'Reassessments',
    note: 'Review follow-up scores after a completed intervention.',
    path: '/reassessments',
  },
} as const;
export type EvidencePage = keyof typeof pages;

export function EvidenceList({ type, profile }: { type: EvidencePage; profile: Profile }) {
  const [params, update] = useSearchParams();
  const [edit, setEdit] = useState<Observation>();
  const draft = params.get('new') === '1';
  const student = params.get('student') ?? undefined;
  const { title, note, path } = pages[type];
  const tz = profile.settings.timezone;
  const math = profile.role === 'math_teacher';
  const teacher = profile.role !== 'administrator';
  const toggle = (open: boolean) =>
    update((previous) => {
      const next = new URLSearchParams(previous);
      if (open) next.set('new', '1');
      else next.delete('new');
      return next;
    });
  const close = () => {
    setEdit(undefined);
    toggle(false);
  };
  let table: ReactNode;
  if (type === 'observations')
    table = (
      <EvidenceTable
        path={path}
        columns={observationColumns(
          tz,
          teacher
            ? (row) =>
                row.teacher_id === profile.id && (
                  <Button variant="ghost" size="small" onClick={() => setEdit(row)}>
                    Edit
                  </Button>
                )
            : undefined,
        )}
      />
    );
  else if (type === 'interventions')
    table = <EvidenceTable path={path} filter="status" columns={interventionColumns(tz)} />;
  else if (type === 'recommendations')
    table = (
      <EvidenceTable<RecommendationRow>
        path={path}
        columns={[
          {
            label: 'Student',
            render: (r) => (
              <StudentLink id={r.student_id} name={r.student_name} code={r.student_identifier} />
            ),
          },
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
          { label: 'Points', render: (r) => r.total },
        ]}
      />
    );
  else
    table = (
      <EvidenceTable
        path={path}
        filter={type === 'learning-gaps' ? undefined : 'mastery'}
        columns={resultColumns(tz, type === 'learning-gaps')}
      />
    );
  return (
    <>
      <PageHeader
        title={title}
        note={note}
        actions={
          type === 'assessments' && math ? (
            <>
              <Button variant="outline" asChild>
                <Link to="/assessments/class">
                  <Filter size={15} /> Enter class scores
                </Link>
              </Button>
              <Button onClick={() => toggle(true)}>
                <Plus size={16} /> Enter assessment
              </Button>
            </>
          ) : type === 'observations' && teacher ? (
            <Button onClick={() => toggle(true)}>
              <Plus size={16} /> Record observation
            </Button>
          ) : type === 'reassessments' && math ? (
            <Button asChild>
              <Link to="/interventions?status=awaiting_reassessment">
                View students awaiting reassessment
              </Link>
            </Button>
          ) : undefined
        }
      />
      {table}
      {type === 'assessments' && math && draft && (
        <AssessmentForm profile={profile} student={student} onClose={close} />
      )}
      {type === 'observations' && teacher && (draft || edit) && (
        <ObservationForm profile={profile} student={student} edit={edit} onClose={close} />
      )}
    </>
  );
}

export function decisionText(row: Result) {
  return row.decision ? decisionLabels[row.decision] : '—';
}
