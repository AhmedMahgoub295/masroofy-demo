'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { emptyData, type AppData, type Category, type Recurring, type TableKey, type Transaction } from '../types';
import { useAuth } from '../auth/provider';
import { uid } from '../id';
import { todayISO, monthKey } from '../finance/dates';
import { dueOccurrences } from '../finance/recurring';
import { canAddTransaction } from '../plans';
import { defaultStructure, buildDemoData } from './demo';
import { useI18n } from '../i18n';

export class LimitError extends Error { constructor() { super('limit'); } }
type Row<K extends TableKey> = AppData[K][number];

interface StoreCtx {
  data: AppData; loading: boolean; error: string | null; reload(): void; today: string;
  txCountThisMonth: number;
  upsert<K extends TableKey>(table: K, row: Row<K>): Promise<void>;
  remove(table: TableKey, id: string): Promise<void>;
  addTransaction(t: Omit<Transaction, 'id' | 'createdAt'>): Promise<Transaction>;
  duplicateTransaction(id: string): Promise<void>;
  replaceAll(d: AppData): Promise<void>;
  clearAll(): Promise<void>;
  loadSample(): Promise<void>;
}
const Ctx = createContext<StoreCtx | null>(null);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { repo, profile } = useAuth();
  const { lang } = useI18n();
  const [data, setData] = useState<AppData>(emptyData());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef(data); ref.current = data;
  const [tick, setTick] = useState(0);
  const today = todayISO();

  useEffect(() => {
    if (!repo) return;
    let off = false;
    setLoading(true); setError(null);
    (async () => {
      let d = await repo.load();
      if (!d.accounts.length && !d.categories.length) { // first run or trigger-less database: create defaults
        const s = defaultStructure();
        await repo.upsert('accounts', s.accounts); await repo.upsert('categories', s.categories);
        d = { ...d, ...s };
      }
      // materialise recurring transactions that came due
      const newTx: Transaction[] = []; const rules: Recurring[] = [];
      for (const r of d.recurring) {
        const res = dueOccurrences(r, todayISO(), uid, new Date().toISOString());
        if (res.transactions.length) { newTx.push(...res.transactions); rules.push(res.rule); }
      }
      if (newTx.length) {
        await repo.upsert('transactions', newTx); await repo.upsert('recurring', rules);
        d = { ...d, transactions: [...d.transactions, ...newTx], recurring: d.recurring.map((x) => rules.find((y) => y.id === x.id) ?? x) };
      }
      if (!off) { setData(d); setLoading(false); }
    })().catch((e) => { if (!off) { setError(e instanceof Error ? e.message : 'error'); setLoading(false); } });
    return () => { off = true; };
  }, [repo, tick]);

  const upsert = useCallback(async <K extends TableKey>(table: K, row: Row<K>) => {
    if (!repo) return;
    const prev = ref.current;
    const list = prev[table] as { id: string }[];
    const exists = list.some((x) => x.id === (row as { id: string }).id);
    const next = exists ? list.map((x) => (x.id === (row as { id: string }).id ? row : x)) : [...list, row];
    setData({ ...prev, [table]: next } as AppData);
    try { await repo.upsert(table, [row] as AppData[K]); } catch (e) { setData(prev); throw e; }
  }, [repo]);

  const remove = useCallback(async (table: TableKey, id: string) => {
    if (!repo) return;
    const prev = ref.current;
    let next: AppData = { ...prev, [table]: (prev[table] as { id: string }[]).filter((x) => x.id !== id) } as AppData;
    const cascades: [TableKey, string[]][] = [];
    if (table === 'debts') { const ids = prev.debtPayments.filter((p) => p.debtId === id).map((p) => p.id); next = { ...next, debtPayments: next.debtPayments.filter((p) => !ids.includes(p.id)) }; cascades.push(['debtPayments', ids]); }
    if (table === 'goals') { const ids = prev.contributions.filter((p) => p.goalId === id).map((p) => p.id); next = { ...next, contributions: next.contributions.filter((p) => !ids.includes(p.id)) }; cascades.push(['contributions', ids]); }
    let reassigned: Transaction[] = [];
    if (table === 'categories') {
      reassigned = prev.transactions.filter((t) => t.categoryId === id).map((t) => ({ ...t, categoryId: null }));
      const bIds = prev.budgets.filter((b) => b.categoryId === id).map((b) => b.id);
      next = { ...next, transactions: next.transactions.map((t) => (t.categoryId === id ? { ...t, categoryId: null } : t)), budgets: next.budgets.filter((b) => !bIds.includes(b.id)) };
      cascades.push(['budgets', bIds]);
    }
    setData(next);
    try {
      for (const [k, ids] of cascades) await repo.remove(k, ids);
      if (reassigned.length) await repo.upsert('transactions', reassigned);
      await repo.remove(table, [id]);
    } catch (e) { setData(prev); throw e; }
  }, [repo]);

  const txCountThisMonth = useMemo(() => data.transactions.filter((t) => monthKey(t.date) === monthKey(today)).length, [data.transactions, today]);

  const addTransaction: StoreCtx['addTransaction'] = async (t) => {
    if (!profile) throw new Error('no profile');
    if (!canAddTransaction(profile.plan, ref.current.transactions.filter((x) => monthKey(x.date) === monthKey(t.date)).length)) throw new LimitError();
    const row: Transaction = { ...t, id: uid(), createdAt: new Date().toISOString() };
    await upsert('transactions', row);
    return row;
  };
  const duplicateTransaction = async (id: string) => {
    const src = ref.current.transactions.find((t) => t.id === id);
    if (src) await addTransaction({ ...src, recurringId: null, date: todayISO() });
  };
  const replaceAll: StoreCtx['replaceAll'] = async (d) => { if (!repo) return; await repo.replaceAll(d); setData(d); };
  const clearAll = async () => { const keep = { ...emptyData(), accounts: ref.current.accounts.map((a) => ({ ...a, openingBalance: 0 })), categories: ref.current.categories }; await replaceAll(keep); };
  const loadSample = async () => {
    const demo = buildDemoData(todayISO(), lang);
    const cur = ref.current;
    // keep the user's own accounts/categories; remap the sample onto them by key
    const catByKey = (k?: string) => cur.categories.find((c) => c.key === k)?.id ?? null;
    const keyOfDemo = new Map(demo.categories.map((c) => [c.id, c.key]));
    const accMap = new Map(demo.accounts.map((a, i) => [a.id, cur.accounts.find((x) => x.key === a.key)?.id ?? cur.accounts[i % cur.accounts.length].id]));
    const mapCat = (id: string | null) => (id ? catByKey(keyOfDemo.get(id)) : null);
    const mapAcc = (id: string | null) => (id ? accMap.get(id) ?? null : null);
    const merged: AppData = {
      ...cur,
      transactions: [...cur.transactions, ...demo.transactions.map((t) => ({ ...t, categoryId: mapCat(t.categoryId), accountId: mapAcc(t.accountId)! }))],
      budgets: [...cur.budgets, ...demo.budgets.map((b) => ({ ...b, categoryId: mapCat(b.categoryId) })).filter((b) => !cur.budgets.some((x) => x.categoryId === b.categoryId))],
      debts: [...cur.debts, ...demo.debts], debtPayments: [...cur.debtPayments, ...demo.debtPayments.map((p) => ({ ...p, accountId: mapAcc(p.accountId) }))],
      goals: [...cur.goals, ...demo.goals], contributions: [...cur.contributions, ...demo.contributions.map((c) => ({ ...c, accountId: mapAcc(c.accountId) }))],
      recurring: [...cur.recurring, ...demo.recurring.map((r) => ({ ...r, categoryId: mapCat(r.categoryId), accountId: mapAcc(r.accountId)! }))],
    };
    await replaceAll(merged);
  };

  const value: StoreCtx = {
    data, loading, error, reload: () => setTick((x) => x + 1), today, txCountThisMonth,
    upsert, remove, addTransaction, duplicateTransaction, replaceAll, clearAll, loadSample,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useStore() { const c = useContext(Ctx); if (!c) throw new Error('useStore outside provider'); return c; }

export function useLookups() {
  const { data } = useStore();
  const { t } = useI18n();
  return useMemo(() => {
    const cats = new Map<string, Category>(data.categories.map((c) => [c.id, c]));
    const accs = new Map(data.accounts.map((a) => [a.id, a]));
    return {
      cats, accs,
      catName: (id: string | null) => { const c = id ? cats.get(id) : undefined; return c?.name ?? (c?.key ? t(`cat.${c.key}` as never) : t('cat.uncategorized')); },
      accName: (id: string | null | undefined) => { const a = id ? accs.get(id) : undefined; return a?.name ?? (a?.key ? t(`acc.${a.key}` as never) : '—'); },
    };
  }, [data.categories, data.accounts, t]);
}
