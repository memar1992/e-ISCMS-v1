import { createClient, type PostgrestError, type SupabaseClient } from '@supabase/supabase-js';
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { z } from 'zod';
import {
  assessmentInput,
  catalogs,
  classInput,
  correctionInput,
  createUser,
  filters,
  id,
  interventionNotes,
  interventionTime,
  observationInput,
  reports,
  schoolInstant,
  schoolLogoInput,
  schoolLogoMaxBytes,
  selectActivity,
  type Catalog,
  type Report,
} from '../../../packages/shared/src/index.js';
import type { Database, Json, Tables } from '@eiscms/shared/database';

type Client = SupabaseClient<Database>;
type AppEnv = {
  Variables: { db: Client; profile: Tables<'profiles'>; settings: Tables<'system_settings'> };
};
type Request = Context<AppEnv>;
type Relations = Omit<Database['public'], 'Tables' | 'Views'> & {
  Tables: Database['public']['Tables'] & Database['public']['Views'];
  Views: Record<string, never>;
};
function relation<Relation extends keyof Relations['Tables']>(db: Client, name: Relation) {
  return (db as unknown as SupabaseClient<{ public: Relations }>).from(name);
}
type Config = { url?: string; key?: string; secret?: string; origins?: string[] };

const resources = {
  students: ['student_directory', 'name'],
  sections: ['sections', 'name'],
  subjects: ['subjects', 'name'],
  competencies: ['competencies', 'name'],
  'assessment-instruments': ['assessments', 'title'],
  'behavioral-indicators': ['behavioral_indicators', 'name'],
  'teacher-assignments': ['teacher_assignments', 'teacher_id'],
  'educational-rules': ['rule_versions', 'label'],
  'remedial-activities': ['remedial_activities', 'title'],
  users: ['profiles', 'name'],
  'system-settings': ['system_settings', 'school_name'],
} as const;

const evidence = {
  observations: ['observation_directory', 'observed_at'],
  results: ['result_directory', 'assessed_at'],
  interventions: ['intervention_directory', 'created_at'],
  recommendations: ['recommendation_directory', 'created_at'],
  audit: ['audit_logs', 'created_at'],
} as const;

class ApiError extends Error {
  constructor(
    public status: 400 | 401 | 403 | 404 | 409 | 413 | 422 | 429 | 500 | 503,
    public code: string,
    message: string,
    public fields?: Record<string, string[] | undefined>,
  ) {
    super(message);
  }
}

function check(error: PostgrestError | null) {
  if (!error) return;
  if (error.code === '42501')
    throw new ApiError(403, 'forbidden', 'You do not have access to this action.');
  if (error.code === '23505')
    throw new ApiError(409, 'duplicate', 'A record with these details already exists.');
  if (error.code === 'PT404' || error.code === 'PGRST116')
    throw new ApiError(404, 'not_found', 'This record is unavailable.');
  if (error.code === 'PT429')
    throw new ApiError(429, 'rate_limited', 'Too many account requests. Try again in a minute.');
  if (error.code === '22023') throw new ApiError(422, 'invalid_data', error.message);
  if (['23502', '23503', '23514', '22P02', '22003'].includes(error.code)) {
    throw new ApiError(422, 'invalid_data', 'Check the record values and referenced records.');
  }
  console.error('Database request failed', error.code);
  throw new ApiError(500, 'database_error', 'The school records could not be loaded or saved.');
}

function parsed<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new ApiError(
      422,
      'invalid_input',
      'Check the highlighted fields.',
      z.flattenError(result.error).fieldErrors,
    );
  }
  return result.data;
}

async function body<T>(c: Request, schema: z.ZodType<T>) {
  let input: unknown;
  try {
    input = await c.req.json();
  } catch {
    throw new ApiError(400, 'invalid_json', 'Enter a valid JSON request.');
  }
  return parsed(schema, input);
}

function page(c: Request) {
  return parsed(filters, c.req.query());
}

function admin(c: Request) {
  if (c.var.profile.role !== 'administrator')
    throw new ApiError(403, 'forbidden', 'Administrator access is required.');
}

function math(c: Request) {
  if (c.var.profile.role !== 'math_teacher')
    throw new ApiError(403, 'forbidden', 'General Mathematics teacher access is required.');
}

function requireRecord<T>(data: T | null) {
  if (!data) throw new ApiError(404, 'not_found', 'This record is unavailable.');
  return data;
}

function escapedLike(value: string) {
  return `%${value.replace(/[\\%_*]/g, '\\$&')}%`;
}

