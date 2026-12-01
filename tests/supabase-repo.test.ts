// Integration test: the real SupabaseRepository + supabase-js against PostgREST + Postgres with the real migration.
// Skipped unless SB_TEST_URL is set (see supabase/tests/run.sh). PostgREST stands in for the Supabase API; JWTs are minted here.
import { createHmac, randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { SupabaseRepository } from '@/lib/data/supabase-repo';
import { buildDemoData } from '@/lib/data/demo';
import { emptyData, type AppData } from '@/lib/types';
import { totalBalance, totals } from '@/lib/finance/calc';

const URL_ = process.env.SB_TEST_URL; const SECRET = process.env.SB_TEST_JWT_SECRET ?? '';
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (sub: string, role = 'authenticated') => { const h = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, role, aud: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 })}`; return `${h}.${createHmac('sha256', SECRET).update(h).digest('base64url')}`; };
const client = (sub: string) => createClient(URL_!, jwt(sub, 'anon'), { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${jwt(sub)}` } } });
const todayISO = '2026-12-01';

describe.skipIf(!URL_)('SupabaseRepository against PostgREST + RLS', () => {
  const A = '00000000-0000-4000-8000-00000000000a'; const B = '00000000-0000-4000-8000-00000000000b'; // created by run.sh
  const repoA = () => new SupabaseRepository(client(A), A); const repoB = () => new SupabaseRepository(client(B), B);
  const bal = (d: AppData) => totalBalance(d);

  it('a new user starts with the default accounts and categories (sign-up trigger)', async () => {
    const d = await repoA().load();
    expect(d.accounts).toHaveLength(2); expect(d.categories).toHaveLength(13); expect(d.transactions).toHaveLength(0);
    expect(typeof d.accounts[0].openingBalance).toBe('number');
  });

  it('round-trips a full data set (all nine tables) and keeps the arithmetic identical', async () => {
    const before = await repoA().load();
    const demo = buildDemoData(todayISO, 'en');
    // map demo onto the user\'s own trigger-seeded accounts/categories is done by the app; here replace everything
    await repoA().replaceAll(demo);
    const after = await repoA().load();
    for (const k of Object.keys(emptyData()) as (keyof AppData)[]) expect(after[k].length, k).toBe(demo[k].length);
    expect(bal(after)).toBe(bal(demo));
    expect(totals(after.transactions)).toEqual(totals(demo.transactions));
    expect(before.accounts.length).toBe(2);
  });

  it('reads more than 1000 rows (PostgREST page cap) without silently truncating', async () => {
    const d = await repoA().load(); const acc = d.accounts[0].id;
    const many = Array.from({ length: 2300 }, (_, i) => ({ id: randomUUID(), type: 'expense' as const, amount: 1 + (i % 7), categoryId: null, accountId: acc, date: '2026-11-15', method: 'cash' as const, description: `bulk ${i}`, createdAt: new Date().toISOString() }));
    await repoA().upsert('transactions', many);
    const after = await repoA().load();
    expect(after.transactions.length).toBe(d.transactions.length + 2300);
  });

  it('user B cannot see, overwrite or delete user A\'s rows through the API', async () => {
    const a = await repoA().load();
    expect((await repoB().load()).transactions).toHaveLength(0);
    const victim = a.transactions[0];
    await expect(repoB().upsert('transactions', [{ ...victim, description: 'hacked' }])).rejects.toThrow();
    await repoB().remove('transactions', [victim.id]); // silently matches 0 rows under RLS
    const a2 = await repoA().load();
    expect(a2.transactions.find((t) => t.id === victim.id)?.description).toBe(victim.description);
  });

  it('B cannot attach a row to A\'s account', async () => {
    const a = await repoA().load(); const b = await repoB().load();
    const tx = { id: randomUUID(), type: 'expense' as const, amount: 5, categoryId: null, accountId: a.accounts[0].id, date: todayISO, method: 'cash' as const, description: 'x', createdAt: new Date().toISOString() };
    await expect(repoB().upsert('transactions', [tx])).rejects.toThrow(/foreign account/);
    expect(b.accounts.some((x) => x.id === a.accounts[0].id)).toBe(false);
  });

  it('a restore that fails part-way leaves the old data in place', async () => {
    const before = await repoA().load();
    const bad: AppData = { ...before, debts: [...before.debts, { id: randomUUID(), direction: 'payable', party: 'x', amount: -5, date: todayISO, dueDate: null, notes: '', createdAt: new Date().toISOString() }] };
    await expect(repoA().replaceAll(bad)).rejects.toThrow();
    const after = await repoA().load();
    expect(after.transactions.length).toBe(before.transactions.length); expect(after.accounts.length).toBe(before.accounts.length);
  });

  it('restoring a backup with different budgets does not trip the one-budget-per-category rule', async () => {
    const cur = await repoA().load();
    const cat = cur.categories[0].id;
    await repoA().replaceAll({ ...cur, budgets: [{ id: randomUUID(), categoryId: cat, amount: 100, alertAt: 80 }] });
    await repoA().replaceAll({ ...cur, budgets: [{ id: randomUUID(), categoryId: cat, amount: 250, alertAt: 90 }] });
    const after = await repoA().load();
    expect(after.budgets).toHaveLength(1); expect(after.budgets[0].amount).toBe(250);
  });

  it('profile settings save and cannot touch plan or role', async () => {
    const sb = client(A);
    await repoA().saveProfile({ id: A, name: 'Alice', email: '', currency: 'USD', language: 'en', theme: 'dark', plan: 'free', weekStart: 1 });
    const { data } = await sb.from('profiles').select('*').eq('id', A).single();
    expect(data).toMatchObject({ full_name: 'Alice', currency: 'USD', language: 'en', theme: 'dark', week_start: 1, plan: 'free', role: 'user' });
    const { error } = await sb.from('profiles').update({ plan: 'premium' }).eq('id', A);
    expect(error).not.toBeNull();
  });
});
