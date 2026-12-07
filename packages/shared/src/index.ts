import { z } from 'zod';

export const roles = ['administrator', 'subject_teacher', 'math_teacher'] as const;
export const roleLabels = {
  administrator: 'Administrator',
  subject_teacher: 'Subject teacher',
  math_teacher: 'General Mathematics teacher',
};
export const interventionStatuses = [
  'pending_selection',
  'selected',
  'in_progress',
  'awaiting_reassessment',
  'closed',
  'archived',
] as const;
export const statusLabels = {
  pending_selection: 'Choose an activity',
  selected: 'Ready to start',
  in_progress: 'In progress',
  awaiting_reassessment: 'Awaiting reassessment',
  closed: 'Closed',
  archived: 'Archived',
};
export const decisionLabels = {
  regular_instruction: 'Regular instruction',
  behavioral_monitoring: 'Regular instruction and behavior monitoring',
  competency_remediation: 'Competency-aligned remediation',
  contextual_remediation: 'Remediation with classroom context',
  insufficient_data: 'Insufficient data. Check the assessment.',
};
export const reports = {
  'academic-performance': 'Academic performance',
  'competency-mastery': 'Competency mastery',
  'learning-gaps': 'Learning gaps',
  'behavioral-observations': 'Behavioral observations',
  'remedial-recommendations': 'Remedial recommendations',
  'intervention-implementation': 'Intervention implementation',
  'intervention-timeliness': 'Intervention timeliness',
  'academic-progress': 'Academic progress',
  'normalized-learning-gain': 'Normalized learning gain',
} as const;
export type Report = keyof typeof reports;

export const schoolLogoTypes = ['image/png', 'image/jpeg', 'image/webp'];
export const schoolLogoMaxBytes = 1024 * 1024;
export const schoolLogoInput = z.strictObject({
  logo: z
    .string()
    .max(4 * Math.ceil(schoolLogoMaxBytes / 3) + 'data:image/jpeg;base64,'.length)
    .regex(/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/)
    .nullable(),
});

export const id = z.uuid();
const stamp = z.iso.datetime({ offset: true });
const text = (max = 120) => z.string().trim().min(1, 'Enter a value.').max(max);
const note = (max: number) => z.string().trim().max(max).nullable().optional();
const whole = (min: number, max: number) => z.number().int().min(min).max(max);
const percent = z.number().min(0).max(100).multipleOf(0.01);
const score = z.number().min(0).max(999999.99).multipleOf(0.01);
const positiveScore = score.refine((n) => n > 0, 'Enter a maximum score greater than zero.');
const points = whole(0, 10000);
const compareScores = (data: { attained: number; maximum: number }, ctx: z.RefinementCtx) => {
  if (data.attained > data.maximum) {
    ctx.addIssue({
      code: 'custom',
      path: ['attained'],
      message: 'The attained score cannot exceed the maximum.',
    });
  }
};
const scores = { attained: score, maximum: positiveScore };
export const assessmentInput = z
  .strictObject({
    student_id: id,
    assessment_id: id,
    ...scores,
    assessed_at: stamp,
    remarks: note(2000),
  })
  .superRefine(compareScores);
export const correctionInput = z
  .strictObject({ ...scores, reason: text(2000) })
  .superRefine(compareScores);
export const classInput = z
  .strictObject({
    section_id: id,
    assessment_id: id,
    maximum: positiveScore,
    assessed_at: stamp,
    scores: z.record(id, score),
  })
  .superRefine((data, ctx) => {
    const entries = Object.entries(data.scores);
    if (entries.length < 1 || entries.length > 200 || entries.some(([, n]) => n > data.maximum)) {
      ctx.addIssue({
        code: 'custom',
        path: ['scores'],
        message: 'Enter 1 to 200 scores within the maximum.',
      });
    }
  });
export const observationInput = z.strictObject({
  student_id: id,
  subject_id: id,
  indicator_id: id,
  observed_at: stamp,
  remarks: note(2000),
});
export const interventionTime = z.strictObject({ actual_at: stamp, notes: note(4000) });
export const selectActivity = z.strictObject({ item_id: id });
export const interventionNotes = z.strictObject({ notes: z.string().trim().max(4000).nullable() });

const identity = { name: text(), active: z.boolean() };
const validation = {
  validation: z.enum(['draft', 'approved', 'demonstration']),
  validation_reference: note(500),
};
const code = text(50);
const difficulty = z
  .string()
  .regex(/^[a-z][a-z0-9_-]{0,39}$/, 'Use a short name such as guided-practice.');
