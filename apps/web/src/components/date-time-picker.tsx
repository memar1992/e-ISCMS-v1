import { schoolDateTime, schoolInstant } from '@eiscms/shared';
import * as Popover from '@radix-ui/react-popover';
import { CalendarDays } from 'lucide-react';
import { useId, useState, type FormEvent, type Ref } from 'react';
import { DayPicker } from 'react-day-picker';
import { formatDate } from '../lib/api';
import { Button } from './ui';

const timeFields = [
  ['hour', 'Hour'],
  ['minute', 'Minute'],
  ['second', 'Second'],
] as const;

function schoolDay(instant: Date, timezone: string) {
  return new Date(schoolDateTime(instant, timezone).slice(0, 10) + 'T12:00:00Z');
}

function readDateTime(value: string, timezone: string) {
  const [date, time] = schoolDateTime(value ? new Date(value) : new Date(), timezone).split('T');
  const [hours, minute, second] = time.split(':');
  const hour = String(Number(hours) % 12 || 12).padStart(2, '0');
  return { day: new Date(date + 'T12:00:00Z'), hour, minute, second, pm: Number(hours) >= 12 };
}

const monthButton =
  'grid size-8 place-items-center rounded-full border border-line text-ink enabled:hover:bg-paper aria-disabled:opacity-35 disabled:opacity-35';