async function catalogList(c: Request, resource: Catalog) {
  if (resource === 'users') admin(c);
  if (resource === 'system-settings') return c.json({ data: c.var.settings });
  const [table, column] = resources[resource];
  const p = page(c);
  const offset = (p.page - 1) * p.limit;
  let q = relation(c.var.db, table)
    .select('*', { count: 'exact' })
    .order(column)
    .order('id')
    .range(offset, offset + p.limit - 1);
  if (p.search && resource !== 'teacher-assignments')
    q = q.ilike(resource === 'students' ? 'search_label' : column, escapedLike(p.search));
  if (p.section && resource === 'students') q = q.filter('section_id', 'eq', p.section);
  if (p.competency && resource === 'assessment-instruments')
    q = q.filter('competency_id', 'eq', p.competency);
  if (p.kind && resource === 'assessment-instruments') q = q.filter('kind', 'eq', p.kind);
  const { data, error, count } = await q;
  check(error);
  return c.json({ data, total: count ?? 0, page: p.page, limit: p.limit });
}

async function catalogDetail(c: Request, resource: Catalog, record: string) {
  if (resource === 'users') admin(c);
  const [table] = resources[resource];
  const { data, error } = await relation(c.var.db, table)
    .select('*')
    .filter('id', 'eq', record)
    .maybeSingle();
  check(error);
  if (resource === 'remedial-activities') {
    const [alignments, behavior] = await Promise.all([
      c.var.db.from('remedial_activity_competencies').select('*').eq('activity_id', record),
      c.var.db.from('remedial_activity_behavioral_rules').select('*').eq('activity_id', record),
    ]);
    check(alignments.error);
    check(behavior.error);
    return c.json({
      data: {
        ...(requireRecord(data) as unknown as Tables<'remedial_activities'>),
        alignments: alignments.data,
        behavior_rules: behavior.data,
      },
    });
  }
  return c.json({ data: requireRecord(data) });
}

async function configure(c: Request, resource: Catalog, record?: string) {
  admin(c);
  const schema = catalogs[resource];
  const values = await body<Json>(c, (record ? schema.partial() : schema) as z.ZodType<Json>);
  const { data, error } = await c.var.db.rpc('configure_school', {
    p_resource: resource,
    p_data: values,
    p_id: record,
  });
  check(error);
  return c.json({ data: { id: data } }, record ? 200 : 201);
}

type Evidence = keyof typeof evidence;
type HistoryView =
  'result_directory' | 'observation_directory' | 'intervention_directory' | 'recommendation_directory';

async function studentHistory(db: Client, view: HistoryView, student: string, dateField: string) {
  const size = 250;
  const rows: Tables<HistoryView>[] = [];
  for (let offset = 0; ; offset += size) {
    const { data, error } = await relation(db, view)
      .select('*')
      .filter('student_id', 'eq', student)
      .order(dateField, { ascending: false })
      .order('created_at', { ascending: false })
      .order('id')
      .range(offset, offset + size - 1);
    check(error);
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < size) return rows;
  }
}

async function evidenceList(c: Request, area: Evidence, mode?: Report | 'reassessments') {
  if (area === 'audit') admin(c);
  if (area !== 'audit' && area !== 'observations' && c.var.profile.role === 'subject_teacher') {
    throw new ApiError(403, 'forbidden', 'This page requires assessment access.');
  }
  const [table, dateField] = evidence[area];
  const p = page(c);
  const offset = (p.page - 1) * p.limit;
  let q = relation(c.var.db, table)
    .select('*', { count: 'exact' })
    .order(dateField, { ascending: false })
    .order('id')
    .range(offset, offset + p.limit - 1);
  if (p.search) q = q.ilike(area === 'audit' ? 'event' : 'student_name', escapedLike(p.search));
  if (area !== 'audit') {
    if (p.student) q = q.filter('student_id', 'eq', p.student);
    if (p.section) q = q.filter('section_id', 'eq', p.section);
    if (p.competency && area !== 'observations') q = q.filter('competency_id', 'eq', p.competency);
    if (p.teacher && area !== 'recommendations') q = q.filter('teacher_id', 'eq', p.teacher);
  }
  if (p.from || p.to) {
    try {
      if (p.from)
        q = q.filter(dateField, 'gte', schoolInstant(p.from + 'T00:00:00', c.var.settings.timezone));
      if (p.to) {
        const nextDay = new Date(Date.parse(p.to) + 86_400_000).toISOString().slice(0, 10);
        q = q.filter(dateField, 'lt', schoolInstant(nextDay + 'T00:00:00', c.var.settings.timezone));
      }
    } catch {
      throw new ApiError(422, 'invalid_date', 'Check the date range in the school time zone.');
    }
  }
  if (area === 'results') {
    if (mode !== undefined) q = q.filter('superseded_at', 'is', null);
    if (p.kind) q = q.filter('kind', 'eq', p.kind);
    if (mode === 'learning-gaps') q = q.filter('mastered', 'eq', false);
    if (p.mastery) q = q.filter('mastered', 'eq', p.mastery === 'mastered');
    if (
      mode === 'academic-progress' ||
      mode === 'normalized-learning-gain' ||
      mode === 'reassessments'
    ) {
      q = q.not('pretest_id', 'is', null);
    }
  }
  if (area === 'interventions' && p.status) q = q.filter('status', 'eq', p.status);
  const { data, error, count } = await q;
  check(error);
  return c.json({ data, total: count ?? 0, page: p.page, limit: p.limit });
}

