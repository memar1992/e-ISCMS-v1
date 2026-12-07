import { randomUUID } from 'node:crypto';
import postgres from 'postgres';

process.loadEnvFile?.();

const project = new URL(process.env.SUPABASE_URL ?? 'http://127.0.0.1:56321');
if (project.port !== '56321' || !['localhost', '127.0.0.1'].includes(project.hostname)) {
  throw new Error('Run school verification against the isolated demo Supabase instance on port 56321.');
}
const db = postgres('postgresql://postgres:postgres@127.0.0.1:56322/postgres', {
  max: 2,
  onnotice: () => undefined,
});
const headers = {
  apikey: process.env.SUPABASE_PUBLISHABLE_KEY ?? '',
  'Content-Type': 'application/json',
};
export const demoPassword = 'Demo-only-ISCMS-2026!';

export async function token(email: string, password = demoPassword): Promise<string> {
  const response = await fetch(new URL('/auth/v1/token?grant_type=password', project), {
    method: 'POST',
    headers,
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) throw new Error('Local Supabase sign-in failed: ' + response.status);
  return (await response.json()).access_token as string;
}

export function direct(path: string, bearer: string, options: RequestInit = {}) {
  return fetch(new URL('/rest/v1/' + path, project), {
    ...options,
    headers: { ...headers, Authorization: 'Bearer ' + bearer },
  });
}

export async function fixture(label: string) {
  return db.begin(async (tx) => {
    if (!(await tx`select demo from public.system_settings`)[0]?.demo)
      throw new Error('Seed the fictional workspace with pnpm demo first.');
    const suffix = randomUUID().slice(0, 8);
    const [{ id: section }] = await tx`select id from public.sections where name = 'Acacia'`;
    const [{ id: other }] = await tx`select id from public.sections where name = 'Narra'`;
    const [{ id: subject }] = await tx`select id from public.subjects where general_mathematics`;
    const [{ id: competency }] = await tx`select id from public.competencies where code = 'DEMO-GM1'`;
    const [{ id: indicator }] =
      await tx`select id from public.behavioral_indicators where code = 'DEMO-B1'`;
    const [{ id: english }] = await tx`select id from public.subjects where code = 'SUB-3'`;
    const studentName = label + ' ' + suffix;
    const [{ id: student }] =
      await tx`insert into public.students (name,identifier) values (${studentName}, ${'TEST-' + suffix}) returning id`;
    const [{ id: second }] =
      await tx`insert into public.students (name,identifier) values (${studentName + ' Second'}, ${'TEST-B-' + suffix}) returning id`;
    for (const id of [student, second]) {
      await tx`insert into public.student_enrollments (student_id,section_id,started_at) values (${id},${section}, now()-interval '8 days')`;
    }
    const assignment = (kind: 'initial' | 'reassessment', index: number) =>
      tx`insert into public.assessments (competency_id,code,title,kind,comparability_group,validation)
        values (${competency}, ${'TEST-' + suffix + '-' + index}, ${label + ' ' + index}, ${kind}, 'DEMO-GM1','demonstration') returning id,code`;
    const [initial] = await assignment('initial', 1);
    const [followup] = await assignment('reassessment', 2);
    return {
      student: String(student),
      second: String(second),
      studentName,
      section: String(section),
      other: String(other),
      competency: String(competency),
      subject: String(subject),
      indicator: String(indicator),
      english: String(english),
      initial: String(initial.id),
      initialCode: String(initial.code),
      followup: String(followup.id),
      followupCode: String(followup.code),
    };
  });
}

export async function removeFixture(data: Awaited<ReturnType<typeof fixture>>) {
  await db.begin(async (tx) => {
    const students = [data.student, data.second];
    const ids = (
      await tx`select id from public.assessment_results where student_id in ${tx(students)}`
    ).map((r) => String(r.id));
    const gaps = ids.length
      ? (await tx`select id from public.learning_gap_records where result_id in ${tx(ids)}`).map((r) =>
          String(r.id),
        )
      : [];
    const sessions = gaps.length
      ? (await tx`select id from public.recommendation_sessions where gap_id in ${tx(gaps)}`).map((r) =>
          String(r.id),
        )
      : [];
    const cycles = gaps.length
      ? (await tx`select id from public.interventions where gap_id in ${tx(gaps)}`).map((r) =>
          String(r.id),
        )
      : [];
    const observations = (
      await tx`delete from public.behavioral_observations where student_id in ${tx(students)} returning id`
    ).map((r) => String(r.id));
    const targets = [...ids, ...sessions, ...cycles, ...observations];
    if (targets.length) await tx`delete from public.audit_logs where target_id in ${tx(targets)}`;
    if (ids.length) await tx`delete from public.reassessment_links where result_id in ${tx(ids)}`;
    if (cycles.length) await tx`delete from public.interventions where id in ${tx(cycles)}`;
    if (sessions.length) {
      await tx`delete from public.recommendation_items where session_id in ${tx(sessions)}`;
      await tx`delete from public.recommendation_sessions where id in ${tx(sessions)}`;
    }
    if (gaps.length) await tx`delete from public.learning_gap_records where id in ${tx(gaps)}`;
    if (ids.length) await tx`delete from public.assessment_results where id in ${tx(ids)}`;
    await tx`delete from public.student_enrollments where student_id in ${tx(students)}`;
    await tx`delete from public.students where id in ${tx(students)}`;
    await tx`delete from public.assessments where id in ${tx([data.initial, data.followup])}`;
  });
}

export { db };