export function DateTimePicker({
  label,
  timezone,
  value,
  onChange,
  onBlur,
  triggerRef,
  error,
  clearable = false,
  placeholder = 'Choose date and time',
}: {
  label: string;
  timezone: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  triggerRef?: Ref<HTMLButtonElement>;
  error?: string;
  clearable?: boolean;
  placeholder?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => readDateTime(value, timezone));
  const [month, setMonth] = useState(draft.day);
  const [issue, setIssue] = useState('');
  const today = schoolDay(new Date(), timezone);

  function changeOpen(nextOpen: boolean) {
    if (nextOpen) {
      const next = readDateTime(value, timezone);
      setDraft(next);
      setMonth(next.day);
      setIssue('');
    }
    setOpen(nextOpen);
  }

  function choose(instant: string) {
    onChange(instant);
    setOpen(false);
  }

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.stopPropagation();
    const { day, hour, minute, second, pm } = draft;
    if (
      ![hour, minute, second].every((part) => /^\d{1,2}$/.test(part)) ||
      Number(hour) < 1 ||
      Number(hour) > 12 ||
      Number(minute) > 59 ||
      Number(second) > 59
    ) {
      setIssue('Enter an hour from 1 to 12 and minutes and seconds from 0 to 59.');
      return;
    }
    const hours = String((Number(hour) % 12) + (pm ? 12 : 0)).padStart(2, '0');
    const local = `${day.toISOString().slice(0, 10)}T${hours}:${minute.padStart(2, '0')}:${second.padStart(2, '0')}`;
    try {
      const instant =
        value && schoolDateTime(new Date(value), timezone) === local
          ? value
          : schoolInstant(local, timezone);
      if (Date.parse(instant) > Date.now()) {
        setIssue('Choose a date and time at or before now.');
        return;
      }
      choose(instant);
    } catch {
      setIssue('Choose a valid date and time in the school time zone.');
    }
  }

  return (
    <div className="field">
      <span id={id}>{label}</span>
      <Popover.Root modal open={open} onOpenChange={changeOpen}>
        <Popover.Trigger asChild>
          <button
            ref={triggerRef}
            type="button"
            className="control flex items-center justify-between gap-2 text-left data-[state=open]:border-ink"
            aria-labelledby={id + ' ' + id + '-value'}
            aria-describedby={error ? id + '-zone ' + id + '-error' : id + '-zone'}
            aria-invalid={!!error}
            onBlur={onBlur}
          >
            <span id={id + '-value'} className={value ? 'min-w-0 tabular-nums' : 'min-w-0 text-muted'}>
              {value ? formatDate(value, timezone, true) : placeholder}
            </span>
            <CalendarDays aria-hidden="true" size={17} className="shrink-0 text-muted" />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            aria-label="Choose date and time"
            align="start"
            sideOffset={6}
            collisionPadding={10}
            onOpenAutoFocus={(event) => {
              if (!(event.target instanceof HTMLElement)) return;
              const selectedDay = event.target.querySelector<HTMLButtonElement>(
                '[data-selected="true"] button:enabled',
              );
              if (selectedDay) {
                event.preventDefault();
                selectedDay.focus({ preventScroll: true });
              }
            }}
            className="z-60 max-h-(--radix-popover-content-available-height) w-[min(21rem,calc(100vw-1.25rem))] overflow-y-auto overscroll-contain rounded-xl border border-line bg-surface"
          >
            <form onSubmit={apply} noValidate>
              <div className="flex items-center justify-between gap-2 border-b border-line bg-paper px-4 py-2.5">
                <span className="text-sm font-semibold">Date and time</span>
                <span className="text-xs text-muted">{timezone}</span>
              </div>
              <div className="px-3 pt-2 pb-3">
                <DayPicker
                  mode="single"
                  required
                  timeZone="UTC"
                  today={today}
                  month={month}
                  onMonthChange={setMonth}
                  endMonth={today}
                  disabled={{ after: today }}
                  selected={draft.day}
                  onSelect={(day) => {
                    setDraft((prior) => ({ ...prior, day }));
                    setIssue('');
                  }}
                  captionLayout="dropdown"
                  navLayout="after"
                  reverseYears
                  fixedWeeks
                  classNames={{
                    months: 'relative',
                    month: 'w-full',
                    month_caption: 'flex h-9 items-center pr-18 pl-1',
                    dropdowns: 'flex items-center gap-2',
                    dropdown_root: 'relative inline-flex items-center',
                    dropdown: 'peer absolute inset-0 z-10 w-full opacity-0',
                    caption_label:
                      'pointer-events-none flex items-center gap-0.5 rounded-md font-semibold text-sm peer-focus-visible:outline-2',
                    nav: 'absolute top-0 right-0 flex gap-1',
                    button_previous: monthButton,
                    button_next: monthButton,
                    chevron: 'size-4 fill-current',
                    month_grid: 'mt-1 w-full table-fixed text-center',
                    weekday: 'py-1 text-xs font-medium text-muted',
                    day: 'p-0.5',
                    day_button:
                      'mx-auto grid size-8 place-items-center rounded-full text-sm tabular-nums enabled:hover:bg-paper sm:size-9',
                    today: '[&>button]:ring-1 [&>button]:ring-line',
                    selected:
                      '[&>button]:bg-primary-action [&>button]:font-semibold [&>button]:text-on-primary [&>button:hover]:bg-primary-action',
                    disabled: '[&>button]:cursor-default [&>button]:text-muted [&>button]:opacity-45',
                    hidden: 'invisible',
                  }}
                />
              </div>
              <div className="grid gap-2 border-t border-line bg-paper px-3.5 py-3">
                <fieldset className="grid grid-cols-[repeat(3,minmax(0,1fr))_auto] items-end gap-1.5">
                  <legend className="mb-1 text-sm font-semibold">Time</legend>
                  {timeFields.map(([part, name]) => (
                    <label key={part} className="grid gap-1 text-xs text-muted">
                      {name}
                      <input
                        className="control px-1 text-center tabular-nums"
                        type="text"
                        inputMode="numeric"
                        maxLength={2}
                        value={draft[part]}
                        onFocus={(event) => event.currentTarget.select()}
                        onChange={(event) => {
                          const value = event.target.value.replace(/\D/g, '');
                          setDraft((prior) => ({ ...prior, [part]: value }));
                          setIssue('');
                        }}
                      />
                    </label>
                  ))}
                  <label className="grid gap-1 text-xs text-muted">
                    AM / PM
                    <select
                      className="control px-2"
                      aria-label="AM or PM"
                      value={draft.pm ? 'PM' : 'AM'}
                      onChange={(event) => {
                        const pm = event.target.value === 'PM';
                        setDraft((prior) => ({ ...prior, pm }));
                        setIssue('');
                      }}
                    >
                      <option>AM</option>
                      <option>PM</option>
                    </select>
                  </label>
                </fieldset>
                {issue && (
                  <p className="text-xs text-danger" role="alert">
                    {issue}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1 border-t border-line px-3 py-2.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="small"
                  onClick={() => choose(new Date().toISOString())}
                >
                  Use current time
                </Button>
                <div className="flex gap-1">
                  {clearable && value && (
                    <Button type="button" variant="ghost" size="small" onClick={() => choose('')}>
                      Clear
                    </Button>
                  )}
                  <Button type="submit" size="small">
                    Apply
                  </Button>
                </div>
              </div>
            </form>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <small id={id + '-zone'}>{timezone}</small>
      {error && (
        <small id={id + '-error'} role="alert" className="text-danger">
          {error}
        </small>
      )}
    </div>
  );
}
