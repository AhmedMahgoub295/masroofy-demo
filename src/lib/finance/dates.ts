import type { ISODate, Frequency } from '../types';

const pad = (n: number) => String(n).padStart(2, '0');
export const toISO = (y: number, m: number, d: number): ISODate => `${y}-${pad(m)}-${pad(d)}`;
export function parseISO(s: ISODate): { y: number; m: number; d: number } {
  const [y, m, d] = s.split('-').map(Number);
  return { y, m, d };
}
export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export function todayISO(now = new Date()): ISODate {
  return toISO(now.getFullYear(), now.getMonth() + 1, now.getDate());
}
export function addDays(s: ISODate, n: number): ISODate {
  const { y, m, d } = parseISO(s);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return toISO(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}
/** Adds calendar months and clamps the day (Jan 31 + 1 month = Feb 28/29). */
export function addMonths(s: ISODate, n: number, anchorDay?: number): ISODate {
  const { y, m, d } = parseISO(s);
  const idx = y * 12 + (m - 1) + n;
  const ny = Math.floor(idx / 12), nm = (idx % 12) + 1;
  return toISO(ny, nm, Math.min(anchorDay ?? d, daysInMonth(ny, nm)));
}
export const monthKey = (s: ISODate) => s.slice(0, 7);
export const monthStart = (key: string): ISODate => `${key}-01`;
export function monthEnd(key: string): ISODate {
  const [y, m] = key.split('-').map(Number);
  return toISO(y, m, daysInMonth(y, m));
}
export function addMonthKey(key: string, n: number): string { return monthKey(addMonths(monthStart(key), n)); }
export function dayOfWeek(s: ISODate): number {
  const { y, m, d } = parseISO(s);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}
export function diffDays(a: ISODate, b: ISODate): number {
  const A = parseISO(a), B = parseISO(b);
  return Math.round((Date.UTC(B.y, B.m - 1, B.d) - Date.UTC(A.y, A.m - 1, A.d)) / 86400000);
}
export function nextOccurrence(from: ISODate, freq: Frequency, anchorDay?: number): ISODate {
  const anchor = anchorDay ?? parseISO(from).d;
  if (freq === 'weekly') return addDays(from, 7);
  return addMonths(from, freq === 'monthly' ? 1 : 12, anchor);
}
