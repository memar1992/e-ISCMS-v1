import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  catalogs,
  createUser,
  roleLabels,
  schoolLogoMaxBytes,
  schoolLogoTypes,
  type Catalog,
} from '@eiscms/shared';
import type { Tables } from '@eiscms/shared/database';
import { ExternalLink, ImageIcon, Plus, Upload, X } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { DateTimePicker } from '../components/date-time-picker';
import {
  Badge,
  Button,
  Field,
  FormActions,
  Loading,
  Modal,
  PageHeader,
  Panel,
  PanelTitle,
  Problem,
} from '../components/ui';
import { formatDate, save, useOptions, useRecord, type Profile } from '../lib/api';
import { EvidenceTable } from './evidence';

type Row = Record<string, unknown> & { id: string };
type Option = { id: string; name: string };
type FieldSpec = [
  key: string,
  name: string,
  kind?: 'text' | 'number' | 'area' | 'check' | 'choice' | 'date' | 'password' | 'email',
  options?: string,
  help?: string,
];
type Lines = Record<string, string>;
type RuleRow = { label: string; target: number };
type Alignment = { competency_id: string; alignment: number };
type BehaviorRule = { indicator_id: string; eligible: boolean; suitability: number };
const catalogSource = z.object({
  title: z.string(),
  url: z.url({ protocol: /^https$/ }),
  note: z.string(),
});

const review: FieldSpec[] = [
  ['validation', 'Review status', 'choice', 'validation'],
  [
    'validation_reference',
    'Expert review reference',
    'text',
    undefined,
    'Required for expert-reviewed records. Keep the written approval with the school.',
  ],
];
const active: FieldSpec = ['active', 'Active', 'check'];
const catalogInfo = {
  students: {
    title: 'Students',
    name: 'student',
    description: 'Student identifiers and section enrollment.',
    fields: [
      ['name', 'Student name'],
      ['identifier', 'Student identifier'],
      ['section_id', 'Section', 'choice', 'sections'],
      ['enrolled_at', 'First enrollment date (optional)', 'date'],
      active,
    ],
  },
  sections: {
    title: 'Sections',
    name: 'section',
    description: 'Manage the classes teachers can be assigned to.',
    fields: [
      ['name', 'Section name'],
      ['grade_level', 'Grade level', 'number'],
      ['academic_year', 'Academic year'],
      active,
    ],
  },
  subjects: {
    title: 'Subjects',
    name: 'subject',
    description: 'Manage classroom subjects and identify General Mathematics.',
    fields: [
      ['name', 'Subject name'],
      ['code', 'Subject code'],
      ['general_mathematics', 'This is a General Mathematics subject', 'check'],
      active,
    ],
  },
  competencies: {
    title: 'Competencies',
    name: 'competency',
    description: 'Define the curriculum outcomes assessed by teachers.',
    fields: [
      ['name', 'Competency name'],
      ['code', 'Competency code'],
      ['subject_id', 'Subject', 'choice', 'subjects'],
      ['description', 'Description', 'area'],
      active,
    ],
  },
  'teacher-assignments': {
    title: 'Teacher assignments',
    name: 'teacher assignment',
    description: 'Give a teacher access to a section and subject.',
    fields: [
      ['teacher_id', 'Teacher', 'choice', 'users'],
      ['section_id', 'Section', 'choice', 'sections'],
      ['subject_id', 'Subject', 'choice', 'subjects'],
      active,
    ],
  },
  'assessment-instruments': {
    title: 'Assessment instruments',
    name: 'assessment instrument',
    description: 'Link an approved assessment identifier to a competency and assessment type.',
    fields: [
      ['title', 'Assessment title'],
      ['code', 'Assessment identifier'],
      ['competency_id', 'Competency', 'choice', 'competencies'],
      ['kind', 'Assessment type', 'choice', 'kind'],
      [
        'comparability_group',
        'Comparability group',
        'text',
        undefined,
        'Use the same approved group for assessments that can be compared.',
      ],
      ...review,
      active,
    ],
  },
  'behavioral-indicators': {
    title: 'Behavioral indicators',
    name: 'behavioral indicator',
    description: 'Define observable classroom events that teachers can record.',
    fields: [
      ['name', 'Indicator name'],
      ['code', 'Indicator code'],
      ['definition', 'Observable behavior', 'area'],
      ...review,
      active,
    ],
  },
  'remedial-activities': {
    title: 'Activity library',
    name: 'remedial activity',
    description: 'Find activities and view their instructions and materials.',
    fields: [
      ['title', 'Activity title'],
      ['description', 'Description', 'area'],
      ['objectives', 'Learning objectives', 'area'],
      ['instructions', 'Instructions', 'area'],
      ['materials', 'Required materials', 'area'],
      [
        'difficulty',
        'Difficulty class',
        'text',
        undefined,
        'Use a class name defined in the competency’s rule.',
      ],
      ['duration_minutes', 'Estimated duration (minutes)', 'number'],
      ...review,
      active,
    ],
  },
  'educational-rules': {
    title: 'Educational rules',
    name: 'rule version',
    description:
      'Publish reviewed mastery and recommendation criteria. Each version is retained in assessment history.',
    fields: [
      ['label', 'Version name'],
      ['competency_id', 'Competency', 'choice', 'competencies'],
      ['threshold', 'Mastery threshold (%)', 'number'],
      ['lookback_days', 'Observation lookback (days)', 'number'],
      ['difficulty_max', 'Maximum difficulty points', 'number'],
      ['unmatched_behavior_score', 'Points for an unmatched indicator', 'number'],
      ['require_behavior_match', 'Require an activity rule for every relevant indicator', 'check'],
      [
        'normalize_different_maxima',
        'Allow percentage comparisons for approved groups with different maximum scores',
        'check',
      ],
      ['alignment_rubric', 'Competency alignment rubric', 'area'],
      ['behavior_rubric', 'Behavioral suitability rubric', 'area'],
      ...review,
    ],
  },
  users: {
    title: 'Users and assignments',
    name: 'account',
    description: 'Manage school accounts, roles and active status.',
    fields: [
      ['name', 'Name'],
      ['email', 'School email', 'email'],
      ['role', 'Application role', 'choice', 'roles'],
      ['password', 'Temporary password', 'password'],
      active,
    ],
  },
  'system-settings': {
    title: 'System settings',
    name: 'settings',
    description: 'Set the school name and the time zone used to display dates and times.',
    fields: [
      ['school_name', 'School name'],
      ['timezone', 'Display time zone', 'text', undefined, 'Use an IANA name such as Asia/Manila.'],
    ],
  },
} satisfies Record<Catalog, { title: string; name: string; description: string; fields: FieldSpec[] }>;

