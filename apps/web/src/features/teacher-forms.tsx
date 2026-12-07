import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { assessmentInput, classInput, correctionInput, observationInput } from '@eiscms/shared';
import type { Tables } from '@eiscms/shared/database';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { DateTimePicker } from '../components/date-time-picker';
import { SearchableSelect } from '../components/searchable-select';
import {
  Button,
  DataTable,
  Field,
  FormActions,
  Loading,
  Modal,
  PageHeader,
  Panel,
  PanelTitle,
  Problem,
  Submit,
} from '../components/ui';
import { RequestError, save, useOptions, type Profile } from '../lib/api';
import type { Intervention, Observation, Result, Student } from './evidence';

function useSaved(label: string) {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries();
    toast.success(label);
  };
}
function usable(review: string, demo: boolean) {
  return review === (demo ? 'demonstration' : 'approved');
}
function studentOptions(students: Student[] = []) {
  return students.flatMap(({ id, active, name, identifier }) =>
    id && active ? [{ id, label: name ?? 'Student record', detail: identifier }] : [],
  );
}
function assessmentOptions(instruments: Tables<'assessments'>[] = [], demo: boolean) {
  return instruments
    .filter((instrument) => instrument.active && usable(instrument.validation, demo))
    .map(({ id, code, title }) => ({ id, label: code, detail: title }));
}
export function AssessmentForm({
  profile,
  student,
  intervention,
  onClose,
}: {
  profile: Profile;
  student?: string;
  intervention?: Intervention;
  onClose: () => void;
}) {
  const tz = profile.settings.timezone;
  const students = useOptions<Student>('/students', {}, !intervention);
  const instruments = useOptions<Tables<'assessments'>>('/assessments', {
    kind: intervention ? 'reassessment' : 'initial',
    competency: intervention?.competency_id ?? undefined,
  });
  const navigate = useNavigate();
  const complete = useSaved(intervention ? 'Reassessment saved.' : 'Assessment saved.');
  const [assessedAt] = useState(() => new Date().toISOString());
  const { register, control, handleSubmit, setError, formState } = useForm<
    z.infer<typeof assessmentInput>
  >({
    resolver: zodResolver(assessmentInput),
    mode: 'onBlur',
    defaultValues: {
      student_id: intervention?.student_id ?? student ?? '',
      assessment_id: '',
      assessed_at: assessedAt,
    },
  });
  const err = formState.errors;
  const write = useMutation({
    mutationFn: (payload: z.infer<typeof assessmentInput>) =>
      save(
        intervention ? '/interventions/' + intervention.id + '/reassess' : '/assessment-results',
        payload,
      ),
    onSuccess: ({ id }) => {
      complete();
      onClose();
      navigate('/assessments/' + id);
    },
    onError: (error: Error) => {
      if (error instanceof RequestError) {
        for (const [key, messages] of Object.entries(error.fields ?? {}))
          setError(key as keyof z.infer<typeof assessmentInput>, { message: messages[0] });
      }
    },
  });
  return (
    <Modal
      title={intervention ? 'Enter reassessment' : 'Enter assessment'}
      description={
        intervention
          ? 'Enter the score from the follow-up assessment you conducted.'
          : 'Enter the score from a formative assessment you conducted.'
      }
      onClose={onClose}
    >
      <form className="grid gap-4" noValidate onSubmit={handleSubmit((data) => write.mutate(data))}>
        <Problem error={students.error ?? instruments.error ?? write.error} />
        {((!intervention && students.isPending) || instruments.isPending) && <Loading />}
        {intervention ? (
          <Field label="Student" error={err.student_id?.message}>
            <input className="control" value={intervention.student_name ?? 'Student record'} readOnly />
            <input type="hidden" {...register('student_id')} />
          </Field>
        ) : (
          <Controller
            control={control}
            name="student_id"
            render={({ field }) => (
              <SearchableSelect
                label="Student"
                itemName="student"
                placeholder="Search by name or student ID"
                options={studentOptions(students.data)}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                inputRef={field.ref}
                error={err.student_id?.message}
                loading={students.isPending}
              />
            )}
          />
        )}
        <Controller
          control={control}
          name="assessment_id"
          render={({ field }) => (
            <SearchableSelect
              label="Assessment identifier"
              itemName="assessment"
              placeholder="Search by code or title"
              options={assessmentOptions(instruments.data, profile.settings.demo)}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              inputRef={field.ref}
              error={err.assessment_id?.message}
              loading={instruments.isPending}
            />
          )}
        />
        <div className="form-grid">
          <Field label="Attained score" error={err.attained?.message}>
            <input
              className="control"
              type="number"
              min="0"
              step=".01"
              inputMode="decimal"
              {...register('attained', { valueAsNumber: true })}
            />
          </Field>
          <Field label="Maximum score" error={err.maximum?.message}>
            <input
              className="control"
              type="number"
              min=".01"
              step=".01"
              inputMode="decimal"
              {...register('maximum', { valueAsNumber: true })}
            />
          </Field>
        </div>
        <Controller
          control={control}
          name="assessed_at"
          render={({ field }) => (
            <DateTimePicker
              label="Assessment date and time"
              timezone={tz}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              triggerRef={field.ref}
              error={err.assessed_at?.message}
            />
          )}
        />
        <Field label="Remarks (optional)" error={err.remarks?.message}>
          <textarea className="control" {...register('remarks')} />
        </Field>
        <FormActions
          busy={write.isPending || instruments.isPending || (!intervention && students.isPending)}
          label={intervention ? 'Save reassessment' : 'Save assessment'}
          onClose={onClose}
        />
      </form>
    </Modal>
  );
}

