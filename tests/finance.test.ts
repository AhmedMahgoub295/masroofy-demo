import { describe, expect, it } from 'vitest';
import { parseAmount, round2, sum } from '@/lib/finance/money';
import { addDays, addMonths, diffDays, nextOccurrence } from '@/lib/finance/dates';
import { periodRange, previousRange } from '@/lib/finance/period';
import {
  accountBalances, budgetStatus, categoryTotals, compareCategories, debtSummary, debtView, goalView, monthlySeries,
  periodSeries, savingsGrowth, totalBalance, totals,
} from '@/lib/finance/calc';
import { dueOccurrences } from '@/lib/finance/recurring';
import { csvEscape, toCSV, transactionsCSV } from '@/lib/finance/csv';
import { canAddBudget, canAddDebt, canAddTransaction, hasFeature } from '@/lib/plans';
import type { Account, Budget, Contribution, Debt, DebtPayment, Goal, Recurring, Transaction } from '@/lib/types';

let n = 0;
const tx = (o: Partial<Transaction>): Transaction => ({
  id: `t${++n}`, type: 'expense', amount: 0, categoryId: 'food', accountId: 'cash', date: '2026-12-01', method: 'cash', description: '', createdAt: '', ...o,
});

describe('money', () => {
  it('sums without float drift', () => { expect(sum([0.1, 0.2])).toBe(0.3); expect(sum([19.99, 5.01, 0.1, 0.2])).toBe(25.3); });
  it('rounds to 2dp', () => { expect(round2(1.005)).toBe(1.01); expect(round2(2.345)).toBe(2.35); });
  it('parses Latin, Arabic-Indic and mixed separators', () => {
    expect(parseAmount('1250.50')).toBe(1250.5);
    expect(parseAmount('١٢٥٠٫٥٠')).toBe(1250.5);
    expect(parseAmount('1,250.5')).toBe(1250.5);
    expect(parseAmount('١٬٢٥٠')).toBe(1250);
    expect(parseAmount('.5')).toBe(0.5);
  });
  it('rejects bad input', () => { for (const s of ['', 'abc', '1.2.3', '-5', '1e3', '--']) expect(parseAmount(s)).toBeNull(); });
});

describe('dates', () => {
  it('clamps month ends', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
    expect(addMonths('2026-01-15', -2)).toBe('2025-11-15');
  });
  it('days math', () => { expect(addDays('2026-12-31', 1)).toBe('2027-01-01'); expect(diffDays('2026-12-01', '2026-12-25')).toBe(24); });
  it('next occurrence keeps anchor day', () => {
    expect(nextOccurrence('2026-02-28', 'monthly', 31)).toBe('2026-03-31');
    expect(nextOccurrence('2026-12-01', 'weekly')).toBe('2026-12-08');
    expect(nextOccurrence('2028-02-29', 'yearly', 29)).toBe('2029-02-28');
  });
});

