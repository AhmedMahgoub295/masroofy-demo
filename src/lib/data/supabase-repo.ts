import type { SupabaseClient } from '@supabase/supabase-js';
import { emptyData, type AppData, type Profile, type TableKey } from '../types';
import { SUPABASE_TABLES, type Repository } from './repository';

export const toSnake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
export const toCamel = (s: string) => s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
export const mapKeys = (o: Record<string, unknown>, fn: (k: string) => string) => Object.fromEntries(Object.entries(o).map(([k, v]) => [fn(k), v]));

/** numeric(14,2) columns arrive as strings from PostgREST. */
const NUMERIC = new Set(['amount', 'openingBalance', 'target', 'alertAt']);
export function fromRow<T>(row: Record<string, unknown>): T {
  const o = mapKeys(row, toCamel);
  delete o.userId; delete o.updatedAt;
  for (const k of Object.keys(o)) if (NUMERIC.has(k) && o[k] != null) o[k] = Number(o[k]);
  return o as T;
}
export const toRow = (obj: object, userId: string) => ({ ...mapKeys(obj as Record<string, unknown>, toSnake), user_id: userId });

/** Postgres repository. Every query is scoped by RLS (auth.uid() = user_id); user_id is also set explicitly on writes. */
export class SupabaseRepository implements Repository {
  constructor(private sb: SupabaseClient, private userId: string) {}
  async load(): Promise<AppData> {
    const out = emptyData() as Record<TableKey, unknown[]>;
    await Promise.all((Object.keys(SUPABASE_TABLES) as TableKey[]).map(async (k) => {
      const { data, error } = await this.sb.from(SUPABASE_TABLES[k]).select('*').range(0, 9999);
      if (error) throw new Error(error.message);
      out[k] = (data ?? []).map((r) => fromRow(r));
    }));
    return out as unknown as AppData;
  }
  async upsert<K extends TableKey>(table: K, rows: AppData[K]) {
    if (!rows.length) return;
    const { error } = await this.sb.from(SUPABASE_TABLES[table]).upsert((rows as object[]).map((r) => toRow(r, this.userId)));
    if (error) throw new Error(error.message);
  }
  async remove(table: TableKey, ids: string[]) {
    if (!ids.length) return;
    const { error } = await this.sb.from(SUPABASE_TABLES[table]).delete().in('id', ids);
    if (error) throw new Error(error.message);
  }
  async replaceAll(data: AppData) {
    // delete children first, then parents, then insert parents first
    const order: TableKey[] = ['debtPayments', 'contributions', 'transactions', 'recurring', 'budgets', 'debts', 'goals', 'categories', 'accounts'];
    for (const k of order) { const { error } = await this.sb.from(SUPABASE_TABLES[k]).delete().eq('user_id', this.userId); if (error) throw new Error(error.message); }
    for (const k of [...order].reverse()) await this.upsert(k, data[k] as never);
  }
  async saveProfile(p: Profile) {
    const { error } = await this.sb.from('profiles').update({ full_name: p.name, currency: p.currency, language: p.language, theme: p.theme, week_start: p.weekStart }).eq('id', this.userId);
    if (error) throw new Error(error.message);
  }
}
