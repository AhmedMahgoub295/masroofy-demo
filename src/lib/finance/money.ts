/** Money helpers. All sums go through integer cents so 0.1 + 0.2 === 0.3. */
export const toCents = (n: number) => Math.round(n * 100 + Math.sign(n) * 1e-7);
export const fromCents = (c: number) => c / 100;
export const round2 = (n: number) => fromCents(toCents(n));
export const sum = (nums: Iterable<number>) => { let c = 0; for (const n of nums) c += toCents(n); return fromCents(c); };

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
/** Parses user-typed amounts: Arabic-Indic digits, Arabic decimal/thousand separators, commas. Returns null if invalid. */
export function parseAmount(input: string): number | null {
  if (!input) return null;
  let s = input.trim()
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
    .replace(/٫/g, '.').replace(/[٬،\s]/g, '').replace(/,/g, '');
  if (!/^\d*\.?\d+$|^\d+\.$/.test(s)) return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return round2(n);
}
