import { createClient } from '@supabase/supabase-js';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { Page } from '@eiscms/shared';
import type { Database, Tables } from '@eiscms/shared/database';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const auth = url && key ? createClient<Database>(url, key) : null;
const base = import.meta.env.VITE_API_BASE_URL || '/api/v1';
export type Profile = Tables<'profiles'> & { settings: Tables<'system_settings'> };
export type Params = Record<string, string | number | undefined>;

export class RequestError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields?: Record<string, string[]>,
  ) {
    super(message);
  }
}

async function send<T>(
  path: string,
  options: { query?: Params; method?: string; body?: unknown } = {},
): Promise<T> {
  const { data } = (await auth?.auth.getSession()) ?? { data: { session: null } };
  const params = new URLSearchParams();
  Object.entries(options.query ?? {}).forEach(([k, v]) => {
    if (v !== '' && v !== undefined) params.set(k, String(v));
  });
  const response = await fetch(
    base.replace(/\/$/, '') + path + (params.size ? '?' + params.toString() : ''),
    {
      method: options.method ?? 'GET',
      headers: {
        ...(data.session ? { Authorization: 'Bearer ' + data.session.access_token } : {}),
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
    },
  );
  const result = await response.json().catch(() => null);
  if (!response.ok)
    throw new RequestError(
      response.status,
      result?.error?.message ?? 'The school connection is unavailable. Try again.',
      result?.error?.fields,
    );
  return result as T;
}

export async function get<T>(path: string) {
  return (await send<{ data: T }>(path)).data;
}
export async function save<T = { id: string }>(path: string, body?: unknown, method = 'POST') {
  return (await send<{ data: T }>(path, { method, body })).data;
}
export function list<T>(path: string, query: Params = {}) {
  return send<Page<T>>(path, { query });
}
export function useRecord<T>(path: string, enabled = true) {
  return useQuery({ queryKey: [path], queryFn: () => get<T>(path), enabled });
}
export function useList<T>(path: string, query: Params = {}, enabled = true) {
  return useQuery({
    queryKey: [path, query],
    queryFn: () => list<T>(path, query),
    placeholderData: keepPreviousData,
    enabled,
  });
}
export async function all<T>(path: string, query: Params = {}) {
  const first = await list<T>(path, { ...query, page: 1, limit: 100 });
  const rows = [...first.data];
  for (let page = 2; page <= Math.ceil(first.total / first.limit); page++) {
    rows.push(...(await list<T>(path, { ...query, page, limit: 100 })).data);
  }
  return rows;
}
export function useOptions<T>(path: string, query: Params = {}, enabled = true) {
  return useQuery({ queryKey: [path, 'options', query], queryFn: () => all<T>(path, query), enabled });
}

export function formatDate(value: string | null | undefined, timeZone: string, time = false) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-PH', {
    timeZone,
    dateStyle: 'medium',
    ...(time ? { timeStyle: 'short' } : {}),
  }).format(new Date(value));
}
export function number(value: number | null | undefined, digits = 1, suffix = '') {
  return value == null ? '—' : value.toLocaleString('en-PH', { maximumFractionDigits: digits }) + suffix;
}
