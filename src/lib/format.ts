import type { ISODate, Lang } from './types';
import { parseISO } from './finance/dates';

export const CURRENCIES = ['EGP', 'SAR', 'USD', 'AED', 'EUR', 'GBP', 'KWD', 'QAR', 'BHD', 'OMR', 'JOD', 'MAD'] as const;
export const localeOf = (lang: Lang) => (lang === 'ar' ? 'ar-EG' : 'en-US');

export function makeFormatters(lang: Lang, currency: string) {
  const loc = localeOf(lang);
  const dec = (c: string) => (['KWD', 'BHD', 'OMR'].includes(c) ? 3 : 2);
  const num = new Intl.NumberFormat(loc, { maximumFractionDigits: 2 });
  const compact = new Intl.NumberFormat(loc, { notation: 'compact', maximumFractionDigits: 1 });
  const cur = new Intl.NumberFormat(loc, { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: dec(currency) });
  const curWhole = new Intl.NumberFormat(loc, { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const pct = new Intl.NumberFormat(loc, { maximumFractionDigits: 0 });
  const dUTC = (s: ISODate) => { const { y, m, d } = parseISO(s); return new Date(Date.UTC(y, m - 1, d)); };
  const df = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(loc, { ...o, timeZone: 'UTC' });
  const fDate = df({ day: 'numeric', month: 'short', year: 'numeric' });
  const fShort = df({ day: 'numeric', month: 'short' });
  const fLong = df({ weekday: 'long', day: 'numeric', month: 'long' });
  const fMonth = df({ month: 'long', year: 'numeric' });
  const fMonthShort = df({ month: 'short' });
  const fDay = df({ day: 'numeric' });
  return {
    lang, currency,
    num: (n: number) => num.format(n),
    compact: (n: number) => compact.format(n),
    money: (n: number) => cur.format(n),
    moneyWhole: (n: number) => curWhole.format(n),
    pct: (n: number) => `${pct.format(n)}${lang === 'ar' ? '٪' : '%'}`,
    date: (s: ISODate) => fDate.format(dUTC(s)),
    dateShort: (s: ISODate) => fShort.format(dUTC(s)),
    dateLong: (s: ISODate) => fLong.format(dUTC(s)),
    month: (key: string) => fMonth.format(dUTC(`${key}-01`)),
    monthShort: (key: string) => fMonthShort.format(dUTC(`${key}-01`)),
    day: (s: ISODate) => fDay.format(dUTC(s)),
    currencyName: (c: string) => { try { return new Intl.DisplayNames(loc, { type: 'currency' }).of(c) ?? c; } catch { return c; } },
  };
}
export type Fmt = ReturnType<typeof makeFormatters>;
