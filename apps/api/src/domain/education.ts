export type Scores = { attained: number; maximum: number };

function hundredths(value: number) {
  if (
    !Number.isFinite(value) ||
    value < 0 ||
    value > 999999.99 ||
    !/^\d+(\.\d{1,2})?$/.test(String(value))
  ) {
    throw new RangeError('Enter a nonnegative score with at most two decimal places.');
  }
  return Math.round(value * 100);
}

function valid({ attained, maximum }: Scores) {
  const a = hundredths(attained);
  const m = hundredths(maximum);
  if (m === 0 || a > m)
    throw new RangeError('Maximum must be positive and at least the attained score.');
  return { a, m };
}

export function mastery(scores: Scores, threshold: number) {
  const { a, m } = valid(scores);
  const criterion = hundredths(threshold);
  if (criterion > 10000) throw new RangeError('Mastery criterion must be at most 100%.');
  const gapNumerator = Math.max(0, criterion * m - a * 10000);
  return { cps: (a * 100) / m, mastered: gapNumerator === 0, gap: gapNumerator / (m * 100) };
}

export function decision(valid: boolean, mastered: boolean, hasBehavior: boolean) {
  if (!valid) return 'insufficient_data';
  if (mastered) return hasBehavior ? 'behavioral_monitoring' : 'regular_instruction';
  return hasBehavior ? 'contextual_remediation' : 'competency_remediation';
}

type Activity = {
  id: string;
  active: boolean;
  approved: boolean;
  alignment: number | null;
  difficulty: string;
  behavior: Record<string, { eligible: boolean; score: number } | undefined>;
};

type RankingRule = {
  requireBehaviorMatch: boolean;
  unmatchedBehaviorScore: number;
  difficultyMax: number;
  difficultyTargets: Record<string, number | undefined>;
};

export function rank(activities: Activity[], rule: RankingRule, indicators: string[], gap: number) {
  const signals = [...new Set(indicators)].sort();
  const ranked = activities
    .flatMap((activity) => {
      const target = rule.difficultyTargets[activity.difficulty];
      if (!activity.active || !activity.approved || activity.alignment === null || target === undefined)
        return [];
      const matches = signals.map((signal) => activity.behavior[signal]);
      if (matches.some((match) => (match ? !match.eligible : rule.requireBehaviorMatch))) return [];
      const behavior = signals.length
        ? matches.reduce((sum, match) => sum + (match?.score ?? rule.unmatchedBehaviorScore), 0)
        : null;
      const difficulty = Math.max(
        0,
        rule.difficultyMax - Math.round((rule.difficultyMax * Math.abs(gap - target)) / 100),
      );
      const total = activity.alignment + (behavior ?? 0) + difficulty;
      return [{ id: activity.id, alignment: activity.alignment, behavior, difficulty, total }];
    })
    .sort((a, b) => b.total - a.total || (a.id < b.id ? -1 : Number(a.id !== b.id)));
  return {
    items: ranked.slice(0, 3).map((item, index) => ({ ...item, rank: index + 1 })),
    shortage: Math.max(0, 3 - ranked.length),
  };
}

export function progress(
  pretest: Scores,
  posttest: Scores,
  comparable: boolean,
  allowDifferentMaxima: boolean,
) {
  const pre = valid(pretest);
  const post = valid(posttest);
  if (!comparable || (pre.m !== post.m && !allowDifferentMaxima)) {
    return { comparison: 'incomparable', improvement: null, normalizedGain: null };
  }
  const a = BigInt(pre.a),
    m = BigInt(pre.m),
    b = BigInt(post.a),
    n = BigInt(post.m);
  const difference = Number(b * m - a * n);
  return {
    comparison: pre.m === post.m ? 'raw_points' : 'percentage_points',
    improvement: pre.m === post.m ? (post.a - pre.a) / 100 : (difference / (pre.m * post.m)) * 100,
    normalizedGain: pre.a === pre.m ? null : difference / (post.m * (pre.m - pre.a)),
  };
}

export function timeliness(identifiedAt: string, startedAt: string | null) {
  if (startedAt === null) return null;
  const interval = Date.parse(startedAt) - Date.parse(identifiedAt);
  if (!Number.isFinite(interval) || interval < 0)
    throw new RangeError('Actual start must follow gap identification.');
  return interval / 3_600_000;
}
