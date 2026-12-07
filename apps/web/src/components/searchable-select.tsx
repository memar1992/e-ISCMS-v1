import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState, type Ref } from 'react';
import { cn } from './ui';

function searchText(value: string) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
}

export function SearchableSelect({
  label,
  itemName,
  placeholder,
  options,
  name,
  required = true,
  value,
  onChange,
  onBlur,
  inputRef,
  error,
  loading,
}: {
  label: string;
  itemName: string;
  placeholder: string;
  options: { id: string; label: string; detail?: string | null }[];
  name?: string;
  required?: boolean;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  inputRef?: Ref<HTMLInputElement>;
  error?: string;
  loading: boolean;
}) {
  const id = useId();
  const listId = id + '-options';
  const previousValue = useRef('');
  const [query, setQuery] = useState<string | null>(null);
  const [highlight, setHighlight] = useState(-1);
  const open = query !== null;
  const selected = options.find((option) => option.id === value);
  const terms = searchText(query ?? '')
    .trim()
    .split(/\s+/);
  const matches = open
    ? options.filter((option) => {
        const text = searchText(`${option.label} ${option.detail ?? ''}`);
        return terms.every((term) => text.includes(term));
      })
    : [];
  const activeId = matches[highlight]?.id;
  const activeOption = activeId === undefined ? undefined : listId + '-' + activeId;

  useEffect(() => {
    if (activeOption) document.getElementById(activeOption)?.scrollIntoView({ block: 'nearest' });
  }, [activeOption]);

  function show(index = -1) {
    previousValue.current = value;
    setHighlight(index);
    setQuery('');
  }

  function choose(optionId: string) {
    onChange(optionId);
    setQuery(null);
  }

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {name && <input type="hidden" name={name} value={value} />}
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          className="control pr-9"
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={activeOption}
          aria-invalid={!!error}
          aria-describedby={error ? id + '-error' : undefined}
          autoComplete="off"
          spellCheck={false}
          required={required}
          disabled={loading}
          placeholder={loading ? `Loading ${itemName}s…` : placeholder}
          value={
            query ?? (selected ? [selected.label, selected.detail].filter(Boolean).join(' · ') : '')
          }
          onFocus={(event) => event.currentTarget.select()}
          onClick={() => {
            if (!open) show();
          }}
          onChange={(event) => {
            if (!open) previousValue.current = value;
            if (required && value) onChange('');
            setQuery(event.target.value);
            setHighlight(0);
          }}
          onBlur={() => {
            setQuery(null);
            onBlur?.();
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            const { key } = event;
            if (key === 'ArrowDown' || key === 'ArrowUp') {
              event.preventDefault();
              if (!open) show(key === 'ArrowDown' ? 0 : options.length - 1);
              else if (matches.length) {
                const next = key === 'ArrowDown' ? highlight + 1 : highlight - 1;
                setHighlight(Math.max(0, Math.min(next, matches.length - 1)));
              }
            } else if (open && key === 'Enter') {
              event.preventDefault();
              if (activeId !== undefined) choose(activeId);
            } else if (open && key === 'Escape') {
              event.preventDefault();
              onChange(previousValue.current);
              setQuery(null);
            }
          }}
        />
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted"
        />
        {open && (
          <div className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-lg border border-line bg-surface">
            <ul
              id={listId}
              role="listbox"
              aria-label={label}
              className="max-h-[min(14rem,35dvh)] overflow-y-auto overscroll-contain p-1"
            >
              {matches.map((option, index) => (
                <li
                  id={listId + '-' + option.id}
                  key={option.id}
                  role="option"
                  aria-selected={option.id === value}
                  className={cn(
                    'flex min-h-9 cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 text-sm font-normal',
                    index === highlight ? 'bg-secondary/15 text-ink' : 'hover:bg-paper',
                  )}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(option.id)}
                >
                  <span className="min-w-0 break-words">
                    {option.label}
                    {option.detail && <span className="text-muted"> · {option.detail}</span>}
                  </span>
                  {option.id === value && <Check size={15} aria-hidden="true" className="shrink-0" />}
                </li>
              ))}
            </ul>
            {!matches.length && (
              <p role="status" className="px-3 pb-3 text-sm font-normal text-muted">
                {options.length ? `No matching ${itemName}s.` : `No ${itemName}s available.`}
              </p>
            )}
          </div>
        )}
      </div>
      {error && (
        <small id={id + '-error'} className="text-danger" role="alert">
          {error}
        </small>
      )}
    </div>
  );
}
