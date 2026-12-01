import type {
  AppData, Budget, Category, Contribution, DateRange, Debt, DebtPayment, Goal, ISODate, Transaction,
} from '../types';
import { addDays, addMonthKey, diffDays, monthEnd, monthKey, monthStart } from './dates';
import { inRange, rangeDays } from './period';
import { round2, sum } from './money';

/* ---------- Totals ---------- */
export function totals(txs: Transaction[], r?: DateRange) {
  const list = r ? txs.filter((t) => inRange(t.date, r)) : txs;
  const income = sum(list.filter((t) => t.type === 'income').map((t) => t.amount));
  const expense = sum(list.filter((t) => t.type === 'expense').map((t) => t.amount));
  return { income, expense, net: round2(income - expense) };
}

/** Balance per account: opening + income − expense ± transfers ± debt payments − goal contributions (when linked to an account). */
export function accountBalances(d: Pick<AppData, 'accounts' | 'transactions' | 'debts' | 'debtPayments' | 'contributions'>): Record<string, number> {
  const bal: Record<string, number> = {};
  for (const a of d.accounts) bal[a.id] = a.openingBalance;
  const add = (id: string | null | undefined, v: number) => { if (id && id in bal) bal[id] = round2(bal[id] + v); };
  for (const t of d.transactions) {
    if (t.type === 'income') add(t.accountId, t.amount);
    else if (t.type === 'expense') add(t.accountId, -t.amount);
    else { add(t.accountId, -t.amount); add(t.toAccountId, t.amount); }
  }
  const dir = new Map(d.debts.map((x) => [x.id, x.direction]));
  for (const p of d.debtPayments) add(p.accountId, dir.get(p.debtId) === 'receivable' ? p.amount : -p.amount);
  for (const c of d.contributions) add(c.accountId, -c.amount);
  return bal;
}
export const totalBalance = (d: Parameters<typeof accountBalances>[0]) => sum(Object.values(accountBalances(d)));

/* ---------- Categories ---------- */
export interface CategoryTotal { categoryId: string | null; total: number; pct: number; count: number }
export function categoryTotals(txs: Transaction[], type: 'income' | 'expense', r?: DateRange): CategoryTotal[] {
  const list = txs.filter((t) => t.type === type && (!r || inRange(t.date, r)));
  const map = new Map<string | null, { cents: number; count: number }>();
  for (const t of list) {
    const k = t.categoryId ?? null;
    const e = map.get(k) ?? { cents: 0, count: 0 };
    e.cents += Math.round(t.amount * 100); e.count++; map.set(k, e);
  }
  const grand = [...map.values()].reduce((a, b) => a + b.cents, 0);
  return [...map.entries()]
    .map(([categoryId, e]) => ({ categoryId, total: e.cents / 100, count: e.count, pct: grand ? round2((e.cents / grand) * 100) : 0 }))
    .sort((a, b) => b.total - a.total);
}

/* ---------- Time series ---------- */
export interface SeriesPoint { key: string; from: ISODate; to: ISODate; income: number; expense: number; net: number }
function bucketize(txs: Transaction[], buckets: { key: string; from: ISODate; to: ISODate }[]): SeriesPoint[] {
  return buckets.map((b) => {
    const t = totals(txs, { from: b.from, to: b.to });
    return { ...b, ...t };
  });
}
/** n calendar months ending at endMonth (YYYY-MM), oldest first. */
export function monthlySeries(txs: Transaction[], endMonth: string, n: number): SeriesPoint[] {
  const buckets = Array.from({ length: n }, (_, i) => {
    const key = addMonthKey(endMonth, i - (n - 1));
    return { key, from: monthStart(key), to: monthEnd(key) };
  });
  return bucketize(txs, buckets);
}
export function dailySeries(txs: Transaction[], r: DateRange): SeriesPoint[] {
  const buckets = Array.from({ length: rangeDays(r) }, (_, i) => {
    const d = addDays(r.from, i);
    return { key: d, from: d, to: d };
  });
  return bucketize(txs, buckets);
}
/** Chart series for a dashboard period: daily up to ~2 months, monthly beyond; a single day shows the trailing 7 days. */
export function periodSeries(txs: Transaction[], r: DateRange): { granularity: 'day' | 'month'; points: SeriesPoint[] } {
  const days = rangeDays(r);
  if (days === 1) return { granularity: 'day', points: dailySeries(txs, { from: addDays(r.to, -6), to: r.to }) };
  if (days <= 62) return { granularity: 'day', points: dailySeries(txs, r) };
  const months = (Number(r.to.slice(0, 4)) - Number(r.from.slice(0, 4))) * 12 + Number(r.to.slice(5, 7)) - Number(r.from.slice(5, 7)) + 1;
  return { granularity: 'month', points: monthlySeries(txs, monthKey(r.to), months) };
}

