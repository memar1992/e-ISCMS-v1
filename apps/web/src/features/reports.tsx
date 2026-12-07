import { reports, statusLabels, type Report } from '@eiscms/shared';
import type { Tables } from '@eiscms/shared/database';
import { Download, Printer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigationType, useParams, useSearchParams } from 'react-router-dom';
import { SearchableSelect } from '../components/searchable-select';
import {
  Button,
  DataTable,
  Field,
  Loading,
  PageHeader,
  Pagination,
  Panel,
  Problem,
} from '../components/ui';
import { all, formatDate, number, useList, useOptions, type Params, type Profile } from '../lib/api';
import {
  decisionText,
  type Intervention,
  type Observation,
  type RecommendationRow,
  type Result,
} from './evidence';

type Row = Result & Observation & Intervention & RecommendationRow;
type Column = { label: string; value: (row: Row) => string | number | null | undefined };

function columns(type: Report, tz: string): Column[] {
  const base: Column[] = [
    { label: 'Student ID', value: (r) => r.student_identifier },
    { label: 'Student', value: (r) => r.student_name },
    { label: 'Section', value: (r) => r.section_name },
  ];
  const context: Column[] = [
    ...base,
    { label: 'Competency', value: (r) => r.competency_name },
    { label: 'Assessment date', value: (r) => formatDate(r.assessed_at ?? r.identified_at, tz) },
  ];
  const score: Column = { label: 'Score (%)', value: (r) => number(r.cps, 2) };
  const mastery: Column = { label: 'Mastery threshold (%)', value: (r) => r.threshold };
  const gap: Column = { label: 'Gap (percentage points)', value: (r) => number(r.gap, 2) };
  const outcome: Column = { label: 'Instructional action', value: decisionText };
  const status: Column = { label: 'Status', value: (r) => r.status && statusLabels[r.status] };
  switch (type) {
    case 'behavioral-observations':
      return [
        ...base,
        { label: 'Indicator', value: (r) => r.indicator_name },
        { label: 'Subject', value: (r) => r.subject_name },
        { label: 'Observed', value: (r) => formatDate(r.observed_at, tz, true) },
        { label: 'Remarks', value: (r) => r.remarks },
      ];
    case 'academic-performance':
      return [
        ...context,
        { label: 'Instrument', value: (r) => r.assessment_code },
        { label: 'Attained', value: (r) => r.attained },
        { label: 'Maximum', value: (r) => r.maximum },
        score,
        outcome,
      ];
    case 'competency-mastery':
      return [
        ...context,
        score,
        mastery,
        { label: 'Mastery status', value: (r) => (r.mastered ? 'Mastery reached' : 'Learning gap') },
        { label: 'Rule version', value: (r) => r.version },
      ];
    case 'learning-gaps':
      return [
        ...context,
        score,
        mastery,
        gap,
        { label: 'Identified', value: (r) => formatDate(r.identified_at, tz, true) },
        outcome,
      ];
    case 'remedial-recommendations':
      return [
        ...context,
        { label: 'Activity', value: (r) => r.activity_title },
        { label: 'Rank', value: (r) => r.rank },
        { label: 'Alignment points', value: (r) => r.alignment },
        { label: 'Behavior points', value: (r) => r.behavior },
        { label: 'Difficulty points', value: (r) => r.difficulty },
        { label: 'Total points', value: (r) => r.total },
        { label: 'Explanation', value: (r) => r.explanation },
      ];
    case 'intervention-implementation':
      return [
        ...base,
        { label: 'Competency', value: (r) => r.competency_name },
        status,
        { label: 'Activity', value: (r) => r.activity_title },
        { label: 'Selected', value: (r) => formatDate(r.selected_at, tz, true) },
        { label: 'Actual start', value: (r) => formatDate(r.started_at, tz, true) },
        { label: 'Completed', value: (r) => formatDate(r.completed_at, tz, true) },
        { label: 'Notes', value: (r) => r.notes },
      ];
    case 'intervention-timeliness':
      return [
        ...base,
        { label: 'Competency', value: (r) => r.competency_name },
        status,
        { label: 'Gap identified', value: (r) => formatDate(r.identified_at, tz, true) },
        { label: 'Actual start', value: (r) => formatDate(r.started_at, tz, true) },
        { label: 'Elapsed hours', value: (r) => r.timeliness_hours },
      ];
    case 'academic-progress':
    case 'normalized-learning-gain':
      return [
        ...context,
        { label: 'Pretest (%)', value: (r) => r.pretest_cps },
        { label: 'Follow-up (%)', value: (r) => r.cps },
        ...(type === 'academic-progress'
          ? [
              { label: 'Improvement', value: (r: Row) => (r.comparison_current ? r.improvement : null) },
              gap,
            ]
          : []),
        {
          label: 'Comparison scale',
          value: (r) =>
            r.comparison_current && r.comparison ? r.comparison.replaceAll('_', ' ') : 'Unavailable',
        },
        { label: 'Normalized gain', value: (r) => (r.comparison_current ? r.normalized_gain : null) },
        { label: 'Explanation', value: (r) => r.gain_note },
      ];
  }
}

