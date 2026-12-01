import { emptyData, type AppData, type Profile, type TableKey } from './types';
import { uid } from './id';

/** Full-data JSON backup: the user's own copy of everything they entered. Works the same in local and Supabase mode. */
export const BACKUP_VERSION = 2;
export type BackupCounts = Record<TableKey, number>;
export class BackupError extends Error {
  constructor(public code: 'json' | 'format' | 'version' | 'tooLarge' | 'row', public detail = '') { super(`${code}${detail ? `: ${detail}` : ''}`); }
}

export function countRows(d: AppData): BackupCounts {
  return Object.fromEntries((Object.keys(emptyData()) as TableKey[]).map((k) => [k, d[k].length])) as BackupCounts;
}

export function createBackup(data: AppData, settings?: Pick<Profile, 'currency' | 'language' | 'theme' | 'weekStart'>, now = new Date()) {
  return { app: 'masroofy', version: BACKUP_VERSION, exportedAt: now.toISOString(), settings, counts: countRows(data), data };
}

const MAX_ROWS = 100_000; const MAX_TEXT = 2_000; const MAX_RECEIPT = 700_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Parse and validate a backup file. Never trusts the file: every row is rebuilt from known fields, types and references are
 *  checked, and ids that are not UUIDs (older backups) are replaced consistently so the data also loads into Postgres. */
