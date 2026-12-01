import type { ISODate, Recurring, Transaction } from '../types';
import { nextOccurrence, parseISO } from './dates';

/**
 * Materialises all occurrences of a rule that are due on or before `today`.
 * Returns the new transactions and the rule's advanced nextDate (anchored to the start day so Jan 31 → Feb 28 → Mar 31).
 * Capped at 400 occurrences per call so a very old rule cannot freeze the UI.
 */
export function dueOccurrences(rule: Recurring, today: ISODate, newId: () => string, nowIso: string) {
  const out: Transaction[] = [];
  let next = rule.nextDate;
  const anchor = parseISO(rule.startDate).d;
  let guard = 0;
  while (rule.active && next <= today && (!rule.endDate || next <= rule.endDate) && guard++ < 400) {
    out.push({
      id: newId(), type: rule.type, amount: rule.amount, categoryId: rule.categoryId, accountId: rule.accountId,
      date: next, method: rule.method, description: rule.description, recurringId: rule.id, createdAt: nowIso,
    });
    next = nextOccurrence(next, rule.frequency, anchor);
  }
  const finished = !!rule.endDate && next > rule.endDate;
  return { transactions: out, rule: { ...rule, nextDate: next, active: rule.active && !finished } };
}