function reviewBadge(value: unknown) {
  return value === 'approved' ? (
    <Badge tone="green">Expert reviewed</Badge>
  ) : value === 'demonstration' ? (
    <Badge tone="amber">Demonstration</Badge>
  ) : (
    <Badge>Draft</Badge>
  );
}
function heading(row: Row) {
  return String(row.name ?? row.title ?? row.label ?? row.code ?? 'Record');
}

export function CatalogPage({ resource, profile }: { resource: Catalog; profile: Profile }) {
  const meta = catalogInfo[resource];
  const admin = profile.role === 'administrator';
  const [edit, setEdit] = useState<string>();
  const assignments = useOptions<Tables<'profiles'>>('/users', {}, resource === 'teacher-assignments');
  const subjects = useOptions<Tables<'subjects'>>('/subjects', {}, resource === 'teacher-assignments');
  const sections = useOptions<Tables<'sections'>>('/sections', {}, resource === 'teacher-assignments');
  const capability = useOptions<Tables<'competencies'>>(
    '/competencies',
    {},
    resource === 'educational-rules' || resource === 'assessment-instruments',
  );
  const links =
    resource === 'users'
      ? [['/assignments', 'Teacher assignments']]
      : resource === 'educational-rules'
        ? [
            ['/instruments', 'Assessment instruments'],
            ['/indicators', 'Behavioral indicators'],
          ]
        : resource === 'competencies'
          ? [['/instruments', 'Assessment instruments']]
          : [];
  const nameFor = (options: Option[] | undefined, key: unknown) =>
    options?.find((s) => s.id === key)?.name ?? '—';
  const columns =
    resource === 'teacher-assignments'
      ? [
          { label: 'Teacher', render: (r: Row) => nameFor(assignments.data, r.teacher_id) },
          { label: 'Section', render: (r: Row) => nameFor(sections.data, r.section_id) },
          { label: 'Subject', render: (r: Row) => nameFor(subjects.data, r.subject_id) },
        ]
      : [
          {
            label: resource === 'educational-rules' ? 'Version' : 'Name',
            render: (r: Row) =>
              resource === 'remedial-activities' ? (
                <Link to={'/activities/' + r.id} className="text-link">
                  {heading(r)}
                </Link>
              ) : (
                <>
                  <span className="font-semibold">{heading(r)}</span>
                  <span className="caption">{String(r.code ?? r.email ?? '')}</span>
                  {catalogSource.safeParse(r.source).success && (
                    <span className="caption">DepEd reference</span>
                  )}
                </>
              ),
          },
          ...(resource === 'educational-rules' || resource === 'assessment-instruments'
            ? [{ label: 'Competency', render: (r: Row) => nameFor(capability.data, r.competency_id) }]
            : []),
          ...(resource === 'educational-rules'
            ? [
                {
                  label: 'Mastery threshold',
                  render: (r: Row) =>
                    r.threshold == null ? 'Set during review' : `${r.threshold}% · Version ${r.version}`,
                },
              ]
            : []),
          ...(resource === 'users'
            ? [{ label: 'Role', render: (r: Row) => roleLabels[r.role as keyof typeof roleLabels] }]
            : []),
        ];
  const showReview = [
    'educational-rules',
    'assessment-instruments',
    'behavioral-indicators',
    'remedial-activities',
  ].includes(resource);
  return (
    <>
      <PageHeader
        title={meta.title}
        note={meta.description}
        actions={
          <>
            {links.map(([to, label]) => (
              <Button asChild variant="outline" key={to}>
                <Link to={to}>
                  {label} <ExternalLink size={14} />
                </Link>
              </Button>
            ))}
            {admin && (
              <Button onClick={() => setEdit('new')}>
                <Plus size={16} />{' '}
                {resource === 'educational-rules' ? 'Publish version' : 'Add ' + meta.name}
              </Button>
            )}
          </>
        }
      />
      <EvidenceTable<Row>
        path={'/' + resource}
        columns={[
          ...columns,
          ...(showReview ? [{ label: 'Review', render: (r: Row) => reviewBadge(r.validation) }] : []),
          ...(resource !== 'educational-rules'
            ? [
                {
                  label: 'Status',
                  render: (r: Row) => (
                    <Badge tone={r.active ? 'green' : 'muted'}>{r.active ? 'Active' : 'Inactive'}</Badge>
                  ),
                },
              ]
            : []),
          ...(admin
            ? [
                {
                  label: 'Action',
                  render: (r: Row) =>
                    resource === 'educational-rules' ? (
                      <Button variant="ghost" size="small" onClick={() => setEdit('from:' + r.id)}>
                        New version from this rule
                      </Button>
                    ) : (
                      <Button variant="ghost" size="small" onClick={() => setEdit(r.id)}>
                        Edit
                      </Button>
                    ),
                },
              ]
            : []),
        ]}
      />
      {edit && (
        <CatalogForm
          resource={resource}
          record={edit === 'new' ? undefined : edit.replace(/^from:/, '')}
          profile={profile}
          copy={edit.startsWith('from:')}
          onClose={() => setEdit(undefined)}
        />
      )}
    </>
  );
}

