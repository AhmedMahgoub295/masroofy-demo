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

const PAGE = 1000;   // Supabase caps a single response at 1000 rows by default, so read in pages.
const CHUNK = 500;   // rows per write request
const chunks = <T,>(xs: T[], n: number): T[][] => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
/** Children before parents (deletes); reverse for inserts. */
const DELETE_ORDER: TableKey[] = ['debtPayments', 'contributions', 'transactions', 'recurring', 'budgets', 'debts', 'goals', 'categories', 'accounts'];

/** Postgres repository. Every query is scoped by RLS (auth.uid() = user_id); user_id is also set explicitly on writes. */
export class SupabaseRepository implements Repository {
  constructor(private sb: SupabaseClient, private userId: string) {}
  private async loadTable(k: TableKey): Promise<unknown[]> {
    const rows: unknown[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await this.sb.from(SUPABASE_TABLES[k]).select('*').order('id').range(from, from + PAGE - 1);
      if (error) throw new Error(error.message || error.code || JSON.stringify(error));
      const page = data ?? [];
      rows.push(...page.map((r) => fromRow(r)));
      if (page.length < PAGE) return rows;
    }
  }
  async load(): Promise<AppData> {
    const out = emptyData() as Record<TableKey, unknown[]>;
    await Promise.all((Object.keys(SUPABASE_TABLES) as TableKey[]).map(async (k) => { out[k] = await this.loadTable(k); }));
    return out as unknown as AppData;
  }
  async upsert<K extends TableKey>(table: K, rows: AppData[K]) {
    for (const part of chunks(rows as object[], CHUNK)) {
      // defaultToNull:false makes omitted fields use the column default instead of NULL (matters for NOT NULL columns with defaults).
      const { error } = await this.sb.from(SUPABASE_TABLES[table]).upsert(part.map((r) => toRow(r, this.userId)), { defaultToNull: false });
      if (error) throw new Error(error.message || error.code || JSON.stringify(error));
    }
  }
  async remove(table: TableKey, ids: string[]) {
    for (const part of chunks(ids, 100)) {
      const { error } = await this.sb.from(SUPABASE_TABLES[table]).delete().in('id', part);
      if (error) throw new Error(error.message || error.code || JSON.stringify(error));
    }
  }
  /** Safe replace: write the new rows first (parents before children), then delete what is no longer there. A failure part-way
   *  leaves the old data in place, never an empty account. */
  async replaceAll(data: AppData) {
    const existing = await this.load();
    const removedIds = (k: TableKey) => { const keep = new Set((data[k] as { id: string }[]).map((r) => r.id)); return (existing[k] as { id: string }[]).map((r) => r.id).filter((id) => !keep.has(id)); };
    await this.remove('budgets', removedIds('budgets')); // one budget per category is a unique index: free the slots before inserting
    for (const k of [...DELETE_ORDER].reverse()) await this.upsert(k, data[k] as never);
    for (const k of DELETE_ORDER) await this.remove(k, removedIds(k));
  }
  async saveProfile(p: Profile) {
    const { error } = await this.sb.from('profiles').update({ full_name: p.name, currency: p.currency, language: p.language, theme: p.theme, week_start: p.weekStart }).eq('id', this.userId);
    if (error) throw new Error(error.message || error.code || JSON.stringify(error));
  }
}
