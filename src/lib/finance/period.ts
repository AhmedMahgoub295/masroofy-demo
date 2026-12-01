import type { DateRange, ISODate, PeriodKind } from '../types';
import { addDays, addMonths, dayOfWeek, diffDays, monthEnd, monthKey, monthStart, parseISO, toISO } from './dates';

/** Inclusive range for a period selector value. weekStart: 0 = Sunday … 6 = Saturday. */
export function periodRange(kind: PeriodKind, today: ISODate, weekStart = 6, custom?: DateRange): DateRange {
  switch (kind) {
    case 'today': return { from: today, to: today };
    case 'week': {
      const back = (dayOfWeek(today) - weekStart + 7) % 7;
      const from = addDays(today, -back);
      return { from, to: addDays(from, 6) };
    }
    case 'month': return { from: monthStart(monthKey(today)), to: monthEnd(monthKey(today)) };
    case 'year': { const { y } = parseISO(today); return { from: toISO(y, 1, 1), to: toISO(y, 12, 31) }; }
    case 'custom': {
      const c = custom ?? { from: today, to: today };
      return c.from <= c.to ? c : { from: c.to, to: c.from };
    }
  }
}
export const inRange = (d: ISODate, r: DateRange) => d >= r.from && d <= r.to;
export const rangeDays = (r: DateRange) => diffDays(r.from, r.to) + 1;

/** The equally long range immediately before r (calendar-aware for whole months/years). */
export function previousRange(r: DateRange): DateRange {
  const fp = parseISO(r.from), tp = parseISO(r.to);
  const isWholeMonths = fp.d === 1 && r.to === monthEnd(monthKey(r.to));
  if (isWholeMonths) {
    const months = (tp.y - fp.y) * 12 + (tp.m - fp.m) + 1;
    const from = addMonths(r.from, -months);
    return { from, to: monthEnd(monthKey(addMonths(r.from, -1))) };
  }
  const n = rangeDays(r);
  return { from: addDays(r.from, -n), to: addDays(r.from, -1) };
}