export function ObservationForm({
  profile,
  student,
  edit,
  onClose,
}: {
  profile: Profile;
  student?: string;
  edit?: Observation;
  onClose: () => void;
}) {
  const tz = profile.settings.timezone;
  const students = useOptions<Student>('/students');
  const subjects = useOptions<Tables<'subjects'>>('/subjects');
  const assignments = useOptions<Tables<'teacher_assignments'>>('/teacher-assignments');
  const indicators = useOptions<Tables<'behavioral_indicators'>>('/behavioral-indicators');
  const complete = useSaved(edit ? 'Observation updated.' : 'Observation saved.');
  const [observedAt] = useState(() => edit?.observed_at ?? new Date().toISOString());
  const { register, control, handleSubmit, watch, formState } = useForm<
    z.infer<typeof observationInput>
  >({
    resolver: zodResolver(observationInput),
    mode: 'onBlur',
    defaultValues: {
      student_id: edit?.student_id ?? student ?? '',
      subject_id: edit?.subject_id ?? '',
      indicator_id: edit?.indicator_id ?? '',
      remarks: edit?.remarks ?? '',
      observed_at: observedAt,
    },
  });
  const selected = students.data?.find((s) => s.id === watch('student_id'));
  const availableSubjects = new Set(
    assignments.data
      ?.filter((a) => !selected || a.section_id === selected.section_id)
      .map((a) => a.subject_id),
  );
  const err = formState.errors;
  const write = useMutation({
    mutationFn: (data: z.infer<typeof observationInput>) =>
      save('/behavioral-observations' + (edit ? '/' + edit.id : ''), data, edit ? 'PATCH' : 'POST'),
    onSuccess: () => {
      complete();
      onClose();
    },
  });
  return (
    <Modal
      title={edit ? 'Edit observation' : 'Record observation'}
      description="Choose a reviewed indicator and describe what you saw in class."
      onClose={onClose}
    >
      <form className="grid gap-4" noValidate onSubmit={handleSubmit((data) => write.mutate(data))}>
        <Problem
          error={
            students.error ?? subjects.error ?? assignments.error ?? indicators.error ?? write.error
          }
        />
        <Controller
          control={control}
          name="student_id"
          render={({ field }) => (
            <SearchableSelect
              label="Student"
              itemName="student"
              placeholder="Search by name or student ID"
              options={studentOptions(students.data)}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              inputRef={field.ref}
              error={err.student_id?.message}
              loading={students.isPending}
            />
          )}
        />
        <Field label="Subject" error={err.subject_id?.message}>
          <select className="control" value={watch('subject_id') ?? ''} {...register('subject_id')}>
            <option value="">Choose subject</option>
            {subjects.data
              ?.filter((s) => s.active && availableSubjects.has(s.id))
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Behavioral indicator" error={err.indicator_id?.message}>
          <select className="control" value={watch('indicator_id') ?? ''} {...register('indicator_id')}>
            <option value="">Choose indicator</option>
            {indicators.data
              ?.filter((i) => i.active && usable(i.validation, profile.settings.demo))
              .map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
          </select>
        </Field>
        <Controller
          control={control}
          name="observed_at"
          render={({ field }) => (
            <DateTimePicker
              label="Observation date and time"
              timezone={tz}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              triggerRef={field.ref}
              error={err.observed_at?.message}
            />
          )}
        />
        <Field label="Remarks (optional)" error={err.remarks?.message}>
          <textarea className="control" {...register('remarks')} />
        </Field>
        <FormActions
          busy={write.isPending || students.isPending || assignments.isPending || indicators.isPending}
          label="Save observation"
          onClose={onClose}
        />
      </form>
    </Modal>
  );
}

export function CorrectionForm({ result, onClose }: { result: Result; onClose: () => void }) {
  const navigate = useNavigate();
  const complete = useSaved('Assessment correction saved.');
  const { register, handleSubmit, formState } = useForm<z.infer<typeof correctionInput>>({
    resolver: zodResolver(correctionInput),
    mode: 'onBlur',
    defaultValues: { attained: result.attained ?? 0, maximum: result.maximum ?? 0 },
  });
  const err = formState.errors;
  const write = useMutation({
    mutationFn: (data: z.infer<typeof correctionInput>) =>
      save('/assessment-results/' + result.id + '/correct', data),
    onSuccess: ({ id }) => {
      complete();
      onClose();
      navigate('/assessments/' + id);
    },
  });
  return (
    <Modal
      title="Correct assessment score"
      description="Save an updated result. The original score and decisions remain in the student’s history."
      onClose={onClose}
    >
      <form className="grid gap-4" noValidate onSubmit={handleSubmit((data) => write.mutate(data))}>
        <Problem error={write.error} />
        <div className="form-grid">
          <Field label="Attained score" error={err.attained?.message}>
            <input
              className="control"
              type="number"
              step=".01"
              {...register('attained', { valueAsNumber: true })}
            />
          </Field>
          <Field label="Maximum score" error={err.maximum?.message}>
            <input
              className="control"
              type="number"
              step=".01"
              {...register('maximum', { valueAsNumber: true })}
            />
          </Field>
        </div>
        <Field label="Reason for correction" error={err.reason?.message}>
          <textarea className="control" {...register('reason')} />
        </Field>
        <FormActions busy={write.isPending} label="Save correction" onClose={onClose} />
      </form>
    </Modal>
  );
}

export function ClassScores({ profile }: { profile: Profile }) {
  const tz = profile.settings.timezone;
  const sections = useOptions<Tables<'sections'>>('/sections');
  const instruments = useOptions<Tables<'assessments'>>('/assessments', { kind: 'initial' });
  const [section, changeSection] = useState('');
  const [instrument, setInstrument] = useState('');
  const [maximum, setMaximum] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString());
  const [scores, setScores] = useState<Record<string, string>>({});
  const [issue, setIssue] = useState<Error>();
  const students = useOptions<Student>('/students', { section }, !!section);
  const complete = useSaved('Class scores saved.');
  const navigate = useNavigate();
  const write = useMutation({
    mutationFn: (data: z.infer<typeof classInput>) =>
      save<{ saved: number }>('/assessment-results/class', data),
    onSuccess: () => {
      complete();
      navigate('/assessments');
    },
  });

  return (
    <>
      <PageHeader
        title="Enter class scores"
        back="/assessments"
        note="Use the same assessment and maximum score for a whole section. Leave a score blank to skip that student."
      />
      <Panel>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setIssue(undefined);
            const input = classInput.safeParse({
              section_id: section,
              assessment_id: instrument,
              maximum: Number(maximum),
              assessed_at: date,
              scores: Object.fromEntries(
                Object.entries(scores)
                  .filter(([, v]) => v !== '')
                  .map(([id, v]) => [id, Number(v)]),
              ),
            });
            if (!input.success) {
              setIssue(new Error(input.error.issues[0].message));
              return;
            }
            write.mutate(input.data);
          }}
        >
          <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4">
            <Field label="Section">
              <select
                required
                className="control"
                value={section}
                onChange={(e) => {
                  changeSection(e.target.value);
                  setScores({});
                }}
              >
                <option value="">Choose section</option>
                {sections.data
                  ?.filter((s) => s.active)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </select>
            </Field>
            <SearchableSelect
              label="Assessment identifier"
              itemName="assessment"
              placeholder="Search by code or title"
              options={assessmentOptions(instruments.data, profile.settings.demo)}
              value={instrument}
              onChange={setInstrument}
              loading={instruments.isPending}
            />
            <Field label="Maximum score">
              <input
                className="control"
                required
                type="number"
                min=".01"
                step=".01"
                value={maximum}
                onChange={(e) => setMaximum(e.target.value)}
              />
            </Field>
            <DateTimePicker
              label="Assessment date and time"
              timezone={tz}
              value={date}
              onChange={setDate}
            />
          </div>
          {section && (
            <>
              <PanelTitle title="Student scores" />
              <DataTable
                rows={students.data?.filter((s) => s.active) ?? []}
                columns={[
                  {
                    label: 'Student',
                    render: (s) => (
                      <>
                        {s.name}
                        <span className="caption">{s.identifier}</span>
                      </>
                    ),
                  },
                  {
                    label: 'Attained score',
                    render: (s) =>
                      s.id && (
                        <input
                          className="control max-w-30"
                          aria-label={'Score for ' + s.name}
                          type="number"
                          min="0"
                          max={maximum || undefined}
                          step=".01"
                          value={scores[s.id] ?? ''}
                          onChange={(e) => {
                            const value = e.target.value;
                            setScores((prior) => ({ ...prior, [s.id!]: value }));
                          }}
                        />
                      ),
                  },
                ]}
              />
            </>
          )}
          <div className="grid gap-3 p-5">
            <Problem
              error={issue ?? write.error ?? students.error ?? instruments.error ?? sections.error}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => navigate('/assessments')}>
                Cancel
              </Button>
              <Submit busy={write.isPending}>Save class scores</Submit>
            </div>
          </div>
        </form>
      </Panel>
    </>
  );
}
