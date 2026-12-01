import type { AppData, Profile, TableKey } from '../types';

/** Persistence boundary. LocalRepository (browser storage) and SupabaseRepository (Postgres + RLS) implement it. */
export interface Repository {
  load(): Promise<AppData>;
  upsert<K extends TableKey>(table: K, rows: AppData[K]): Promise<void>;
  remove(table: TableKey, ids: string[]): Promise<void>;
  /** Replace everything (restore backup / clear). */
  replaceAll(data: AppData): Promise<void>;
  saveProfile(p: Profile): Promise<void>;
}

export const SUPABASE_TABLES: Record<TableKey, string> = {
  accounts: 'accounts', categories: 'categories', transactions: 'transactions', budgets: 'budgets', debts: 'debts',
  debtPayments: 'debt_payments', goals: 'savings_goals', contributions: 'goal_contributions', recurring: 'recurring_transactions',
};
