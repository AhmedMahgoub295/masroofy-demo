'use client';
import { useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth/provider';
import { useLookups, useStore } from '@/lib/data/store';
import { AreaChart, BarChart } from '@/components/charts';
import { Button, EmptyState, ErrorState, LockCard, PageHeader, PageLoading, Progress, Segmented, SectionTitle, cx } from '@/components/ui';
import { IconBubble } from '@/components/ui/icons';
import { compareCategories, categoryTotals, monthlySeries, savingsGrowth, totals } from '@/lib/finance/calc';
import { addMonthKey, monthEnd, monthKey, monthStart } from '@/lib/finance/dates';
import { toCSV, withBOM } from '@/lib/finance/csv';
import { hasFeature } from '@/lib/plans';
import { download } from '@/lib/download';
import { BarChart3 } from 'lucide-react';
import { sum } from '@/lib/finance/money';

export default function ReportsPage() {
  const { t, fmt } = useI18n(); const { profile } = useAuth(); const router = useRouter();
  const { data, loading, error, reload, today } = useStore(); const { cats, catName } = useLookups();
  const [n, setN] = useState<'3' | '6' | '12'>('6');
  if (loading) return <PageLoading />;
  if (error) return <ErrorState message={t('c.error')} onRetry={reload} />;
  const adv = hasFeature(profile!.plan, 'advancedAnalytics'); const pdf = hasFeature(profile!.plan, 'pdfExport');
  const cur = monthKey(today); const N = Number(n);
  const series = monthlySeries(data.transactions, cur, N);
  const range = { from: monthStart(series[0].key), to: monthEnd(cur) };
  const tot = totals(data.transactions, range); const byCat = categoryTotals(data.transactions, 'expense', range);
  const prevRange = { from: monthStart(addMonthKey(cur, -1)), to: monthEnd(addMonthKey(cur, -1)) }; const curRange = { from: monthStart(cur), to: monthEnd(cur) };
  const cmp = compareCategories(data.transactions, curRange, prevRange);
  let run = 0; const cash = series.map((p) => (run = Math.round((run + p.net) * 100) / 100));
  const growth = savingsGrowth(data.contributions, cur, N);
  const rate = tot.income > 0 ? (tot.net / tot.income) * 100 : 0; const avg = sum(series.map((p) => p.expense)) / N;
  const empty = data.transactions.length === 0;
  const csv = () => download(`masroofy-report-${today}.csv`, withBOM(toCSV([t('r.newMonth'), t('t.income'), t('t.expense'), t('c.net')], series.map((p) => [p.key, p.income.toFixed(2), p.expense.toFixed(2), p.net.toFixed(2)]))));
  const up = () => router.push('/app/settings#plan');
  return (
    <div>
      <PageHeader title={t('r.title')} sub={`${fmt.month(series[0].key)} – ${fmt.month(cur)}`} actions={<>
        <Segmented size="sm" value={n} onChange={setN} options={(['3', '6', '12'] as const).map((k) => ({ value: k, label: `${fmt.num(Number(k))} ${t('r.months')}` }))} />
        <Button variant="outline" size="sm" icon={<Download className="size-4" />} onClick={csv} disabled={empty}>{t('r.exportCsv')}</Button>
        <Button variant="outline" size="sm" icon={<FileText className="size-4" />} onClick={() => (pdf ? window.print() : up())} disabled={empty}>{t('r.exportPdf')}</Button></>} />
      <div className="print-only mb-4 text-sm">{t('r.generated')} · {fmt.date(today)}</div>
      {empty ? <div className="card"><EmptyState icon={<BarChart3 className="size-8" />} title={t('r.empty')} sub={t('r.emptySub')} /></div> : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <K l={t('d.income')} v={fmt.money(tot.income)} c="text-accent" /><K l={t('d.expenses')} v={fmt.money(tot.expense)} /><K l={t('r.savingsRate')} v={fmt.pct(rate)} c={rate < 0 ? 'text-danger' : 'text-accent'} /><K l={t('r.avgSpend')} v={fmt.money(avg)} />
          </div>
          <section className="card p-5"><SectionTitle>{t('r.monthly')}</SectionTitle><BarChart points={series.map((p) => ({ key: p.key, income: p.income, expense: p.expense, label: fmt.monthShort(p.key) }))} /></section>
          <section className="card p-5"><SectionTitle>{t('r.byCategory')}</SectionTitle>
            {byCat.length === 0 ? <p className="py-6 text-center text-sm text-muted">{t('d.noSpend')}</p> : <ul className="space-y-3.5">{byCat.map((c) => { const k = c.categoryId ? cats.get(c.categoryId) : undefined; return (
              <li key={String(c.categoryId)} className="flex items-center gap-3"><IconBubble name={k?.icon ?? 'circle-dollar-sign'} color={k?.color ?? '#64748B'} size="sm" /><div className="min-w-0 flex-1"><div className="mb-1 flex justify-between text-[13px]"><span className="truncate font-semibold">{catName(c.categoryId)}</span><span className="num font-bold">{fmt.money(c.total)} <span className="font-normal text-muted">· {fmt.pct(c.pct)}</span></span></div><Progress pct={c.pct} height="h-1.5" /></div></li>); })}</ul>}
          </section>
          {!adv ? <LockCard title={t('r.locked')} sub={t('r.lockedSub')} onUpgrade={up} /> : (
            <>
              <div className="grid gap-5 lg:grid-cols-2">
                <section className="card p-5"><SectionTitle>{t('r.cashflow')}</SectionTitle><p className="mb-3 text-xs text-muted">{t('r.cumNet')}: <b className={cx('num', cash[cash.length - 1] < 0 ? 'text-danger' : 'text-accent')}>{fmt.money(cash[cash.length - 1])}</b></p><AreaChart values={cash} labels={series.map((p) => fmt.monthShort(p.key))} format={fmt.money} /></section>
                <section className="card p-5"><SectionTitle>{t('r.savingsGrowth')}</SectionTitle><p className="mb-3 text-xs text-muted">{t('g.saved')}: <b className="num text-accent">{fmt.money(growth[growth.length - 1].total)}</b></p><AreaChart color="#3B82F6" values={growth.map((g) => g.total)} labels={growth.map((g) => fmt.monthShort(g.key))} format={fmt.money} /></section>
              </div>
              <section className="card p-5"><SectionTitle>{t('r.compare')} · {fmt.month(cur)}</SectionTitle>
                <div className="overflow-x-auto"><table className="w-full min-w-[460px] text-sm"><thead><tr className="text-xs text-muted"><th className="pb-2 text-start font-semibold" /><th className="pb-2 text-end font-semibold">{t('r.current')}</th><th className="pb-2 text-end font-semibold">{t('r.previous')}</th><th className="pb-2 text-end font-semibold">{t('r.change')}</th></tr></thead>
                  <tbody className="divide-y divide-line/70">{cmp.map((r) => <tr key={String(r.categoryId)}><td className="py-2.5 font-semibold">{catName(r.categoryId)}</td><td className="num py-2.5 text-end">{fmt.money(r.current)}</td><td className="num py-2.5 text-end text-muted">{fmt.money(r.previous)}</td><td className={cx('num py-2.5 text-end font-bold', r.delta > 0 ? 'text-danger' : 'text-accent')}>{r.changePct === null ? t('r.noPrev') : `${r.delta > 0 ? '+' : ''}${fmt.pct(r.changePct)}`}</td></tr>)}</tbody></table></div></section>
              <section className="card p-5"><SectionTitle>{t('r.topCats')}</SectionTitle><ol className="space-y-2">{byCat.slice(0, 5).map((c, i) => <li key={String(c.categoryId)} className="flex items-center gap-3 text-sm"><span className="num flex size-7 items-center justify-center rounded-full bg-sunk text-xs font-extrabold">{fmt.num(i + 1)}</span><span className="flex-1 font-semibold">{catName(c.categoryId)}</span><b className="num">{fmt.money(c.total)}</b></li>)}</ol></section>
            </>)}
        </div>)}
    </div>
  );
}
const K = ({ l, v, c }: { l: string; v: string; c?: string }) => <div className="card p-4"><p className="text-xs font-semibold text-muted">{l}</p><p className={cx('num mt-1 text-lg font-extrabold', c)}>{v}</p></div>;