export function ActivityDetail({ profile }: { profile: Profile }) {
  const { id } = useParams();
  const [edit, setEdit] = useState(false);
  const query = useRecord<
    Tables<'remedial_activities'> & { alignments: Alignment[]; behavior_rules: BehaviorRule[] }
  >('/remedial-activities/' + id);
  const competencies = useOptions<Tables<'competencies'>>('/competencies');
  const indicators = useOptions<Tables<'behavioral_indicators'>>('/behavioral-indicators');
  if (query.isPending)
    return (
      <Panel>
        <Loading />
      </Panel>
    );
  if (!query.data) return <Problem error={query.error} retry={() => void query.refetch()} />;
  const activity = query.data;
  return (
    <>
      <PageHeader
        back="/activities"
        title={activity.title}
        note={activity.description}
        actions={
          profile.role === 'administrator' && (
            <Button onClick={() => setEdit(true)}>Edit activity</Button>
          )
        }
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <PanelTitle title="Activity instructions" action={reviewBadge(activity.validation)} />
          <div className="grid gap-3 px-5 pb-5 text-sm">
            <p className="text-muted">
              {activity.duration_minutes} minutes · {activity.difficulty} ·{' '}
              {activity.active ? 'Active' : 'Inactive'}
            </p>
            <p className="whitespace-pre-wrap">{activity.instructions}</p>
            <p>
              <strong>Objectives</strong> · {activity.objectives}
            </p>
            <p>
              <strong>Materials</strong> · {activity.materials}
            </p>
          </div>
        </Panel>
        <Panel>
          <PanelTitle title="Curriculum and behavioral suitability" />
          <ul className="divider-list px-5 text-sm">
            {activity.alignments.map((entry) => (
              <li className="py-2.5" key={entry.competency_id}>
                {competencies.data?.find((c) => c.id === entry.competency_id)?.name ?? 'Competency'} ·{' '}
                {entry.alignment} alignment points
              </li>
            ))}
            {activity.behavior_rules.map((entry) => (
              <li className="py-2.5" key={entry.indicator_id}>
                {indicators.data?.find((c) => c.id === entry.indicator_id)?.name ?? 'Indicator'} ·{' '}
                {entry.eligible ? entry.suitability + ' suitability points' : 'Activity excluded'}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      {edit && (
        <CatalogForm
          resource="remedial-activities"
          profile={profile}
          record={id}
          onClose={() => setEdit(false)}
        />
      )}
    </>
  );
}

function SchoolLogoSettings() {
  const query = useQueryClient();
  const logo = useRecord<string | null>('/school-logo');
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File>();
  const update = useMutation({
    mutationFn: async (image: File | null) => {
      if (!image) return save<string | null>('/school-logo', { logo: null }, 'PATCH');
      if (!schoolLogoTypes.includes(image.type) || image.size > schoolLogoMaxBytes) {
        throw new Error('Choose a PNG, JPEG, or WebP image up to 1 MB.');
      }
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('The image could not be opened.'));
        reader.readAsDataURL(image);
      });
      const preview = new Image();
      preview.src = dataUrl;
      await preview.decode().catch(() => {
        throw new Error('The image could not be opened. Choose another file.');
      });
      return save<string | null>('/school-logo', { logo: dataUrl }, 'PATCH');
    },
    onSuccess: async (saved) => {
      await query.cancelQueries({ queryKey: ['/school-logo'] });
      query.setQueryData(['/school-logo'], saved);
      if (input.current) input.current.value = '';
      setFile(undefined);
      toast.success(saved ? 'School logo updated.' : 'School logo removed.');
    },
  });

  return (
    <Panel className="mt-4">
      <PanelTitle title="School logo" note="Shown in the workspace navigation." />
      <form
        className="grid gap-4 px-5 pb-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (file && !update.isPending) update.mutate(file);
        }}
      >
        <div className="grid gap-4 sm:grid-cols-[5rem_minmax(0,20rem)] sm:items-center">
          <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-paper text-muted">
            {logo.data ? (
              <img src={logo.data} alt="Current school logo" className="size-full object-contain" />
            ) : (
              <ImageIcon size={24} aria-hidden="true" />
            )}
          </div>
          <Field label="Logo image" help="PNG, JPEG, or WebP. Up to 1 MB.">
            <input
              ref={input}
              type="file"
              accept={schoolLogoTypes.join(',')}
              disabled={update.isPending}
              className="control min-w-0 max-w-full file:mr-2.5 file:rounded-full file:border-0 file:bg-paper file:px-2 file:text-inherit file:font-medium"
              onChange={(event) => {
                setFile(event.currentTarget.files?.[0]);
                update.reset();
              }}
            />
          </Field>
        </div>
        <Problem error={update.error ?? logo.error} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={!file || update.isPending}>
            <Upload size={16} /> Upload logo
          </Button>
          {logo.data && (
            <Button
              type="button"
              variant="outline"
              disabled={update.isPending}
              onClick={() => update.mutate(null)}
            >
              Remove logo
            </Button>
          )}
        </div>
      </form>
    </Panel>
  );
}

