import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../apps/api/src/app';
import { mastery, progress, rank } from '../../apps/api/src/domain/education';
import { db, direct, fixture, removeFixture, token } from '../local';

let admin: string;
let math: string;
let subject: string;
let record: Awaited<ReturnType<typeof fixture>>;
let rejected: Awaited<ReturnType<typeof fixture>>;
let app: ReturnType<typeof createApp>;
const past = (seconds: number) => new Date(Date.now() - seconds * 1000).toISOString();

beforeAll(async () => {
  [admin, math, subject] = await Promise.all([
    token('admin@eiscms.test'),
    token('math@eiscms.test'),
    token('teacher2@eiscms.test'),
  ]);
  [record, rejected] = await Promise.all([fixture('Workflow check'), fixture('Rollback check')]);
  app = createApp();
}, 20_000);
afterAll(async () => {
  try {
    if (record) await removeFixture(record);
    if (rejected) await removeFixture(rejected);
  } finally {
    await db.end();
  }
});

async function request(
  path: string,
  credential: string,
  expected: number,
  body?: unknown,
  method = body === undefined ? 'GET' : 'POST',
) {
  const response = await app.request('http://127.0.0.1/api/v1' + path, {
    method,
    headers: {
      ...(credential ? { Authorization: 'Bearer ' + credential } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const value = await response.json();
  expect(response.status, JSON.stringify(value)).toBe(expected);
  return value.data;
}

describe.sequential('Supabase-backed API, RLS and transactions', () => {
  it('restricts logo writes and rejects mislabeled images', async () => {
    const logo = 'data:image/png;base64,dGV4dA==';
    await request('/school-logo', '', 401);
    await request('/school-logo', math, 200);
    await request('/school-logo', math, 403, { logo }, 'PATCH');
    await request('/school-logo', admin, 422, { logo }, 'PATCH');
    const rpc = await direct('rpc/set_school_logo', math, {
      method: 'POST',
      body: JSON.stringify({ p_logo: logo }),
    });
    expect(rpc.status).toBe(403);
    const table = await direct('school_logo', admin, {
      method: 'POST',
      body: JSON.stringify({ data_url: logo }),
    });
    expect(table.status).toBe(403);
  });

  it('lists the three DepEd draft catalogs and blocks their use as classroom evidence', async () => {
    const [rules, instruments, indicators] = await Promise.all([
      request('/educational-rules?limit=100', admin, 200),
      request('/assessment-instruments?limit=100', admin, 200),
      request('/behavioral-indicators?limit=100', admin, 200),
    ]);
    const drafts = [
      { rows: rules, count: 47 },
      { rows: instruments, count: 38 },
      { rows: indicators, count: 45 },
    ];
    for (const { rows, count } of drafts) {
      const sourced = rows.filter((row: { source: unknown }) => row.source);
      expect(sourced).toHaveLength(count);
      expect(
        rows.filter(
          (row: { source: unknown; validation: string; code?: string }) =>
            row.source ||
            (row.validation === 'demonstration' && (!row.code || row.code.startsWith('DEMO-'))),
        ).length,
      ).toBe(50);
      expect(
        sourced.every(
          (row: { validation: string; source: { url: string } }) =>
            row.validation === 'draft' && row.source.url.startsWith('https://www.deped.gov.ph/'),
        ),
      ).toBe(true);
    }
    const draftRule = rules.find((row: { source: unknown }) => row.source);
    expect(draftRule).toMatchObject({ threshold: null, lookback_days: null, difficulty_targets: null });
    await expect(
      db`update public.rule_versions set validation='demonstration' where id=${draftRule.id}`,
    ).rejects.toMatchObject({ code: '23514' });
    const draftInstrument = instruments.find((row: { code: string }) => row.code === 'SSHS-GM-Q1-01-F');
    const draftIndicator = indicators.find((row: { code: string }) => row.code === 'OBS-DRAFT-01');
    await request('/assessment-results', math, 422, {
      student_id: record.student,
      assessment_id: draftInstrument.id,
      attained: 12,
      maximum: 20,
      assessed_at: past(30),
    });
    await request('/behavioral-observations', math, 422, {
      student_id: record.student,
      subject_id: record.subject,
      indicator_id: draftIndicator.id,
      observed_at: past(60),
    });
  });

  it('authenticates the token and applies assignments and role restrictions', async () => {
    await request('/students', '', 401);
    await request('/me', 'invalid', 401);
    expect(await request('/me', math, 200)).toMatchObject({
      role: 'math_teacher',
      settings: { demo: true },
    });
    expect(await request('/students?search=Rollback', math, 200)).toHaveLength(2);
    expect(await request('/students?search=Rollback', subject, 200)).toHaveLength(0);
    await request('/students/' + record.student, subject, 404);
    await request('/assessment-results', subject, 403);
    await request('/audit-logs', math, 403);
    await request('/users', math, 403);
  });

  it('blocks direct evidence and permissions writes and secures database functions', async () => {
    expect((await direct('assessment_results', math, { method: 'POST', body: '{}' })).status).toBe(403);
    const profile = await request('/me', math, 200);
    expect(
      (
        await direct('profiles?id=eq.' + profile.id, math, {
          method: 'PATCH',
          body: '{"role":"administrator"}',
        })
      ).status,
    ).toBe(403);
    expect((await direct('recommendation_items', math, { method: 'POST', body: '{}' })).status).toBe(
      403,
    );
    const forbidden = await direct('rpc/configure_school', math, {
      method: 'POST',
      body: JSON.stringify({
        p_resource: 'system-settings',
        p_data: { school_name: 'Forbidden', timezone: 'UTC' },
      }),
    });
    expect(forbidden.status).toBe(403);
    const outOfScope = await direct('student_directory?id=eq.' + record.student, subject);
    expect(await outOfScope.json()).toEqual([]);
  });

  it('rolls back a partially processed class sheet and disallows invalid or spoofed input', async () => {
    const d = {
      student_id: rejected.student,
      assessment_id: rejected.initial,
      attained: 10,
      maximum: 20,
      assessed_at: past(60),
    };
    await request('/assessment-results', math, 422, { ...d, maximum: 0 });
    await request('/assessment-results', math, 422, { ...d, attained: -1 });
    await request('/assessment-results', math, 422, { ...d, attained: 21 });
    await request('/assessment-results', math, 422, { ...d, mastered: true });
    const ordered = [rejected.student, rejected.second].sort();
    await db`update public.student_enrollments set section_id = ${rejected.other} where student_id = ${ordered[1]}`;
    await request('/assessment-results/class', math, 422, {
      section_id: rejected.section,
      assessment_id: rejected.initial,
      maximum: 20,
      assessed_at: past(60),
      scores: { [ordered[0]]: 11, [ordered[1]]: 12 },
    });
    const result = await db`select id from public.assessment_results where student_id in ${db(ordered)}`;
    expect(result).toEqual([]);
  });

  it('processes classroom context and deterministic top three, then rejects a concurrent duplicate', async () => {
    await request('/behavioral-observations', subject, 403, {
      student_id: record.student,
      subject_id: record.english,
      indicator_id: record.indicator,
      observed_at: past(180),
    });
    const timestamp = past(120);
    const observation = await request('/behavioral-observations', math, 201, {
      student_id: record.student,
      subject_id: record.subject,
      indicator_id: record.indicator,
      observed_at: timestamp,
      remarks: 'Fictional observed behavior',
    });
    expect(observation.id).toBeTruthy();
    const values = {
      student_id: record.student,
      assessment_id: record.initial,
      attained: 12,
      maximum: 20,
      assessed_at: past(60),
    };
    const response = await Promise.all(
      [1, 2].map(() =>
        app.request('http://127.0.0.1/api/v1/assessment-results', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + math, 'Content-Type': 'application/json' },
          body: JSON.stringify(values),
        }),
      ),
    );
    expect(response.map((r) => r.status).sort()).toEqual([201, 409]);
    const inserted = (await response.find((r) => r.status === 201)!.json()).data;
    const detail = await request('/assessment-results/' + inserted.id, math, 200);
    expect(detail).toMatchObject({
      decision: 'contextual_remediation',
      threshold: 75,
      ...mastery(values, 75),
    });
    const recommendation = await request('/recommendations/' + detail.session_id, math, 200);
    const observed = recommendation.observations[0];
    expect(observed.observation_id).toBe(observation.id);
    expect(recommendation.shortage).toBe(0);
    expect(recommendation.items).toHaveLength(3);
    const candidateRows =
      await db`select a.id,a.active,a.validation,a.difficulty,ac.alignment,br.eligible,br.suitability
      from public.remedial_activities a join public.remedial_activity_competencies ac on ac.activity_id=a.id
      left join public.remedial_activity_behavioral_rules br on br.activity_id=a.id and br.indicator_id=${record.indicator}
      where ac.competency_id=${record.competency}`;
    const expected = rank(
      candidateRows.map((a) => ({
        id: a.id,
        active: a.active,
        approved: a.validation === 'demonstration',
        alignment: a.alignment,
        difficulty: a.difficulty,
        behavior: { [record.indicator]: { eligible: a.eligible, score: a.suitability } },
      })),
      {
        requireBehaviorMatch: true,
        unmatchedBehaviorScore: 0,
        difficultyMax: 20,
        difficultyTargets: { foundation: 40, guided: 20, independent: 5 },
      },
      [record.indicator],
      detail.gap,
    );
    expect(
      recommendation.items.map((r: { activity_id: string; total: number }) => [r.activity_id, r.total]),
    ).toEqual(expected.items.map((r) => [r.id, r.total]));
  });

  it('requires teacher selection and actual intervention timestamps, then closes a mastered reassessment', async () => {
    const [first] = await request('/assessment-results?student=' + record.student, math, 200);
    const recommendation = await request('/recommendations/' + first.session_id, math, 200);
    const intervention = await request('/interventions/' + first.intervention_id, math, 200);
    expect(intervention).toMatchObject({
      item_id: null,
      timeliness_hours: null,
      status: 'pending_selection',
    });
    await request('/interventions/' + first.intervention_id + '/start', math, 422, {
      actual_at: past(3600),
    });
    await request('/recommendations/' + first.session_id + '/select', math, 200, {
      item_id: recommendation.items[0].id,
    });
    await request('/interventions/' + first.intervention_id + '/start', math, 422, {
      actual_at: past(3600),
    });
    await request('/interventions/' + first.intervention_id + '/start', math, 200, {
      actual_at: past(0),
    });
    await request('/interventions/' + first.intervention_id + '/complete', math, 422, {
      actual_at: past(3600),
    });
    await request('/interventions/' + first.intervention_id + '/complete', math, 200, {
      actual_at: past(0),
      notes: 'Demonstration',
    });
    const result = await request('/interventions/' + first.intervention_id + '/reassess', math, 201, {
      student_id: record.student,
      assessment_id: record.followup,
      attained: 16,
      maximum: 20,
      assessed_at: past(0),
    });
    const detail = await request('/assessment-results/' + result.id, math, 200);
    const expected = progress(first, detail, true, false);
    expect(detail).toMatchObject({
      mastered: true,
      gap: 0,
      gap_reduction: 15,
      session_id: null,
      improvement: expected.improvement,
      normalized_gain: expected.normalizedGain,
      comparison_current: true,
    });
    expect(await request('/interventions/' + first.intervention_id, math, 200)).toMatchObject({
      status: 'closed',
      reassessment_id: result.id,
    });
    expect(
      await request('/reports?type=academic-progress&student=' + record.student, math, 200),
    ).toHaveLength(1);
    expect(await request('/dashboard', admin, 200)).toMatchObject({ teachers: 8 });
  });

  it('retains recommendations and completed interventions after administrator corrections', async () => {
    const [baseline] =
      await db`select id from public.assessment_results where student_id=${record.student} and assessment_id=${record.initial}`;
    const first = await request('/assessment-results/' + baseline.id, math, 200);
    const original = await request('/recommendations/' + first.session_id, math, 200);
    await request('/assessment-results/' + baseline.id + '/correct', math, 403, {
      attained: 13,
      maximum: 20,
      reason: 'Test',
    });
    const revision = await request('/assessment-results/' + baseline.id + '/correct', admin, 201, {
      attained: 13,
      maximum: 20,
      reason: 'Fictional correction',
    });
    expect(await request('/assessment-results/' + revision.id, admin, 200)).toMatchObject({
      attained: 13,
      corrects_id: baseline.id,
      intervention_id: null,
    });
    expect(await request('/recommendations/' + first.session_id, math, 200)).toEqual(original);
    expect(await request('/interventions/' + first.intervention_id, math, 200)).toMatchObject({
      status: 'closed',
    });
  });

  it('finds a seeded below-mastery follow-up with an open next cycle and omits behavior when absent', async () => {
    const seeded = await request('/reassessments?limit=100', math, 200);
    const next = seeded.find(
      (row: { mastered: boolean; intervention_id: string }) => !row.mastered && row.intervention_id,
    );
    expect(next).toBeTruthy();
    const allItems = await request('/recommendations?limit=100', math, 200);
    expect(allItems.some((row: { behavior: number | null }) => row.behavior === null)).toBe(true);
  });
  it('creates and deactivates accounts through the administrator API', async () => {
    const email = 'account-' + randomUUID().slice(0, 8) + '@example.com';
    const created = await request('/users', admin, 201, {
      name: 'Fictional verification teacher',
      email,
      password: 'Local-Verification-2026!',
      role: 'subject_teacher',
    });
    try {
      const bearer = await token(email, 'Local-Verification-2026!');
      expect(await request('/me', bearer, 200)).toMatchObject({
        id: created.id,
        active: true,
        role: 'subject_teacher',
      });
      await request('/users/' + created.id, admin, 200, { active: false }, 'PATCH');
      await request('/me', bearer, 403);
      expect(await request('/users/' + created.id, admin, 200)).toMatchObject({
        id: created.id,
        active: false,
      });
      expect((await direct('students?select=id', bearer)).status).toBe(200);
      expect(await (await direct('students?select=id', bearer)).json()).toEqual([]);
    } finally {
      await db.begin(async (tx) => {
        await tx`delete from public.audit_logs where target_id=${created.id}`;
        await tx`delete from public.profiles where id=${created.id}`;
        await tx`delete from auth.users where id=${created.id}`;
      });
    }
  });

  it('enforces expert approval at the official database boundary', async () => {
    const rollback = new Error('Roll back the isolated official-mode fixture.');
    await expect(
      db.begin(async (tx) => {
        const [actor] = await tx`select id from public.profiles where role='math_teacher'`;
        const [approver] = await tx`select id from public.profiles where role='administrator'`;
        const tuple = [rejected.student, rejected.initial];
        await tx`update public.system_settings set demo=false`;
        await tx`select set_config('request.jwt.claim.sub',${String(actor.id)},true)`;
        await expect(
          tx.savepoint((s) => s`select public.record_assessment(${tuple[0]},${tuple[1]},12,20,now())`),
        ).rejects.toThrow('reviewed General Mathematics assessment');
        await tx`update public.assessments set validation='approved', validation_reference='Fictional test review' where id=${rejected.initial}`;
        await expect(
          tx.savepoint((s) => s`select public.record_assessment(${tuple[0]},${tuple[1]},12,20,now())`),
        ).rejects.toThrow('publish an approved mastery rule');
        await tx`insert into public.rule_versions (competency_id,version,label,threshold,lookback_days,require_behavior_match,
        unmatched_behavior_score,difficulty_max,difficulty_targets,alignment_rubric,behavior_rubric,normalize_different_maxima,
        validation,validation_reference,published_by) values (${rejected.competency},99,'Test-only approval',75,30,true,0,20,
        '{"foundation":40,"guided":20,"independent":5}', 'Test rule', 'Test rule', false,'approved','Test-only reference',${approver.id})`;
        const [approved] =
          await tx`update public.remedial_activities set validation='approved',validation_reference='Test-only reference'
        where id=(select activity_id from public.remedial_activity_competencies where competency_id=${rejected.competency} order by activity_id limit 1) returning id`;
        const [created] =
          await tx`select public.record_assessment(${tuple[0]},${tuple[1]},12,20,now()) as id`;
        const recommendation = await tx`select s.shortage,i.activity_id,i.behavior
        from public.learning_gap_records g join public.recommendation_sessions s on s.gap_id=g.id
        join public.recommendation_items i on i.session_id=s.id where g.result_id=${created.id}`;
        expect(recommendation).toEqual([{ shortage: 2, activity_id: approved.id, behavior: null }]);
        throw rollback;
      }),
    ).rejects.toThrow(rollback.message);
  });
});