/* ---------- Budgets ---------- */
export type BudgetState = 'ok' | 'warn' | 'over';
export interface BudgetStatus { budget: Budget; spent: number; remaining: number; pct: number; state: BudgetState }
export function budgetStatus(b: Budget, txs: Transaction[], month: string): BudgetStatus {
  const r = { from: monthStart(month), to: monthEnd(month) };
  const spent = sum(txs.filter((t) => t.type === 'expense' && inRange(t.date, r) && (b.categoryId === null || t.categoryId === b.categoryId)).map((t) => t.amount));
  const pct = b.amount > 0 ? round2((spent / b.amount) * 100) : spent > 0 ? 100 : 0;
  const state: BudgetState = spent > b.amount ? 'over' : pct >= b.alertAt ? 'warn' : 'ok';
  return { budget: b, spent, remaining: round2(b.amount - spent), pct, state };
}

/* ---------- Debts ---------- */
export type DebtStatus = 'open' | 'overdue' | 'settled';
export interface DebtView { debt: Debt; paid: number; remaining: number; pct: number; status: DebtStatus; payments: DebtPayment[] }
export function debtView(debt: Debt, payments: DebtPayment[], today: ISODate): DebtView {
  const mine = payments.filter((p) => p.debtId === debt.id).sort((a, b) => b.date.localeCompare(a.date));
  const paid = sum(mine.map((p) => p.amount));
  const remaining = Math.max(0, round2(debt.amount - paid));
  const status: DebtStatus = remaining <= 0 ? 'settled' : debt.dueDate && debt.dueDate < today ? 'overdue' : 'open';
  return { debt, paid, remaining, pct: debt.amount > 0 ? Math.min(100, round2((paid / debt.amount) * 100)) : 0, status, payments: mine };
}
export function debtSummary(debts: Debt[], payments: DebtPayment[], today: ISODate) {
  const views = debts.map((d) => debtView(d, payments, today));
  const part = (dir: Debt['direction']) => {
    const v = views.filter((x) => x.debt.direction === dir);
    return { total: sum(v.map((x) => x.debt.amount)), remaining: sum(v.map((x) => x.remaining)), open: v.filter((x) => x.status !== 'settled').length };
  };
  return { receivables: part('receivable'), payables: part('payable'), views };
}

/* ---------- Goals ---------- */
export interface GoalView { goal: Goal; saved: number; remaining: number; pct: number; done: boolean; monthlyNeeded: number | null; contributions: Contribution[] }
export function goalView(goal: Goal, contributions: Contribution[], today: ISODate): GoalView {
  const mine = contributions.filter((c) => c.goalId === goal.id).sort((a, b) => b.date.localeCompare(a.date));
  const saved = sum(mine.map((c) => c.amount));
  const remaining = Math.max(0, round2(goal.target - saved));
  let monthlyNeeded: number | null = null;
  if (goal.targetDate && remaining > 0 && goal.targetDate > today) {
    const months = Math.max(1, Math.ceil(diffDays(today, goal.targetDate) / 30.4375));
    monthlyNeeded = Math.ceil((remaining / months) * 100) / 100;
  }
  return { goal, saved, remaining, pct: goal.target > 0 ? Math.min(100, round2((saved / goal.target) * 100)) : 0, done: saved >= goal.target && goal.target > 0, monthlyNeeded, contributions: mine };
}
export const totalSavings = (contribs: Contribution[]) => sum(contribs.map((c) => c.amount));
/** Cumulative savings at the end of each of n months. */
export function savingsGrowth(contribs: Contribution[], endMonth: string, n: number) {
  return Array.from({ length: n }, (_, i) => {
    const key = addMonthKey(endMonth, i - (n - 1));
    const upto = monthEnd(key);
    return { key, total: sum(contribs.filter((c) => c.date <= upto).map((c) => c.amount)) };
  });
}

/* ---------- Comparison ---------- */
export interface CompareRow { categoryId: string | null; current: number; previous: number; delta: number; changePct: number | null }
export function compareCategories(txs: Transaction[], cur: DateRange, prev: DateRange): CompareRow[] {
  const a = new Map(categoryTotals(txs, 'expense', cur).map((c) => [c.categoryId, c.total]));
  const b = new Map(categoryTotals(txs, 'expense', prev).map((c) => [c.categoryId, c.total]));
  const keys = new Set([...a.keys(), ...b.keys()]);
  return [...keys].map((k) => {
    const current = a.get(k) ?? 0, previous = b.get(k) ?? 0;
    return { categoryId: k, current, previous, delta: round2(current - previous), changePct: previous > 0 ? round2(((current - previous) / previous) * 100) : null };
  }).sort((x, y) => y.current - x.current);
}

export const catName = (c: Category | undefined, tr: (k: string) => string) =>
  !c ? tr('cat.uncategorized') : c.name ?? (c.key ? tr(`cat.${c.key}`) : tr('cat.uncategorized'));