function csvCell(value: string | number | null | undefined) {
  if (value == null) return '""';
  let text = String(value);
  if (typeof value === 'string' && (/^\s*[=+@-]/.test(value) || /^[\t\r\n]/.test(value)))
    text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

function ReportFilter({
  name,
  label,
  allLabel,
  defaultValue,
  options,
  loading,
}: {
  name: string;
  label: string;
  allLabel: string;
  defaultValue: string;
  options?: { id: string; name: string; code?: string }[];
  loading: boolean;
}) {
  const [value, setValue] = useState(defaultValue);
  const navigation = useNavigationType();
  useEffect(() => {
    if (navigation === 'POP') setValue(defaultValue);
  }, [defaultValue, navigation]);
  return (
    <SearchableSelect
      name={name}
      label={label}
      itemName="option"
      placeholder="Type to search"
      options={[
        { id: '', label: allLabel },
        ...(options ?? []).map(({ id, name, code }) => ({ id, label: name, detail: code })),
      ]}
      value={value}
      onChange={setValue}
      required={false}
      loading={loading}
    />
  );
}

export function Reports({ profile }: { profile: Profile }) {
  const { type } = useParams();
  const [search, update] = useSearchParams();
  const [problem, setProblem] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [printing, setPrinting] = useState<Row[]>();
  const subject = profile.role === 'subject_teacher';
  const selected =
    type && Object.hasOwn(reports, type) && !subject
      ? (type as Report)
      : subject
        ? 'behavioral-observations'
        : 'academic-performance';
  const isIntervention = selected.startsWith('intervention-');
  const isObservation = selected === 'behavioral-observations';
  const hasTeacher = profile.role === 'administrator' && selected !== 'remedial-recommendations';
  const allowed = Object.entries(reports).filter(
    ([key]) => !subject || key === 'behavioral-observations',
  );
  const cols = columns(selected, profile.settings.timezone);
  const params: Params = { type: selected, page: Number(search.get('page')) || 1 };
  for (const key of ['search', 'section', 'from', 'to', 'competency', 'status', 'teacher'] as const)
    if (search.has(key)) params[key] = search.get(key) ?? '';
  const data = useList<Row>('/reports', params);
  const sections = useOptions<Tables<'sections'>>('/sections');
  const competencies = useOptions<Tables<'competencies'>>('/competencies', {}, !isObservation);
  const teachers = useOptions<Tables<'profiles'>>('/users', {}, hasTeacher);
  const section = search.get('section') ?? '';
  const competency = search.get('competency') ?? '';
  const teacher = search.get('teacher') ?? '';

  function set(key: string, value: string) {
    update((previous) => {
      const next = new URLSearchParams(previous);
      if (key !== 'page') next.delete('page');
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    });
  }
  async function exportReport(print: boolean) {
    setBusy(true);
    setProblem(undefined);
    try {
      const rows = await all<Row>('/reports', params);
      if (print) {
        setPrinting(rows);
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            window.print();
            setPrinting(undefined);
          }),
        );
      } else {
        const body = [
          cols.map((col) => csvCell(col.label)),
          ...rows.map((row) => cols.map((col) => csvCell(col.value(row)))),
        ]
          .map((line) => line.join(','))
          .join('\r\n');
        const url = URL.createObjectURL(new Blob(['\uFEFF', body], { type: 'text/csv;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = selected + '.csv';
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (error) {
      setProblem(error);
    } finally {
      setBusy(false);
    }
  }
  const render = cols.map(({ label, value }) => ({ label, render: (row: Row) => value(row) ?? '—' }));
  return (
    <>
      <PageHeader
        title={reports[selected]}
        note={'Filter school records for this report. Dates follow ' + profile.settings.timezone + '.'}
        actions={
          <div className="no-print flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={busy || !data.data?.total}
              onClick={() => void exportReport(true)}
            >
              <Printer size={16} /> Print
            </Button>
            <Button disabled={busy || !data.data?.total} onClick={() => void exportReport(false)}>
              <Download size={16} /> Export CSV
            </Button>
          </div>
        }
      />
      <nav
        className="no-print mb-4 flex flex-wrap gap-1 rounded-lg border border-line bg-surface p-1.5"
        aria-label="Available reports"
      >
        {allowed.map(([key, label]) => (
          <Button key={key} asChild size="small" variant={key === selected ? 'primary' : 'ghost'}>
            <Link to={'/reports/' + key} aria-current={key === selected ? 'page' : undefined}>
              {label}
            </Link>
          </Button>
        ))}
      </nav>
      <Panel>
        <form
          className="filters no-print"
          key={selected}
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            update(
              new URLSearchParams(
                [...form.entries()].flatMap(([key, value]) =>
                  typeof value === 'string' && value ? [[key, value]] : [],
                ),
              ),
            );
          }}
        >
          <Field label="Student name">
            <input className="control" name="search" defaultValue={search.get('search') ?? ''} />
          </Field>
          <ReportFilter
            name="section"
            label="Section"
            allLabel="All sections"
            defaultValue={section}
            options={sections.data}
            loading={sections.isPending}
          />
          {!isObservation && (
            <ReportFilter
              name="competency"
              label="Competency"
              allLabel="All competencies"
              defaultValue={competency}
              options={competencies.data}
              loading={competencies.isPending}
            />
          )}
          {isIntervention && (
            <Field label="Status">
              <select className="control" name="status" defaultValue={search.get('status') ?? ''}>
                <option value="">All statuses</option>
                {Object.entries(statusLabels).map(([id, label]) => (
                  <option value={id} key={id}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {hasTeacher && (
            <ReportFilter
              name="teacher"
              label="Teacher"
              allLabel="All teachers"
              defaultValue={teacher}
              options={teachers.data?.filter((profile) => profile.role !== 'administrator')}
              loading={teachers.isPending}
            />
          )}
          <Field label="From">
            <input type="date" name="from" className="control" defaultValue={search.get('from') ?? ''} />
          </Field>
          <Field label="To">
            <input type="date" name="to" className="control" defaultValue={search.get('to') ?? ''} />
          </Field>
          <Button type="submit" variant="outline">
            Apply filters
          </Button>
        </form>
        {data.isPending && <Loading />}
        <Problem
          error={problem ?? data.error ?? sections.error ?? competencies.error ?? teachers.error}
        />
        {data.data && (
          <>
            <DataTable rows={printing ?? data.data.data} columns={render} />
            <div className="no-print">
              <Pagination
                {...data.data}
                disabled={data.isFetching}
                setPage={(page) => set('page', String(page))}
              />
            </div>
          </>
        )}
      </Panel>
    </>
  );
}