export function Settings({ profile }: { profile: Profile }) {
  const [edit, setEdit] = useState(false);
  return (
    <>
      <PageHeader
        title="System settings"
        note={catalogInfo['system-settings'].description}
        actions={<Button onClick={() => setEdit(true)}>Edit settings</Button>}
      />
      <Panel>
        <PanelTitle title="School workspace" />
        <dl className="grid gap-4 px-5 pb-5 sm:grid-cols-3">
          <div>
            <dt className="caption">School name</dt>
            <dd>{profile.settings.school_name}</dd>
          </div>
          <div>
            <dt className="caption">Display time zone</dt>
            <dd>{profile.settings.timezone}</dd>
          </div>
          <div>
            <dt className="caption">Workspace type</dt>
            <dd>{profile.settings.demo ? 'Fictional demonstration' : 'Official'}</dd>
          </div>
        </dl>
      </Panel>
      <SchoolLogoSettings />
      {edit && (
        <CatalogForm resource="system-settings" profile={profile} onClose={() => setEdit(false)} />
      )}
    </>
  );
}
export function Audit({ profile }: { profile: Profile }) {
  const [event, setEvent] = useState<Tables<'audit_logs'>>();
  const users = useOptions<Tables<'profiles'>>('/users');
  return (
    <>
      <PageHeader
        title="Audit log"
        note="Review significant changes to school records, permissions and instructional rules."
      />
      <EvidenceTable<Tables<'audit_logs'>>
        path="/audit-logs"
        columns={[
          {
            label: 'Event',
            render: (r) => (
              <button className="text-link" onClick={() => setEvent(r)}>
                {r.event.replace(/[._-]/g, ' ')}
              </button>
            ),
          },
          {
            label: 'Recorded by',
            render: (r) => users.data?.find((u) => u.id === r.actor_id)?.name ?? 'School account',
          },
          {
            label: 'Date and time',
            render: (r) => formatDate(r.created_at, profile.settings.timezone, true),
          },
        ]}
      />
      {event && (
        <Modal title="Audit event" description={event.event} onClose={() => setEvent(undefined)}>
          <dl className="grid gap-2 text-sm">
            <dt className="font-semibold">Record reference</dt>
            <dd>{event.target_id ?? 'School settings'}</dd>
            <dt className="font-semibold">Recorded</dt>
            <dd>{formatDate(event.created_at, profile.settings.timezone, true)}</dd>
          </dl>
          <pre className="overflow-auto rounded-lg bg-paper p-3 text-xs">
            {JSON.stringify(event.details, null, 2)}
          </pre>
        </Modal>
      )}
    </>
  );
}

