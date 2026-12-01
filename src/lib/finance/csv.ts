import type { Transaction } from '../types';

export function csvEscape(v: string | number): string {
  let s = String(v ?? '');
  // Neutralise spreadsheet formula injection.
  if (/^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s))) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export const toCSV = (header: string[], rows: (string | number)[][]) =>
  [header, ...rows].map((r) => r.map(csvEscape).join(',')).join('\r\n');

export interface CsvLabels { cols: string[]; type: (t: Transaction['type']) => string; cat: (id: string | null) => string; acc: (id: string) => string; method: (m: string) => string }
export function transactionsCSV(txs: Transaction[], L: CsvLabels): string {
  const rows = [...txs].sort((a, b) => b.date.localeCompare(a.date)).map((t) => [
    t.date, L.type(t.type), t.amount.toFixed(2), t.type === 'transfer' ? '' : L.cat(t.categoryId), L.acc(t.accountId), L.method(t.method), t.description, t.notes ?? '',
  ]);
  return toCSV(L.cols, rows);
}
/** UTF-8 BOM so Excel opens Arabic text correctly. */
export const withBOM = (s: string) => '\uFEFF' + s;