function reportArea(report: Report): Evidence {
  if (report === 'behavioral-observations') return 'observations';
  if (report === 'remedial-recommendations') return 'recommendations';
  if (report === 'intervention-implementation' || report === 'intervention-timeliness')
    return 'interventions';
  return 'results';
}

async function assessment(c: Request, intervention?: string) {
  math(c);
  const payload = await body(c, assessmentInput);
  const { data, error } = await c.var.db.rpc('record_assessment', {
    p_student: payload.student_id,
    p_assessment: payload.assessment_id,
    p_attained: payload.attained,
    p_maximum: payload.maximum,
    p_assessed_at: payload.assessed_at,
    p_remarks: payload.remarks ?? undefined,
    p_intervention: intervention,
  });
  check(error);
  return c.json({ data: { id: data } }, 201);
}

async function observe(c: Request, observationId?: string) {
  const input = await body(c, observationInput);
  const { data, error } = await c.var.db.rpc('save_observation', {
    p_student: input.student_id,
    p_subject: input.subject_id,
    p_indicator: input.indicator_id,
    p_observed_at: input.observed_at,
    p_remarks: input.remarks ?? undefined,
    p_id: observationId,
  });
  check(error);
  return c.json({ data: { id: data } }, observationId ? 200 : 201);
}

function parameter(c: Request) {
  return parsed(id, c.req.param('id'));
}