export function CatalogForm({
  resource,
  record,
  copy,
  profile,
  onClose,
}: {
  resource: Catalog;
  record?: string;
  copy?: boolean;
  profile: Profile;
  onClose: () => void;
}) {
  const detail = useRecord<Row>('/' + resource + '/' + record, !!record);
  const meta = catalogInfo[resource];
  const title =
    resource === 'system-settings'
      ? 'Edit system settings'
      : resource === 'educational-rules'
        ? 'Publish rule version'
        : (record ? 'Edit ' : 'Add ') + meta.name;
  return (
    <Modal title={title} description={meta.description} onClose={onClose}>
      {!!record && detail.isPending ? (
        <Loading />
      ) : !!record && detail.error ? (
        <Problem error={detail.error} retry={() => void detail.refetch()} />
      ) : (
        <ConfigurationFields
          resource={resource}
          record={copy ? undefined : record}
          data={resource === 'system-settings' ? profile.settings : detail.data}
          profile={profile}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}

function ConfigurationFields({
  resource,
  record,
  data,
  profile,
  onClose,
}: {
  resource: Catalog;
  record?: string;
  data?: Record<string, unknown>;
  profile: Profile;
  onClose: () => void;
}) {
  const [values, setValues] = useState<Record<string, unknown>>(() => ({
    active: true,
    validation: 'draft',
    role: 'subject_teacher',
    kind: 'initial',
    ...data,
  }));
  const [targets, setTargets] = useState<RuleRow[]>(() =>
    Object.entries((data?.difficulty_targets ?? {}) as Record<string, number>).map(
      ([label, target]) => ({ label, target }),
    ),
  );
  const [alignments, setAlignments] = useState<Alignment[]>(() =>
    ((data?.alignments ?? []) as Alignment[]).map(({ competency_id, alignment }) => ({
      competency_id,
      alignment,
    })),
  );
  const [behavior, setBehavior] = useState<BehaviorRule[]>(() =>
    ((data?.behavior_rules ?? []) as BehaviorRule[]).map(({ indicator_id, eligible, suitability }) => ({
      indicator_id,
      eligible,
      suitability,
    })),
  );
  const [errors, setErrors] = useState<Lines>({});
  const client = useQueryClient();
  const fields = catalogInfo[resource].fields.filter(
    ([key]) =>
      !(resource === 'users' && (record ? key === 'password' || key === 'email' : key === 'active')) &&
      !(record && key === 'enrolled_at'),
  );
  const source = catalogSource.safeParse(data?.source);
  const has = (key: string) => fields.some((field) => field[3] === key);
  const sections = useOptions<Option>('/sections', {}, has('sections'));
  const subjects = useOptions<Option>('/subjects', {}, has('subjects'));
  const competencies = useOptions<Option>(
    '/competencies',
    {},
    has('competencies') || resource === 'remedial-activities',
  );
  const users = useOptions<Tables<'profiles'>>('/users', {}, has('users'));
  const indicators = useOptions<Option>(
    '/behavioral-indicators',
    {},
    resource === 'remedial-activities',
  );
  const versions = useOptions<Tables<'rule_versions'>>(
    '/educational-rules',
    {},
    resource === 'remedial-activities',
  );
  const choices: Record<string, Option[] | undefined> = {
    sections: sections.data,
    subjects: subjects.data,
    competencies: competencies.data,
    users: users.data?.filter((u) => u.role !== 'administrator'),
    roles: Object.entries(roleLabels).map(([id, name]) => ({ id, name })),
    kind: [
      { id: 'initial', name: 'Initial assessment' },
      { id: 'reassessment', name: 'Follow-up reassessment' },
    ],
    validation: [
      { id: 'draft', name: 'Draft' },
      profile.settings.demo
        ? { id: 'demonstration', name: 'Demonstration' }
        : { id: 'approved', name: 'Expert reviewed' },
    ],
  };
  const edit = resource === 'system-settings' || !!record;
  const write = useMutation({
    mutationFn: (payload: unknown) =>
      save('/' + resource + (record ? '/' + record : ''), payload, edit ? 'PATCH' : 'POST'),
    onSuccess: () => {
      void client.invalidateQueries();
      toast.success(resource === 'educational-rules' ? 'Rule version saved.' : 'Changes saved.');
      onClose();
    },
  });
  function set(key: string, value: unknown) {
    setValues((prior) => ({ ...prior, [key]: value }));
    setErrors((prior) => ({ ...prior, [key]: '' }));
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    const input: Record<string, unknown> = {};
    for (const [key, , kind] of fields) {
      const value = values[key];
      if (kind === 'date') {
        if (value) input[key] = value;
      } else if (kind === 'number')
        input[key] = value === '' || value == null ? undefined : Number(value);
      else if (kind === 'check') input[key] = value === true;
      else if (key === 'validation_reference' || key === 'comparability_group')
        input[key] = value || null;
      else input[key] = value ?? '';
    }
    if (resource === 'remedial-activities') {
      input.alignments = alignments;
      input.behavior_rules = behavior;
    }
    if (resource === 'educational-rules') {
      if (targets.length === 0 || new Set(targets.map((t) => t.label.trim())).size !== targets.length) {
        setErrors({ difficulty_targets: 'Add distinct names and targets for the difficulty classes.' });
        return;
      }
      input.difficulty_targets = Object.fromEntries(
        targets.map(({ label, target }) => [label.trim(), target]),
      );
    }
    const schema: z.ZodType = resource === 'users' && !edit ? createUser : catalogs[resource];
    const valid = schema.safeParse(input);
    if (!valid.success) {
      const messages = Object.fromEntries(
        valid.error.issues.map((issue) => [String(issue.path[0]), issue.message]),
      );
      setErrors(messages);
      return;
    }
    setErrors({});
    write.mutate(valid.data);
  }

  const currentRubrics = alignments.flatMap(({ competency_id }) => {
    const version = versions.data
      ?.filter(
        (rule) =>
          rule.competency_id === competency_id &&
          rule.validation === (profile.settings.demo ? 'demonstration' : 'approved'),
      )
      .sort((a, b) => b.version - a.version)[0];
    return version ? [version] : [];
  });
  return (
    <form className="grid gap-4" noValidate onSubmit={submit}>
      {source.success && (
        <aside className="grid gap-2 rounded-lg border border-line bg-paper p-3 text-sm">
          <p className="font-semibold">DepEd reference</p>
          <p className="leading-relaxed text-muted">{source.data.note}</p>
          <a
            className="text-link inline-flex w-fit items-center gap-1.5 text-xs"
            href={source.data.url}
            target="_blank"
            rel="noreferrer"
          >
            {source.data.title}
            <ExternalLink className="shrink-0" size={13} aria-hidden="true" />
          </a>
        </aside>
      )}
      <Problem
        error={
          write.error ??
          sections.error ??
          subjects.error ??
          competencies.error ??
          users.error ??
          indicators.error ??
          versions.error
        }
      />
      {Object.values(errors).some(Boolean) && (
        <p className="text-sm text-danger" role="alert">
          Review the highlighted values before saving.
        </p>
      )}
      {fields.map(([key, label, kind, options, help]) => {
        const value = values[key];
        const error = errors[key];
        if (kind === 'date')
          return (
            <DateTimePicker
              key={key}
              label={label}
              timezone={profile.settings.timezone}
              value={String(value ?? '')}
              onChange={(instant) => set(key, instant)}
              error={error}
              clearable
            />
          );
        if (kind === 'check')
          return (
            <label key={key} className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 size-4 accent-ink"
                checked={value === true}
                onChange={(e) => set(key, e.target.checked)}
              />
              {label}
            </label>
          );
        return (
          <Field key={key} label={label} error={error} help={help}>
            {kind === 'choice' ? (
              <select
                className="control"
                aria-invalid={!!error}
                value={String(value ?? '')}
                onChange={(e) => set(key, e.target.value)}
              >
                <option value="">Choose {label.toLowerCase()}</option>
                {choices[options ?? '']?.map((opt) => (
                  <option value={opt.id} key={opt.id}>
                    {opt.name}
                  </option>
                ))}
              </select>
            ) : kind === 'area' ? (
              <textarea
                className="control"
                aria-invalid={!!error}
                value={String(value ?? '')}
                onChange={(e) => set(key, e.target.value)}
              />
            ) : (
              <input
                className="control"
                aria-invalid={!!error}
                type={kind ?? 'text'}
                step={kind === 'number' ? '.01' : undefined}
                autoComplete={kind === 'password' ? 'new-password' : undefined}
                value={String(value ?? '')}
                onChange={(e) => set(key, e.target.value)}
              />
            )}
          </Field>
        );
      })}
      {resource === 'educational-rules' && (
        <fieldset className="grid gap-2 rounded-lg border border-line p-3">
          <legend className="px-1 text-sm font-semibold">Difficulty classes</legend>
          <p className="text-xs text-muted">
            Set the target gap in percentage points for each activity class.
          </p>
          {targets.map((entry, i) => (
            <div key={i} className="flex items-end gap-2">
              <Field label="Class name">
                <input
                  className="control"
                  value={entry.label}
                  onChange={(e) =>
                    setTargets(targets.map((r, j) => (i === j ? { ...r, label: e.target.value } : r)))
                  }
                />
              </Field>
              <Field label="Target (% points)">
                <input
                  className="control"
                  type="number"
                  min="0"
                  max="100"
                  step=".01"
                  value={entry.target}
                  onChange={(e) =>
                    setTargets(
                      targets.map((r, j) => (i === j ? { ...r, target: Number(e.target.value) } : r)),
                    )
                  }
                />
              </Field>
              <Button
                size="icon"
                variant="ghost"
                type="button"
                aria-label="Remove difficulty class"
                onClick={() => setTargets(targets.filter((_, j) => i !== j))}
              >
                <X size={16} />
              </Button>
            </div>
          ))}
          <Problem error={errors.difficulty_targets ? new Error(errors.difficulty_targets) : null} />
          <Button
            type="button"
            variant="outline"
            size="small"
            className="justify-self-start"
            onClick={() => setTargets([...targets, { label: '', target: 0 }])}
          >
            Add difficulty class
          </Button>
        </fieldset>
      )}
      {resource === 'remedial-activities' && (
        <>
          <fieldset className="grid gap-2 rounded-lg border border-line p-3">
            <legend className="px-1 text-sm font-semibold">Competency alignment</legend>
            {alignments.map((entry, i) => (
              <div
                className="grid grid-cols-[minmax(0,1fr)_minmax(4rem,7rem)_auto] items-end gap-2"
                key={i}
              >
                <Field label="Competency">
                  <select
                    className="control"
                    value={entry.competency_id}
                    onChange={(e) =>
                      setAlignments(
                        alignments.map((r, j) =>
                          i === j ? { ...r, competency_id: e.target.value } : r,
                        ),
                      )
                    }
                  >
                    <option value="">Choose competency</option>
                    {competencies.data?.map((opt) => (
                      <option value={opt.id} key={opt.id}>
                        {opt.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Points">
                  <input
                    className="control"
                    type="number"
                    min="0"
                    value={entry.alignment}
                    onChange={(e) =>
                      setAlignments(
                        alignments.map((r, j) =>
                          i === j ? { ...r, alignment: Number(e.target.value) } : r,
                        ),
                      )
                    }
                  />
                </Field>
                <Button
                  size="icon"
                  variant="ghost"
                  type="button"
                  aria-label="Remove alignment"
                  onClick={() => setAlignments(alignments.filter((_, j) => i !== j))}
                >
                  <X size={16} />
                </Button>
              </div>
            ))}
            <Problem error={errors.alignments ? new Error(errors.alignments) : null} />
            <Button
              type="button"
              variant="outline"
              size="small"
              className="justify-self-start"
              onClick={() => setAlignments([...alignments, { competency_id: '', alignment: 0 }])}
            >
              Add competency
            </Button>
            {currentRubrics.map((version) => (
              <p className="text-xs leading-relaxed text-muted" key={version.id}>
                <strong>{version.label}</strong> · {version.alignment_rubric}
              </p>
            ))}
          </fieldset>
          <fieldset className="grid gap-2 rounded-lg border border-line p-3">
            <legend className="px-1 text-sm font-semibold">Behavioral suitability</legend>
            {behavior.map((entry, i) => (
              <div className="rounded-lg border border-line p-2" key={i}>
                <div className="grid grid-cols-[minmax(0,1fr)_minmax(4rem,7rem)_auto] items-end gap-2">
                  <Field label="Indicator">
                    <select
                      className="control"
                      value={entry.indicator_id}
                      onChange={(e) =>
                        setBehavior(
                          behavior.map((r, j) => (i === j ? { ...r, indicator_id: e.target.value } : r)),
                        )
                      }
                    >
                      <option value="">Choose indicator</option>
                      {indicators.data?.map((opt) => (
                        <option value={opt.id} key={opt.id}>
                          {opt.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Points">
                    <input
                      className="control"
                      type="number"
                      min="0"
                      value={entry.suitability}
                      onChange={(e) =>
                        setBehavior(
                          behavior.map((r, j) =>
                            i === j ? { ...r, suitability: Number(e.target.value) } : r,
                          ),
                        )
                      }
                    />
                  </Field>
                  <Button
                    size="icon"
                    variant="ghost"
                    type="button"
                    aria-label="Remove behavioral rule"
                    onClick={() => setBehavior(behavior.filter((_, j) => i !== j))}
                  >
                    <X size={16} />
                  </Button>
                </div>
                <label className="mt-2 flex gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="accent-ink"
                    checked={entry.eligible}
                    onChange={(e) =>
                      setBehavior(
                        behavior.map((r, j) => (i === j ? { ...r, eligible: e.target.checked } : r)),
                      )
                    }
                  />{' '}
                  Eligible when this indicator is present
                </label>
              </div>
            ))}
            <Problem error={errors.behavior_rules ? new Error(errors.behavior_rules) : null} />
            <Button
              type="button"
              variant="outline"
              size="small"
              className="justify-self-start"
              onClick={() =>
                setBehavior([...behavior, { indicator_id: '', suitability: 0, eligible: true }])
              }
            >
              Add behavioral indicator
            </Button>
            {currentRubrics.map((version) => (
              <p className="text-xs leading-relaxed text-muted" key={version.id}>
                <strong>{version.label}</strong> · {version.behavior_rubric}
              </p>
            ))}
          </fieldset>
        </>
      )}
      <FormActions
        busy={write.isPending}
        label={resource === 'educational-rules' ? 'Save rule version' : 'Save changes'}
        onClose={onClose}
      />
    </form>
  );
}
