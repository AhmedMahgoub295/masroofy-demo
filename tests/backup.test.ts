import { describe, expect, it } from 'vitest';
import { BackupError, createBackup, parseBackup } from '@/lib/backup';
import { buildDemoData } from '@/lib/data/demo';
import { accountBalances, totalBalance, totals } from '@/lib/finance/calc';
import type { AppData } from '@/lib/types';

const demo = () => buildDemoData('2026-12-01', 'en');
const file = (d: AppData, extra: object = {}) => JSON.stringify({ ...createBackup(d), ...extra });
const mutate = (fn: (j: any) => void) => { const j = JSON.parse(file(demo())); fn(j); return JSON.stringify(j); };
const code = (s: string) => { try { parseBackup(s); return 'ok'; } catch (e) { return e instanceof BackupError ? e.code : 'other'; } };

describe('backup export / import', () => {
  it('round-trips every table with identical totals and per-account balances', () => {
    const d = demo(); const r = parseBackup(file(d));
    for (const k of Object.keys(d) as (keyof AppData)[]) expect(r.data[k].length, k).toBe(d[k].length);
    expect(totalBalance(r.data)).toBe(totalBalance(d));
    expect(totals(r.data.transactions)).toEqual(totals(d.transactions));
    expect(accountBalances(r.data)).toEqual(accountBalances(d));
    expect(r.remappedIds).toBe(false); expect(r.counts.transactions).toBe(d.transactions.length);
  });
  it('an empty account exports and imports', () => { const r = parseBackup(file(demo().accounts.length ? { accounts: [], categories: [], transactions: [], budgets: [], debts: [], debtPayments: [], goals: [], contributions: [], recurring: [] } : demo())); expect(r.counts.transactions).toBe(0); });
  it('carries display settings in the file', () => {
    const j = JSON.parse(JSON.stringify(createBackup(demo(), { currency: 'SAR', language: 'ar', theme: 'dark', weekStart: 0 })));
    expect(parseBackup(JSON.stringify(j)).settings).toEqual({ currency: 'SAR', language: 'ar', theme: 'dark', weekStart: 0 });
  });
  it('rejects things that are not a Masroofy backup', () => {
    expect(code('not json')).toBe('json'); expect(code('[]')).toBe('format'); expect(code('{"app":"other","data":{}}')).toBe('format');
    expect(code(mutate((j) => { j.data.transactions = 'x'; }))).toBe('format'); expect(code(mutate((j) => { j.version = 99; }))).toBe('version');
  });
  it('rejects bad rows with the table and field named', () => {
    for (const fn of [
      (j: any) => { j.data.transactions[0].amount = -5; }, (j: any) => { j.data.transactions[0].amount = 'ten'; }, (j: any) => { j.data.transactions[0].amount = Infinity; },
      (j: any) => { j.data.transactions[0].date = '2026-13-45'; }, (j: any) => { j.data.transactions[0].type = 'gift'; },
      (j: any) => { j.data.transactions[0].accountId = 'ghost'; }, (j: any) => { j.data.debtPayments[0].debtId = 'ghost'; }, (j: any) => { j.data.contributions[0].goalId = 'ghost'; },
      (j: any) => { j.data.goals[0].target = 0; }, (j: any) => { j.data.accounts[0].type = 'crypto'; },
      (j: any) => { j.data.transactions.push({ ...j.data.transactions[0] }); },
    ]) expect(code(mutate(fn))).toBe('row');
  });
  it('transfers need a different destination account and other types must not have one', () => {
    expect(code(mutate((j) => { const t = j.data.transactions[0]; t.type = 'transfer'; t.toAccountId = t.accountId; }))).toBe('row');
    expect(code(mutate((j) => { const t = j.data.transactions[0]; t.type = 'expense'; t.toAccountId = j.data.accounts[1].id; }))).toBe('row');
  });
  it('turns an unknown category into "uncategorised" instead of failing', () => {
    const r = parseBackup(mutate((j) => { j.data.transactions[0].categoryId = 'gone'; })); expect(r.data.transactions[0].categoryId).toBeNull();
  });
  it('replaces non-UUID ids consistently so references still match', () => {
    const j = JSON.parse(file(demo())); const map = (id: string) => `old-${id.slice(0, 8)}`;
    for (const k of Object.keys(j.data)) for (const r of j.data[k]) { r.id = map(r.id); for (const f of ['accountId', 'toAccountId', 'categoryId', 'debtId', 'goalId']) if (r[f]) r[f] = map(r[f]); }
    const r = parseBackup(JSON.stringify(j)); expect(r.remappedIds).toBe(true);
    expect(r.data.transactions.every((t) => /^[0-9a-f-]{36}$/.test(t.id))).toBe(true);
    expect(totalBalance(r.data)).toBe(totalBalance(demo()));
    expect(r.data.debtPayments.every((p) => r.data.debts.some((d) => d.id === p.debtId))).toBe(true);
  });
  it('drops unknown fields and cannot smuggle a user_id or prototype keys', () => {
    const r = parseBackup(mutate((j) => { Object.assign(j.data.transactions[0], { userId: 'x', user_id: 'x', __proto__: { admin: true }, constructor: 'x' }); }));
    expect(Object.keys(r.data.transactions[0])).not.toContain('userId'); expect(Object.keys(r.data.transactions[0])).not.toContain('user_id'); expect(({} as any).admin).toBeUndefined();
  });
  it('two budgets for one category are refused (the database allows one)', () => {
    expect(code(mutate((j) => { j.data.budgets.push({ ...j.data.budgets[0], id: 'b2' }); }))).toBe('row');
  });
  it('refuses an absurd row count', () => { const j = JSON.parse(file(demo())); j.data.transactions = new Array(100001).fill(0); expect(code(JSON.stringify(j))).toBe('tooLarge'); });
});