export const catalogs = {
  students: z.strictObject({
    ...identity,
    identifier: code,
    section_id: id,
    enrolled_at: stamp.optional(),
  }),
  sections: z.strictObject({ ...identity, grade_level: whole(1, 12), academic_year: text(30) }),
  subjects: z.strictObject({ ...identity, code, general_mathematics: z.boolean() }),
  competencies: z.strictObject({
    ...identity,
    subject_id: id,
    code,
    description: z.string().trim().max(2000),
  }),
  'teacher-assignments': z.strictObject({
    teacher_id: id,
    section_id: id,
    subject_id: id,
    active: z.boolean(),
  }),
  'assessment-instruments': z.strictObject({
    competency_id: id,
    code,
    title: text(),
    kind: z.enum(['initial', 'reassessment']),
    comparability_group: note(80),
    active: z.boolean(),
    ...validation,
  }),
  'behavioral-indicators': z.strictObject({ ...identity, code, definition: text(2000), ...validation }),
  'remedial-activities': z.strictObject({
    title: text(),
    description: text(2000),
    objectives: text(2000),
    instructions: text(8000),
    materials: text(2000),
    difficulty,
    duration_minutes: whole(1, 1440),
    active: z.boolean(),
    ...validation,
    alignments: z
      .array(z.strictObject({ competency_id: id, alignment: points }))
      .min(1)
      .max(100),
    behavior_rules: z
      .array(z.strictObject({ indicator_id: id, eligible: z.boolean(), suitability: points }))
      .max(200),
  }),
  'educational-rules': z.strictObject({
    competency_id: id,
    label: text(),
    threshold: percent,
    lookback_days: whole(0, 3650),
    require_behavior_match: z.boolean(),
    unmatched_behavior_score: points,
    difficulty_max: points,
    difficulty_targets: z.record(difficulty, percent),
    alignment_rubric: text(4000),
    behavior_rubric: text(4000),
    normalize_different_maxima: z.boolean(),
    ...validation,
  }),
  users: z.strictObject({ ...identity, role: z.enum(roles) }),
  'system-settings': z.strictObject({ school_name: text(), timezone: text(80) }),
};
export type Catalog = keyof typeof catalogs;
export const createUser = z.strictObject({
  name: text(),
  role: z.enum(roles),
  email: z.email().max(254),
  password: z.string().min(12).max(72),
});
export const credentials = z.object({
  email: z.email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});
export const resetPassword = z.object({
  password: z.string().min(12, 'Use at least 12 characters.').max(72),
});
export const filters = z
  .object({
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().trim().max(100).optional(),
    student: id.optional(),
    section: id.optional(),
    competency: id.optional(),
    teacher: id.optional(),
    kind: z.enum(['initial', 'reassessment']).optional(),
    mastery: z.enum(['mastered', 'gap']).optional(),
    status: z.enum(interventionStatuses).optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    path: ['to'],
    message: 'The end date must be on or after the start date.',
  });

export type Page<T> = { data: T[]; page: number; limit: number; total: number };
export type Trend = { day: string; score: number };
export type Dashboard = {
  students: number;
  teachers: number;
  assessments: number;
  observations: number;
  mastery_rate: number | null;
  learning_gaps: number;
  students_requiring_intervention: number;
  pending: number;
  active: number;
  awaiting: number;
  completed: number;
  average_hours: number | null;
  trend: Trend[];
  recent_gaps: {
    id: string;
    student_name: string;
    competency_name: string;
    gap: number;
    identified_at: string;
    intervention_id: string;
  }[];
  recent_improvements: {
    id: string;
    student_name: string;
    competency_name: string;
    improvement: number;
    comparison: string;
    assessed_at: string;
  }[];
  recent_observations: {
    id: string;
    student_name: string | null;
    indicator_name: string;
    observed_at: string;
  }[];
};

export function schoolDateTime(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const p = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`;
}

export function schoolInstant(local: string, timezone: string) {
  const withSeconds = local.length === 16 ? local + ':00' : local;
  const desired = Date.parse(withSeconds + 'Z');
  let result = desired;
  for (let attempt = 0; attempt < 3 && Number.isFinite(result); attempt++) {
    const display = schoolDateTime(new Date(result), timezone);
    if (display === withSeconds) return new Date(result).toISOString();
    result += desired - Date.parse(display + 'Z');
  }
  throw new RangeError('Enter a valid date and time in the school time zone.');
}
