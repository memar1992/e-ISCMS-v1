import { describe, expect, it } from 'vitest';
import { assessmentInput, schoolInstant } from '@eiscms/shared';
import { decision, mastery, progress, rank, timeliness } from './education';

describe('Mastery and instructional decisions', () => {
  it.each([
    [16, true, 0],
    [15, true, 0],
    [14, false, 5],
  ])('evaluates %s of 20 against 75%%', (attained, mastered, gap) => {
    expect(mastery({ attained, maximum: 20 }, 75)).toEqual({ cps: attained * 5, mastered, gap });
  });

  it('compares unrounded scores', () => {
    const result = mastery({ attained: 749999.98, maximum: 999999.98 }, 75);
    expect(result.mastered).toBe(false);
    expect(result.gap).toBeGreaterThan(0);
  });

  it.each([
    [0, 0],
    [-1, 20],
    [21, 20],
    [10.001, 20],
    [Infinity, 20],
  ])('rejects invalid score %s / %s', (attained, maximum) => {
    expect(() => mastery({ attained, maximum }, 75)).toThrow(RangeError);
  });

  it.each([
    [true, true, false, 'regular_instruction'],
    [true, true, true, 'behavioral_monitoring'],
    [true, false, false, 'competency_remediation'],
    [true, false, true, 'contextual_remediation'],
    [false, false, false, 'insufficient_data'],
    [false, true, true, 'insufficient_data'],
  ] as const)('classifies %s, %s, %s', (valid, mastered, context, expected) => {
    expect(decision(valid, mastered, context)).toBe(expected);
  });

  it('validates decimal scores at the shared boundary', () => {
    const student_id = '11bd3b5d-f826-4cd8-8c50-730c0e96d18d';
    const input = {
      student_id,
      assessment_id: student_id,
      assessed_at: '2026-12-05T00:00:00Z',
      attained: 13.15,
      maximum: 20,
    };
    expect(assessmentInput.safeParse(input).success).toBe(true);
    expect(assessmentInput.safeParse({ ...input, maximum: 0 }).success).toBe(false);
  });
});

describe('Deterministic recommendations', () => {
  const activity = (id: string) => ({
    id,
    active: true,
    approved: true,
    alignment: 20,
    difficulty: 'guided',
    behavior: { indicator: { eligible: true, score: 7 } },
  });
  const rule = {
    requireBehaviorMatch: true,
    unmatchedBehaviorScore: 3,
    difficultyMax: 20,
    difficultyTargets: { guided: 20 },
  };
  it('returns the first three by total then ID, regardless of input order', () => {
    const items = ['d', 'c', 'b', 'a'].map(activity);
    const expected = rank(items, rule, [], 20);
    expect(expected.items.map(({ id }) => id)).toEqual(['a', 'b', 'c']);
    expect(expected.items[0]).toMatchObject({ behavior: null, total: 40, difficulty: 20, rank: 1 });
    expect(rank(items.reverse(), rule, [], 20)).toEqual(expected);
  });
  it('excludes unapproved, inactive, unaligned and unconfigured activities', () => {
    expect(
      rank(
        [
          { ...activity('a'), approved: false },
          { ...activity('b'), active: false },
          { ...activity('c'), alignment: null },
          { ...activity('d'), difficulty: 'other' },
          activity('e'),
        ],
        rule,
        [],
        20,
      ),
    ).toMatchObject({ items: [{ id: 'e' }], shortage: 2 });
  });
  it('filters exclusions and required matches and scores each indicator once', () => {
    const missing = { ...activity('c'), behavior: {} };
    const denied = { ...activity('b'), behavior: { indicator: { eligible: false, score: 2 } } };
    const responsive = rank([denied, missing, activity('a')], rule, ['indicator', 'indicator'], 20);
    expect(responsive).toMatchObject({ items: [{ id: 'a', behavior: 7, total: 47 }], shortage: 2 });
    expect(
      rank([missing], { ...rule, requireBehaviorMatch: false }, ['indicator'], 20).items[0].behavior,
    ).toBe(3);
  });
});

describe('Follow-up and timeliness', () => {
  const pre = { attained: 12, maximum: 20 };
  it('preserves negative, zero and positive improvements', () => {
    expect(progress(pre, { attained: 10, maximum: 20 }, true, false)).toMatchObject({
      improvement: -2,
      normalizedGain: -0.25,
    });
    expect(progress(pre, pre, true, false)).toMatchObject({ improvement: 0, normalizedGain: 0 });
    expect(progress(pre, { attained: 16, maximum: 20 }, true, false)).toMatchObject({
      improvement: 4,
      normalizedGain: 0.5,
    });
  });
  it('explains undefined or incomparable gains', () => {
    expect(progress({ attained: 20, maximum: 20 }, pre, true, false).normalizedGain).toBeNull();
    expect(progress(pre, { attained: 15, maximum: 30 }, true, false)).toEqual({
      comparison: 'incomparable',
      improvement: null,
      normalizedGain: null,
    });
    expect(progress(pre, { attained: 24, maximum: 30 }, true, true)).toMatchObject({
      comparison: 'percentage_points',
      improvement: 20,
      normalizedGain: 0.5,
    });
  });
  it('measures the interval from gap identification to actual start', () => {
    const gap = '2026-12-05T08:00:00Z';
    expect(timeliness(gap, null)).toBeNull();
    expect(timeliness(gap, '2026-12-05T09:30:00Z')).toBe(1.5);
    expect(() => timeliness(gap, '2026-12-05T07:00:00Z')).toThrow(RangeError);
  });
  it('uses school time and rejects a time skipped by daylight saving', () => {
    expect(schoolInstant('2026-12-05T08:00', 'Asia/Manila')).toBe('2026-12-05T00:00:00.000Z');
    expect(() => schoolInstant('2026-03-08T02:15', 'America/New_York')).toThrow(RangeError);
  });
});