export function parseBackup(text: string): { data: AppData; counts: BackupCounts; remappedIds: boolean; settings?: Partial<Pick<Profile, 'currency' | 'language' | 'theme' | 'weekStart'>> } {
  let j: unknown;
  try { j = JSON.parse(text); } catch { throw new BackupError('json'); }
  if (!isObj(j) || j.app !== 'masroofy' || !isObj(j.data)) throw new BackupError('format');
  if (typeof j.version === 'number' && j.version > BACKUP_VERSION) throw new BackupError('version', String(j.version));
  const raw = j.data;
  for (const k of Object.keys(emptyData())) {
    const v = raw[k]; if (v !== undefined && !Array.isArray(v)) throw new BackupError('format', k);
    if (Array.isArray(v) && v.length > MAX_ROWS) throw new BackupError('tooLarge', k);
  }
  const rows = (k: TableKey): Obj[] => ((raw[k] as unknown[] | undefined) ?? []).map((r, i) => { if (!isObj(r)) throw new BackupError('row', `${k}[${i}]`); return r; });

  // ids: keep UUIDs, replace anything else; the same old id always maps to the same new one
  const idMap = new Map<string, string>(); let remapped = false;
  const mapId = (v: unknown, where: string): string => {
    if (typeof v !== 'string' || !v || v.length > 100) throw new BackupError('row', `${where}: id`);
    if (UUID.test(v)) return v.toLowerCase();
    remapped = true; let n = idMap.get(v); if (!n) { n = uid(); idMap.set(v, n); } return n;
  };
  const ctx = { at: '' };
  const bad = (field: string): never => { throw new BackupError('row', `${ctx.at}: ${field}`); };
  const str = (o: Obj, k: string, req = false, max = MAX_TEXT): string => { const v = o[k]; if (v == null || v === '') { if (req) bad(k); return ''; } if (typeof v !== 'string' || v.length > max) bad(k); return v as string; };
  const opt = (o: Obj, k: string): string | undefined => { const s = str(o, k); return s || undefined; };
  const money = (o: Obj, k: string, allowZero = false, allowNeg = false): number => { const v = o[k]; if (typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > 1e12 || (!allowNeg && v < 0) || (!allowZero && v <= 0)) bad(k); return round2(v as number); };
  const date = (o: Obj, k: string, req = true): string | null => { const v = o[k]; if (v == null || v === '') { if (req) bad(k); return null; } if (typeof v !== 'string' || !DATE.test(v) || Number.isNaN(Date.parse(v))) bad(k); return v as string; };
  const oneOf = <T extends string>(o: Obj, k: string, list: readonly T[]): T => { if (!list.includes(o[k] as T)) bad(k); return o[k] as T; };
  const created = (o: Obj) => (typeof o.createdAt === 'string' && !Number.isNaN(Date.parse(o.createdAt)) ? o.createdAt : new Date().toISOString());
  const ref = (v: unknown, set: Set<string>, req: boolean, field: string, name: string): string | null => {
    if (v == null || v === '') { if (req) bad(field); return null; }
    const id = typeof v === 'string' ? (UUID.test(v) ? v.toLowerCase() : idMap.get(v)) : undefined;
    if (!id || !set.has(id)) { if (req) bad(`${field} (unknown ${name})`); return null; }
    return id;
  };

  const out = emptyData();
  const methods = ['cash', 'card', 'bank', 'wallet'] as const;
  const each = <T,>(k: TableKey, fn: (o: Obj, id: string) => T): T[] => rows(k).map((o, i) => { ctx.at = `${k}[${i}]`; return fn(o, mapId(o.id, ctx.at)); });
  const ids = (list: { id: string }[]) => new Set(list.map((x) => x.id));
  const unique = (list: { id: string }[], k: string) => { if (ids(list).size !== list.length) throw new BackupError('row', `${k}: duplicate id`); };

  out.accounts = each('accounts', (o, id) => ({ id, key: opt(o, 'key'), name: opt(o, 'name'), type: oneOf(o, 'type', ['cash', 'bank', 'card', 'wallet'] as const), openingBalance: o.openingBalance == null ? 0 : money(o, 'openingBalance', true, true) }));
  out.categories = each('categories', (o, id) => ({ id, key: opt(o, 'key'), name: opt(o, 'name'), kind: oneOf(o, 'kind', ['income', 'expense'] as const), icon: str(o, 'icon') || 'circle-dollar-sign', color: /^#[0-9a-f]{3,8}$/i.test(str(o, 'color')) ? (o.color as string) : '#64748B' }));
  unique(out.accounts, 'accounts'); unique(out.categories, 'categories');
  const accIds = ids(out.accounts); const catIds = ids(out.categories);
  out.transactions = each('transactions', (o, id) => {
    const type = oneOf(o, 'type', ['income', 'expense', 'transfer'] as const);
    const accountId = ref(o.accountId, accIds, true, 'accountId', 'account')!; const toAccountId = ref(o.toAccountId, accIds, type === 'transfer', 'toAccountId', 'account');
    if (type !== 'transfer' && toAccountId) bad('toAccountId'); if (type === 'transfer' && toAccountId === accountId) bad('toAccountId');
    const receipt = typeof o.receipt === 'string' && o.receipt.startsWith('data:image/') && o.receipt.length <= MAX_RECEIPT ? o.receipt : null;
    return { id, type, amount: money(o, 'amount'), categoryId: ref(o.categoryId, catIds, false, 'categoryId', 'category'), accountId, toAccountId, date: date(o, 'date')!, method: o.method == null ? 'cash' : oneOf(o, 'method', methods), description: str(o, 'description'), notes: opt(o, 'notes'), receipt, recurringId: null, createdAt: created(o) };
  });
  out.budgets = each('budgets', (o, id) => ({ id, categoryId: ref(o.categoryId, catIds, false, 'categoryId', 'category'), amount: money(o, 'amount'), alertAt: Number.isInteger(o.alertAt) && (o.alertAt as number) >= 1 && (o.alertAt as number) <= 100 ? (o.alertAt as number) : 80 }));
  const seenScope = new Set<string | null>(); for (const b of out.budgets) { if (seenScope.has(b.categoryId)) throw new BackupError('row', 'budgets: two budgets for the same category'); seenScope.add(b.categoryId); }
  out.debts = each('debts', (o, id) => ({ id, direction: oneOf(o, 'direction', ['receivable', 'payable'] as const), party: str(o, 'party', true, 200), amount: money(o, 'amount'), date: date(o, 'date')!, dueDate: date(o, 'dueDate', false), notes: str(o, 'notes'), createdAt: created(o) }));
  const debtIds = ids(out.debts);
  out.debtPayments = each('debtPayments', (o, id) => ({ id, debtId: ref(o.debtId, debtIds, true, 'debtId', 'debt')!, amount: money(o, 'amount'), date: date(o, 'date')!, accountId: ref(o.accountId, accIds, false, 'accountId', 'account'), note: str(o, 'note') }));
  out.goals = each('goals', (o, id) => ({ id, name: str(o, 'name', true, 200), target: money(o, 'target'), targetDate: date(o, 'targetDate', false), icon: str(o, 'icon') || 'piggy-bank', color: /^#[0-9a-f]{3,8}$/i.test(str(o, 'color')) ? (o.color as string) : '#16A085', createdAt: created(o) }));
  const goalIds = ids(out.goals);
  out.contributions = each('contributions', (o, id) => ({ id, goalId: ref(o.goalId, goalIds, true, 'goalId', 'goal')!, amount: money(o, 'amount'), date: date(o, 'date')!, accountId: ref(o.accountId, accIds, false, 'accountId', 'account'), note: str(o, 'note') }));
  out.recurring = each('recurring', (o, id) => ({ id, type: oneOf(o, 'type', ['income', 'expense'] as const), amount: money(o, 'amount'), categoryId: ref(o.categoryId, catIds, false, 'categoryId', 'category'), accountId: ref(o.accountId, accIds, true, 'accountId', 'account')!, method: o.method == null ? 'cash' : oneOf(o, 'method', methods), description: str(o, 'description'), frequency: oneOf(o, 'frequency', ['weekly', 'monthly', 'yearly'] as const), startDate: date(o, 'startDate')!, nextDate: date(o, 'nextDate')!, endDate: date(o, 'endDate', false), active: o.active !== false }));
  for (const k of ['transactions', 'debts', 'debtPayments', 'goals', 'contributions', 'recurring', 'budgets'] as const) unique(out[k], k);

  const s: Obj = isObj(j.settings) ? j.settings : {};
  const settings: Partial<Pick<Profile, 'currency' | 'language' | 'theme' | 'weekStart'>> = {};
  if (typeof s.currency === 'string' && /^[A-Z]{3}$/.test(s.currency)) settings.currency = s.currency;
  if (s.language === 'ar' || s.language === 'en') settings.language = s.language;
  if (s.theme === 'light' || s.theme === 'dark' || s.theme === 'system') settings.theme = s.theme;
  if (typeof s.weekStart === 'number' && Number.isInteger(s.weekStart) && s.weekStart >= 0 && s.weekStart <= 6) settings.weekStart = s.weekStart;
  return { data: out, counts: countRows(out), remappedIds: remapped, settings };
}