export function createApp(
  config: Config = {
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_PUBLISHABLE_KEY,
    secret: process.env.SUPABASE_SECRET_KEY,
    origins: process.env.ALLOWED_ORIGINS?.split(',').map((origin) => origin.trim()),
  },
) {
  const app = new Hono<AppEnv>().basePath('/api/v1');
  app.use('*', secureHeaders());
  app.use(
    '*',
    cors({
      origin: (origin, c) =>
        config.origins?.includes(origin) || origin === new URL(c.req.url).origin ? origin : undefined,
      allowHeaders: ['Authorization', 'Content-Type'],
      allowMethods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
    }),
  );
  app.use('*', (c, next) =>
    bodyLimit({
      maxSize:
        c.req.path === '/api/v1/school-logo' && c.req.method === 'PATCH'
          ? schoolLogoMaxBytes * 2
          : 128 * 1024,
      onError: () => {
        throw new ApiError(413, 'request_too_large', 'This request is too large.');
      },
    })(c, next),
  );
  app.use('*', async (c, next) => {
    c.header('Cache-Control', 'no-store');
    await next();
  });
  app.get('/health', (c) => c.json({ data: { status: 'ok' } }));
  app.use('*', async (c, next) => {
    const token = c.req.header('Authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1];
    if (!token) throw new ApiError(401, 'unauthenticated', 'Sign in to continue.');
    if (!config.url || !config.key)
      throw new ApiError(503, 'configuration', 'The school connection is not configured.');
    const db = createClient<Database>(config.url, config.key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const user = await db.auth.getUser(token);
    if (user.error || !user.data.user)
      throw new ApiError(401, 'unauthenticated', 'Your session ended. Sign in again.');
    const [profile, settings] = await Promise.all([
      db.from('profiles').select('*').eq('id', user.data.user.id).maybeSingle(),
      db.from('system_settings').select('*').maybeSingle(),
    ]);
    check(profile.error);
    check(settings.error);
    if (!profile.data?.active || !settings.data)
      throw new ApiError(
        403,
        'disabled',
        'Your account is inactive. Contact your school administrator.',
      );
    c.set('db', db);
    c.set('profile', profile.data);
    c.set('settings', settings.data);
    await next();
  });
  app.get('/me', (c) => c.json({ data: { ...c.var.profile, settings: c.var.settings } }));
  app.get('/school-logo', async (c) => {
    const { data, error } = await c.var.db.from('school_logo').select('data_url').maybeSingle();
    check(error);
    return c.json({ data: data?.data_url ?? null });
  });
  app.patch('/school-logo', async (c) => {
    admin(c);
    const { logo } = await body(c, schoolLogoInput);
    const { error } = await c.var.db.rpc('set_school_logo', { p_logo: logo ?? undefined });
    check(error);
    return c.json({ data: logo });
  });
  app.get('/dashboard', async (c) => {
    const { data, error } = await c.var.db.rpc('dashboard');
    check(error);
    return c.json({ data });
  });
  for (const resource of Object.keys(resources) as Catalog[]) {
    app.get('/' + resource, (c) => catalogList(c, resource));
    if (resource === 'system-settings') {
      app.patch('/' + resource, (c) => configure(c, resource));
      continue;
    }
    app.get('/' + resource + '/:id', (c) => catalogDetail(c, resource, parameter(c)));
    if (resource !== 'users') app.post('/' + resource, (c) => configure(c, resource));
    if (resource !== 'educational-rules')
      app.patch('/' + resource + '/:id', (c) => configure(c, resource, parameter(c)));
  }
  app.post('/users', async (c) => {
    admin(c);
    const input = await body(c, createUser);
    if (!config.url || !config.secret)
      throw new ApiError(503, 'configuration', 'Account creation is unavailable.');
    const limit = await c.var.db.rpc('account_request');
    check(limit.error);
    const privileged = createClient<Database>(config.url, config.secret, {
      auth: { persistSession: false },
    });
    const { data, error } = await privileged.auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: true,
      app_metadata: { eiscms_role: input.role, eiscms_name: input.name, eiscms_actor: c.var.profile.id },
    });
    if (error) {
      if (error.code === 'email_exists' || error.code === 'user_already_exists') {
        throw new ApiError(409, 'duplicate', 'An account already uses that email address.');
      }
      console.error('Account provisioning failed', error.code ?? error.status);
      throw new ApiError(
        422,
        'account_error',
        'The account could not be created. Check the email and password.',
      );
    }
    return c.json({ data: { id: data.user.id } }, 201);
  });
  app.get('/assessments', (c) => catalogList(c, 'assessment-instruments'));
  app.get('/assessment-results', (c) => evidenceList(c, 'results'));
  app.post('/assessment-results', (c) => assessment(c));
  app.post('/assessment-results/class', async (c) => {
    math(c);
    const input = await body(c, classInput);
    const { data, error } = await c.var.db.rpc('record_class_scores', {
      p_section: input.section_id,
      p_assessment: input.assessment_id,
      p_maximum: input.maximum,
      p_assessed_at: input.assessed_at,
      p_scores: input.scores,
    });
    check(error);
    return c.json({ data: { saved: data } }, 201);
  });
  app.get('/learning-gaps', (c) => evidenceList(c, 'results', 'learning-gaps'));
  const resultDetail = async (c: Request, gap = false) => {
    const { data, error } = await c.var.db
      .from('result_directory')
      .select('*')
      .eq(gap ? 'gap_id' : 'id', parameter(c))
      .maybeSingle();
    check(error);
    const result = requireRecord(data);
    const { data: sessions, error: historyError } = result.gap_id
      ? await c.var.db
          .from('recommendation_sessions')
          .select('id, created_at, shortage')
          .eq('gap_id', result.gap_id)
          .order('created_at')
      : { data: [], error: null };
    check(historyError);
    return c.json({ data: { ...result, sessions } });
  };
  app.get('/assessment-results/:id', (c) => resultDetail(c));
  app.get('/learning-gaps/:id', (c) => resultDetail(c, true));
  app.post('/assessment-results/:id/correct', async (c) => {
    const record = parameter(c);
    const payload = await body(c, correctionInput);
    const original = await c.var.db
      .from('assessment_results')
      .select('student_id, assessment_id, assessed_at')
      .filter('id', 'eq', record)
      .maybeSingle();
    check(original.error);
    const prior = requireRecord(original.data);
    const { data, error } = await c.var.db.rpc('record_assessment', {
      p_student: prior.student_id,
      p_assessment: prior.assessment_id,
      p_assessed_at: prior.assessed_at,
      p_attained: payload.attained,
      p_maximum: payload.maximum,
      p_corrects: record,
      p_reason: payload.reason,
    });
    check(error);
    return c.json({ data: { id: data } }, 201);
  });
  app.get('/behavioral-observations', (c) => evidenceList(c, 'observations'));
  app.post('/behavioral-observations', (c) => observe(c));
  app.patch('/behavioral-observations/:id', (c) => observe(c, parameter(c)));
  app.get('/interventions', (c) => evidenceList(c, 'interventions'));
  app.get('/interventions/:id', async (c) => {
    const { data, error } = await c.var.db
      .from('intervention_directory')
      .select('*')
      .eq('id', parameter(c))
      .maybeSingle();
    check(error);
    return c.json({ data: requireRecord(data) });
  });
  app.get('/reassessments', (c) => evidenceList(c, 'results', 'reassessments'));
  app.post('/interventions/:id/reassess', (c) => assessment(c, parameter(c)));
  app.get('/recommendations', (c) => evidenceList(c, 'recommendations'));
  app.get('/recommendations/:id', async (c) => {
    const sessionId = parameter(c);
    const [header, items] = await Promise.all([
      c.var.db
        .from('recommendation_sessions')
        .select('*, learning_gap_records(result_id)')
        .eq('id', sessionId)
        .maybeSingle(),
      c.var.db.from('recommendation_items').select('*').eq('session_id', sessionId).order('rank'),
    ]);
    check(header.error);
    check(items.error);
    return c.json({ data: { ...requireRecord(header.data), items: items.data } });
  });
  app.post('/recommendations/:id/select', async (c) => {
    math(c);
    const { item_id } = await body(c, selectActivity);
    const { data: cycle, error } = await c.var.db
      .from('interventions')
      .select('id')
      .eq('session_id', parameter(c))
      .maybeSingle();
    check(error);
    const { data, error: writeError } = await c.var.db.rpc('change_intervention', {
      p_id: requireRecord(cycle).id,
      p_action: 'select',
      p_item: item_id,
    });
    check(writeError);
    return c.json({ data: { id: data } });
  });
  for (const action of ['start', 'complete', 'notes', 'refresh', 'handoff'] as const) {
    app.post('/interventions/:id/' + action, async (c) => {
      if (action === 'handoff') admin(c);
      else math(c);
      const params: { p_timestamp?: string; p_notes?: string } = {};
      if (action === 'start' || action === 'complete') {
        const { actual_at, notes } = await body(c, interventionTime);
        params.p_timestamp = actual_at;
        params.p_notes = notes ?? undefined;
      } else if (action === 'notes') {
        params.p_notes = (await body(c, interventionNotes)).notes ?? undefined;
      }
      const { data, error } = await c.var.db.rpc('change_intervention', {
        p_id: parameter(c),
        p_action: action,
        ...params,
      });
      check(error);
      return c.json({ data: { id: data } });
    });
  }
  app.get('/students/:id/progress', async (c) => {
    const student = parameter(c);
    const studentRecord = await c.var.db
      .from('student_directory')
      .select('*')
      .eq('id', student)
      .maybeSingle();
    check(studentRecord.error);
    const profile = requireRecord(studentRecord.data);
    const [results, observations, interventions, recommendations, enrollments] = await Promise.all([
      studentHistory(c.var.db, 'result_directory', student, 'assessed_at'),
      studentHistory(c.var.db, 'observation_directory', student, 'observed_at'),
      studentHistory(c.var.db, 'intervention_directory', student, 'created_at'),
      studentHistory(c.var.db, 'recommendation_directory', student, 'created_at'),
      c.var.db
        .from('student_enrollments')
        .select('*, sections(name)')
        .eq('student_id', student)
        .order('started_at', { ascending: false }),
    ]);
    check(enrollments.error);
    return c.json({
      data: {
        student: profile,
        results,
        observations,
        interventions,
        recommendations,
        enrollments: enrollments.data,
      },
    });
  });
  app.get('/reports', (c) => {
    const type =
      c.req.query('type') ??
      (c.var.profile.role === 'subject_teacher' ? 'behavioral-observations' : 'academic-performance');
    if (!Object.hasOwn(reports, type)) throw new ApiError(422, 'invalid_report', 'Choose a report.');
    return evidenceList(c, reportArea(type as Report), type as Report);
  });
  app.get('/audit-logs', (c) => evidenceList(c, 'audit'));
  app.notFound((c) =>
    c.json({ error: { code: 'not_found', message: 'This page is unavailable.' } }, 404),
  );
  app.onError((error, c) => {
    if (error instanceof ApiError) {
      return c.json(
        { error: { code: error.code, message: error.message, fields: error.fields } },
        error.status,
      );
    }
    console.error('Unexpected request error', error.name);
    return c.json(
      { error: { code: 'internal_error', message: 'Something went wrong. Try again.' } },
      500,
    );
  });
  return app;
}

export default createApp();