describe('periods', () => {
  // 2026-12-01 is a Tuesday
  it('today / month / year', () => {
    expect(periodRange('today', '2026-12-01')).toEqual({ from: '2026-12-01', to: '2026-12-01' });
    expect(periodRange('month', '2026-12-01')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(periodRange('year', '2026-12-01')).toEqual({ from: '2026-01-01', to: '2026-12-31' });
  });
  it('week honours week start (Saturday default, Monday, Sunday)', () => {
    expect(periodRange('week', '2026-12-01', 6)).toEqual({ from: '2026-11-28', to: '2026-12-04' });
    expect(periodRange('week', '2026-12-01', 1)).toEqual({ from: '2026-11-30', to: '2026-12-06' });
    expect(periodRange('week', '2026-12-01', 0)).toEqual({ from: '2026-11-29', to: '2026-12-05' });
  });
  it('custom range is normalised', () => { expect(periodRange('custom', '2026-12-01', 6, { from: '2026-12-10', to: '2026-12-02' })).toEqual({ from: '2026-12-02', to: '2026-12-10' }); });
  it('previous range', () => {
    expect(previousRange({ from: '2026-12-01', to: '2026-12-31' })).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(previousRange({ from: '2026-01-01', to: '2026-12-31' })).toEqual({ from: '2025-01-01', to: '2025-12-31' });
    expect(previousRange({ from: '2026-12-05', to: '2026-12-11' })).toEqual({ from: '2026-11-28', to: '2026-12-04' });
  });
});

describe('totals, balances, categories', () => {
  const accounts: Account[] = [{ id: 'cash', type: 'cash', openingBalance: 1000 }, { id: 'bank', type: 'bank', openingBalance: 5000 }];
  const txs = [
    tx({ type: 'income', amount: 10000, categoryId: 'salary', accountId: 'bank', date: '2026-12-01' }),
    tx({ amount: 250.5, categoryId: 'food', date: '2026-12-02' }),
    tx({ amount: 1200, categoryId: 'rent', accountId: 'bank', date: '2026-12-03' }),
    tx({ amount: 149.5, categoryId: 'food', date: '2026-12-04' }),
    tx({ type: 'transfer', amount: 2000, accountId: 'bank', toAccountId: 'cash', date: '2026-12-05' }),
    tx({ amount: 99, categoryId: 'food', date: '2026-11-20' }),
  ];
  const debts: Debt[] = [{ id: 'd1', direction: 'receivable', party: 'Sara', amount: 1000, date: '2026-11-01', dueDate: null, notes: '', createdAt: '' }, { id: 'd2', direction: 'payable', party: 'Bank', amount: 3000, date: '2026-11-01', dueDate: '2026-11-30', notes: '', createdAt: '' }];
  const pays: DebtPayment[] = [{ id: 'p1', debtId: 'd1', amount: 400, date: '2026-12-06', accountId: 'cash', note: '' }, { id: 'p2', debtId: 'd2', amount: 500, date: '2026-12-06', accountId: 'bank', note: '' }];
  const contribs: Contribution[] = [{ id: 'c1', goalId: 'g1', amount: 300, date: '2026-12-07', accountId: 'cash', note: '' }];
  it('period totals exclude transfers', () => {
    expect(totals(txs, { from: '2026-12-01', to: '2026-12-31' })).toEqual({ income: 10000, expense: 1600, net: 8400 });
  });
  it('account balances', () => {
    const b = accountBalances({ accounts, transactions: txs, debts, debtPayments: pays, contributions: contribs });
    // cash: 1000 −250.5 −149.5 −99 +2000 +400(receivable repaid) −300(goal) = 2601
    expect(b.cash).toBe(2601);
    // bank: 5000 +10000 −1200 −2000 −500(payable paid) = 11300
    expect(b.bank).toBe(11300);
    expect(totalBalance({ accounts, transactions: txs, debts, debtPayments: pays, contributions: contribs })).toBe(13901);
  });
  it('category totals and percentages', () => {
    const c = categoryTotals(txs, 'expense', { from: '2026-12-01', to: '2026-12-31' });
    expect(c.map((x) => [x.categoryId, x.total, x.pct])).toEqual([['rent', 1200, 75], ['food', 400, 25]]);
  });
  it('compare vs previous month', () => {
    const r = compareCategories(txs, { from: '2026-12-01', to: '2026-12-31' }, { from: '2026-11-01', to: '2026-11-30' });
    const food = r.find((x) => x.categoryId === 'food')!;
    expect(food).toMatchObject({ current: 400, previous: 99, delta: 301 });
    expect(food.changePct).toBe(304.04);
    expect(r.find((x) => x.categoryId === 'rent')!.changePct).toBeNull();
  });
  it('monthly series', () => {
    const s = monthlySeries(txs, '2026-12', 2);
    expect(s.map((p) => [p.key, p.income, p.expense])).toEqual([['2026-11', 0, 99], ['2026-12', 10000, 1600]]);
  });
  it('period series picks granularity', () => {
    expect(periodSeries(txs, { from: '2026-12-01', to: '2026-12-31' })).toMatchObject({ granularity: 'day' });
    expect(periodSeries(txs, { from: '2026-12-03', to: '2026-12-03' }).points).toHaveLength(7);
    const y = periodSeries(txs, { from: '2026-01-01', to: '2026-12-31' });
    expect(y.granularity).toBe('month'); expect(y.points).toHaveLength(12);
  });
  it('debts: partial payments, remaining, status, separate totals', () => {
    const s = debtSummary(debts, pays, '2026-12-10');
    expect(s.receivables).toEqual({ total: 1000, remaining: 600, open: 1 });
    expect(s.payables).toEqual({ total: 3000, remaining: 2500, open: 1 });
    expect(s.views.find((v) => v.debt.id === 'd2')!.status).toBe('overdue');
    expect(s.views.find((v) => v.debt.id === 'd1')!.pct).toBe(40);
    const settled = debtView(debts[0], [...pays, { id: 'p3', debtId: 'd1', amount: 600, date: '2026-12-08', accountId: null, note: '' }], '2026-12-10');
    expect(settled).toMatchObject({ remaining: 0, status: 'settled', pct: 100 });
    const over = debtView(debts[0], [{ id: 'x', debtId: 'd1', amount: 1500, date: '2026-12-08', accountId: null, note: '' }], '2026-12-10');
    expect(over.remaining).toBe(0);
  });
  it('savings growth', () => {
    const g = savingsGrowth([...contribs, { id: 'c0', goalId: 'g1', amount: 100, date: '2026-10-15', accountId: null, note: '' }], '2026-12', 3);
    expect(g.map((x) => x.total)).toEqual([100, 100, 400]);
  });
});

describe('budgets', () => {
  const txs = [tx({ amount: 800, categoryId: 'food' }), tx({ amount: 200, categoryId: 'fun' }), tx({ type: 'income', amount: 9999 }), tx({ amount: 50, date: '2026-11-30' })];
  const mk = (categoryId: string | null, amount: number, alertAt = 80): Budget => ({ id: 'b', categoryId, amount, alertAt });
  it('overall and category spending', () => {
    expect(budgetStatus(mk(null, 2000), txs, '2026-12')).toMatchObject({ spent: 1000, remaining: 1000, pct: 50, state: 'ok' });
    expect(budgetStatus(mk('food', 1000), txs, '2026-12')).toMatchObject({ spent: 800, pct: 80, state: 'warn' });
    expect(budgetStatus(mk('fun', 150), txs, '2026-12')).toMatchObject({ spent: 200, remaining: -50, state: 'over' });
  });
  it('exactly at the limit is warn, not over', () => { expect(budgetStatus(mk('food', 800), txs, '2026-12').state).toBe('warn'); });
});

describe('goals', () => {
  const goal: Goal = { id: 'g1', name: 'Car', target: 10000, targetDate: '2027-06-01', icon: 'car', color: '#16A085', createdAt: '' };
  it('progress and monthly need', () => {
    const v = goalView(goal, [{ id: 'c', goalId: 'g1', amount: 2500, date: '2026-12-01', accountId: null, note: '' }], '2026-12-01');
    expect(v).toMatchObject({ saved: 2500, remaining: 7500, pct: 25, done: false });
    expect(v.monthlyNeeded).toBe(1250); // Dec 1 to Jun 1 = 182 days = 6 months, 7500 / 6
  });
  it('completes', () => {
    expect(goalView(goal, [{ id: 'c', goalId: 'g1', amount: 10000, date: '2026-12-01', accountId: null, note: '' }], '2026-12-01')).toMatchObject({ done: true, pct: 100, remaining: 0, monthlyNeeded: null });
  });
});

describe('recurring', () => {
  const rule: Recurring = { id: 'r', type: 'expense', amount: 500, categoryId: 'rent', accountId: 'bank', method: 'bank', description: 'Rent', frequency: 'monthly', startDate: '2026-08-31', nextDate: '2026-08-31', active: true };
  let i = 0;
  it('generates every due occurrence, anchored to start day', () => {
    const r = dueOccurrences(rule, '2026-12-01', () => `n${++i}`, 'now');
    expect(r.transactions.map((t) => t.date)).toEqual(['2026-08-31', '2026-09-30', '2026-10-31', '2026-11-30']);
    expect(r.rule.nextDate).toBe('2026-12-31');
    expect(r.transactions.every((t) => t.recurringId === 'r')).toBe(true);
  });
  it('nothing due in the future / inactive / ends', () => {
    expect(dueOccurrences({ ...rule, nextDate: '2027-01-01' }, '2026-12-01', () => 'x', '').transactions).toHaveLength(0);
    expect(dueOccurrences({ ...rule, active: false }, '2026-12-01', () => 'x', '').transactions).toHaveLength(0);
    const e = dueOccurrences({ ...rule, endDate: '2026-09-30' }, '2026-12-01', () => 'x', '');
    expect(e.transactions).toHaveLength(2); expect(e.rule.active).toBe(false);
  });
});

describe('csv', () => {
  it('escapes quotes, commas, newlines', () => { expect(csvEscape('a,b')).toBe('"a,b"'); expect(csvEscape('say "hi"')).toBe('"say ""hi"""'); expect(csvEscape('x\ny')).toBe('"x\ny"'); });
  it('neutralises formula injection', () => { expect(csvEscape('=SUM(A1)')).toBe("'=SUM(A1)"); expect(csvEscape(-5)).toBe('-5'); });
  it('exports rows newest first', () => {
    const out = transactionsCSV([tx({ date: '2026-12-01', amount: 10, description: 'a' }), tx({ date: '2026-12-03', amount: 5.5, description: 'b,c' })], { cols: ['date', 'type', 'amount', 'cat', 'acc', 'method', 'desc', 'notes'], type: (t) => t, cat: (i) => i ?? '', acc: (i) => i, method: (m) => m });
    expect(out.split('\r\n')[1]).toBe('2026-12-03,expense,5.50,food,cash,cash,"b,c",');
    expect(toCSV(['a'], [[1]])).toBe('a\r\n1');
  });
});

describe('plans', () => {
  it('free limits', () => {
    expect(canAddTransaction('free', 49)).toBe(true); expect(canAddTransaction('free', 50)).toBe(false); expect(canAddTransaction('premium', 99999)).toBe(true);
    expect(canAddBudget('free', [], null)).toBe(true); expect(canAddBudget('free', [], 'food')).toBe(false); expect(canAddBudget('premium', [], 'food')).toBe(true);
    expect(canAddBudget('premium', [{ categoryId: 'food' }], 'food')).toBe(false);
    expect(canAddDebt('free', 5)).toBe(false); expect(canAddDebt('premium', 500)).toBe(true);
    expect(hasFeature('free', 'goals')).toBe(false); expect(hasFeature('premium', 'pdfExport')).toBe(true);
  });
});
