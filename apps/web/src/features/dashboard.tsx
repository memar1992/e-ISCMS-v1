import type { Dashboard as DashboardData, Trend } from '@eiscms/shared';
import {
  Activity,
  ArrowRight,
  CalendarDays,
  ClipboardList,
  Clock3,
  FilePlus2,
  ListChecks,
  Plus,
  Target,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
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

export function TrendChart({
  trend,
  label = 'Competency percentage score',
}: {
  trend: Trend[];
  label?: string;
}) {
  if (!trend.length)
    return (
      <Empty title="No scores to chart" note="A trend appears once assessment scores are recorded." />
    );
  return (
    <div className="h-[14.5rem] px-3 pb-3 sm:px-5" role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart data={trend} margin={{ top: 10, right: 10, left: 1, bottom: 5 }}>
          <CartesianGrid vertical={false} stroke="var(--color-line)" strokeDasharray="3 4" />
          <XAxis
            dataKey="day"
            tickLine={false}
            axisLine={false}
            minTickGap={30}
            tick={{ fill: 'var(--color-muted)', fontSize: 11 }}
            tickFormatter={(day: string) => formatDate(day + 'T00:00:00Z', 'UTC').split(',')[0]}
          />
          <YAxis
            domain={[0, 100]}
            width={39}
            ticks={[0, 25, 50, 75, 100]}
            axisLine={false}
            tickLine={false}
            tick={{ fill: 'var(--color-muted)', fontSize: 11 }}
            tickFormatter={(value: number) => `${value}%`}
          />
          <Tooltip
            formatter={(value) => [`${value}%`, label]}
            labelFormatter={(day) => formatDate(String(day) + 'T00:00:00Z', 'UTC')}
            contentStyle={{
              borderRadius: 12,
              borderColor: 'var(--color-line)',
              background: 'var(--color-surface)',
              fontSize: 12,
            }}
          />
          <Area
            type="monotone"
            dataKey="score"
            stroke="var(--color-secondary)"
            fill="var(--color-secondary)"
            fillOpacity={0.14}
            strokeWidth={2}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Dashboard({ profile }: { profile: Profile }) {
  const dashboard = useRecord<DashboardData>('/dashboard');
  const math = profile.role === 'math_teacher';
  const admin = profile.role === 'administrator';
  const subject = profile.role === 'subject_teacher';
  const timezone = profile.settings.timezone;
  const data = dashboard.data;
  const tiles = subject
    ? [
        {
          label: 'Assigned students',
          value: data?.students,
          icon: Users,
          to: '/students',
          note: undefined,
        },
        {
          label: 'Classroom observations',
          value: data?.observations,
          icon: Activity,
          to: '/observations',
          note: undefined,
        },
      ]
    : [
        {
          label: admin ? 'Total students' : 'Assigned students',
          value: data?.students,
          icon: Users,
          to: '/students',
          note: admin ? `${data?.teachers ?? 0} active teachers` : 'In your classes',
        },
        {
          label: admin ? 'Total assessments' : 'Learning gaps',
          value: admin ? data?.assessments : data?.learning_gaps,
          icon: admin ? ClipboardList : Target,
          to: admin ? '/assessments' : '/learning-gaps',
          note: admin ? 'Current assessment results' : 'Across recorded assessments',
        },
        {
          label: admin ? 'Mastery achievement' : 'Students needing support',
          value: admin ? number(data?.mastery_rate, 1, '%') : data?.students_requiring_intervention,
          icon: admin ? Target : Users,
          to: admin ? '/reports/competency-mastery' : '/interventions',
          note: admin ? 'Of current assessments' : 'With an open intervention',
        },
        {
          label: admin ? 'Identified learning gaps' : 'Awaiting reassessment',
          value: admin ? data?.learning_gaps : data?.awaiting,
          icon: admin ? Clock3 : ClipboardList,
          to: admin ? '/learning-gaps' : '/interventions?status=awaiting_reassessment',
          note: admin ? 'Across current assessments' : 'Ready for a follow-up score',
        },
      ];
  return (
    <>
      <div className="mb-3 flex items-center gap-2 text-xs font-medium text-muted">
        <CalendarDays size={14} /> {formatDate(new Date().toISOString(), timezone)}
      </div>
      <PageHeader
        title={admin ? 'School overview' : `Welcome, ${profile.name.split(' ')[0]}`}
        note={
          subject
            ? 'Keep track of your students and record what you observe in class.'
            : admin
              ? 'Review school performance and follow the progress of classroom interventions.'
              : 'See who needs support and keep classroom interventions moving.'
        }
        actions={
          math ? (
            <>
              <Button asChild variant="outline">
                <Link to="/observations?new=1">
                  <Plus size={16} /> Record observation
                </Link>
              </Button>
              <Button asChild>
                <Link to="/assessments?new=1">
                  <FilePlus2 size={16} /> Enter assessment
                </Link>
              </Button>
            </>
          ) : subject ? (
            <Button asChild>
              <Link to="/observations?new=1">
                <Plus size={16} /> Record observation
              </Link>
            </Button>
          ) : (
            <Button asChild>
              <Link to="/students?new=1">
                <Plus size={16} /> Add student
              </Link>
            </Button>
          )
        }
      />
      {dashboard.isPending && (
        <Panel>
          <Loading />
        </Panel>
      )}
      <Problem error={dashboard.error} retry={() => void dashboard.refetch()} />
      {data && (
        <>
          <div
            className={
              subject
                ? 'grid gap-3 sm:grid-cols-2'
                : 'grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-4'
            }
          >
            {tiles.map(({ label, value, icon: Icon, to, note }) => (
              <Link
                key={label}
                to={to}
                className="action-row rounded-xl border border-line bg-surface p-4 sm:p-5"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="indicator">
                    <Icon size={18} strokeWidth={1.8} />
                  </span>
                  <ArrowRight size={15} className="text-muted" />
                </div>
                <div className="stat-value">{value ?? '—'}</div>
                <p className="mt-2 text-sm font-semibold">{label}</p>
                {note && <p className="mt-0.5 text-xs text-muted">{note}</p>}
              </Link>
            ))}
          </div>
          {!subject && (
            <div className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
              <Panel>
                <PanelTitle
                  title="Assessment trend"
                  note="Average competency scores over the past 60 days"
                  action={
                    <Badge>
                      <span className="size-1.5 rounded-full bg-secondary" /> School results
                    </Badge>
                  }
                />
                <TrendChart trend={data.trend} />
              </Panel>
              <Panel>
                <PanelTitle
                  title="Intervention workload"
                  note="Follow each stage of classroom support"
                />
                <div className="divider-list px-4">
                  {[
                    {
                      label: 'Activities to select',
                      value: data.pending,
                      status: 'pending_selection',
                      icon: ClipboardList,
                    },
                    {
                      label: 'In progress or ready to start',
                      value: data.active,
                      status: 'in_progress',
                      icon: ListChecks,
                    },
                    {
                      label: 'Awaiting reassessment',
                      value: data.awaiting,
                      status: 'awaiting_reassessment',
                      icon: Clock3,
                    },
                    {
                      label: 'Completed interventions',
                      value: data.completed,
                      status: 'closed',
                      icon: Target,
                    },
                  ].map(({ label, value, status, icon: Icon }) => (
                    <Link
                      key={label}
                      to={
                        status === 'closed'
                          ? '/reports/intervention-implementation'
                          : status === 'in_progress'
                            ? '/interventions'
                            : '/interventions?status=' + status
                      }
                      className="action-row flex min-h-12 items-center gap-2.5 px-1 py-2 text-sm"
                    >
                      <Icon size={16} className="text-text-secondary" />
                      <span className="flex-1">{label}</span>
                      <span className="font-semibold tabular-nums">{value}</span>
                      <ArrowRight size={14} className="text-muted" />
                    </Link>
                  ))}
                </div>
                <p className="mx-5 my-3 text-xs text-muted">
                  Average time to start{' '}
                  <strong className="ml-1 text-ink">{number(data.average_hours, 1, ' hours')}</strong>
                </p>
              </Panel>
            </div>
          )}
          <Panel className="mt-5">
            <PanelTitle
              title={subject ? 'Recent classroom observations' : 'Recent learning gaps'}
              action={
                <Button variant="outline" size="small" asChild>
                  <Link to={subject ? '/observations' : '/learning-gaps'}>
                    View all <ArrowRight size={14} />
                  </Link>
                </Button>
              }
            />
            {subject ? (
              <DataTable
                rows={data.recent_observations}
                columns={[
                  { label: 'Student', render: (row) => row.student_name ?? 'Student record' },
                  { label: 'Observation', render: (row) => row.indicator_name },
                  { label: 'Observed', render: (row) => formatDate(row.observed_at, timezone) },
                ]}
              />
            ) : (
              <DataTable
                rows={data.recent_gaps}
                columns={[
                  {
                    label: 'Student',
                    render: (row) => (
                      <Link className="text-link" to={'/assessments/' + row.id}>
                        {row.student_name}
                      </Link>
                    ),
                  },
                  { label: 'Competency', render: (row) => row.competency_name },
                  {
                    label: 'Gap',
                    render: (row) => <Badge tone="amber">{number(row.gap, 2, ' pp')}</Badge>,
                  },
                  { label: 'Identified', render: (row) => formatDate(row.identified_at, timezone) },
                ]}
              />
            )}
          </Panel>
          {!subject && (
            <Panel className="mt-5">
              <PanelTitle title="Recent improvements" />
              <DataTable
                rows={data.recent_improvements}
                columns={[
                  {
                    label: 'Student',
                    render: (row) => (
                      <Link className="text-link" to={'/assessments/' + row.id}>
                        {row.student_name}
                      </Link>
                    ),
                  },
                  { label: 'Competency', render: (row) => row.competency_name },
                  {
                    label: 'Improvement',
                    render: (row) => (
                      <Badge tone="green">
                        +
                        {number(row.improvement, 2, row.comparison === 'raw_points' ? ' points' : ' pp')}
                      </Badge>
                    ),
                  },
                  { label: 'Reassessed', render: (row) => formatDate(row.assessed_at, timezone) },
                ]}
              />
            </Panel>
          )}
        </>
      )}
    </>
  );
}
