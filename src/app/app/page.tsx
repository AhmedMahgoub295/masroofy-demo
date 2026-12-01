'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowDownLeft, ArrowUpRight, ArrowLeftRight, HandCoins, PiggyBank, Receipt, Wallet2, CreditCard, TrendingUp } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth/provider';
import { useLookups, useStore } from '@/lib/data/store';
import { periodRange } from '@/lib/finance/period';
import { budgetStatus, categoryTotals, debtSummary, periodSeries, totalBalance, totalSavings, totals } from '@/lib/finance/calc';
import { monthKey } from '@/lib/finance/dates';
import { BarChart, Donut } from '@/components/charts';
import { Badge, Button, EmptyState, ErrorState, Input, PageHeader, PageLoading, Progress, SectionTitle, Segmented, cx } from '@/components/ui';
import { useDialogs } from '@/components/features/dialogs';
import { TxRow } from '@/components/features/bits';
import type { DateRange, PeriodKind } from '@/lib/types';
import { diffDays } from '@/lib/finance/dates';

export default function Dashboard() {
  const { t, fmt } = useI18n(); const { profile } = useAuth(); const { data, loading, error, reload, today } = useStore(); const { catName, cats } = useLookups(); const { open } = useDialogs();
  const [kind, setKind] = useState<PeriodKind>('month');
  const [custom, setCustom] = useState<DateRange>({ from: today.slice(0, 8) + '01', to: today });
  const range = periodRange(kind, today, profile!.weekStart, custom);
  const m = useMemo(() => {
    const inc = totals(data.transactions, range);
    const cat = categoryTotals(data.transactions, 'expense', range);
    const series = periodSeries(data.transactions, range);
    const debts = debtSummary(data.debts, data.debtPayments, today);
    const overall = data.budgets.find((b) => b.categoryId === null);
    const bs = overall ? budgetStatus(overall, data.transactions, monthKey(today)) : null;
    const due = debts.views.filter((v) => v.status !== 'settled' && v.debt.dueDate && diffDays(today, v.debt.dueDate) <= 14).sort((a, b) => a.debt.dueDate!.localeCompare(b.debt.dueDate!)).slice(0, 3);
    return { inc, cat, series, debts, bs, due, balance: totalBalance(data), savings: totalSavings(data.contributions) };
  }, [data, kind, custom.from, custom.to, today]); // eslint-disable-line
  if (loading) return <PageLoading />;
  if (error) return <ErrorState message={t('c.error')} onRetry={reload} />;
  const recent = [...data.transactions].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 6);
  const first = (profile!.name || '').split(' ')[0];
  const empty = data.transactions.length === 0;
  const slices = m.cat.slice(0, 6).map((c) => ({ key: String(c.categoryId), label: catName(c.categoryId), value: c.total, color: (c.categoryId && cats.get(c.categoryId)?.color) || '#64748B' }));
  const lg = (m.cat.length > 6 ? [...slices, { key: 'rest', label: t('cat.other_expense'), value: m.cat.slice(6).reduce((a, b) => a + b.total, 0), color: '#94A3B8' }] : slices);
  const quick = [
    { label: t('t.income'), icon: ArrowDownLeft, tone: 'bg-accent/10 text-accent', run: () => open({ kind: 'tx', type: 'income' }) },
    { label: t('t.expense'), icon: ArrowUpRight, tone: 'bg-danger/10 text-danger', run: () => open({ kind: 'tx', type: 'expense' }) },
    { label: t('t.transfer'), icon: ArrowLeftRight, tone: 'bg-sunk text-ink', run: () => open({ kind: 'tx', type: 'transfer' }) },
    { label: t('nav.debts'), icon: HandCoins, tone: 'bg-warn/15 text-warn', run: () => open({ kind: 'debt' }) },
  ];
  return (
    <div className="space-y-6">
      <PageHeader title={`${t('d.greeting')}${first ? ` ${first}` : ''}`} sub={t('d.sub')} />
      <div className="flex flex-wrap items-center gap-3 animate-rise">
        <div className="-mx-4 max-w-[100vw] overflow-x-auto px-4 no-scrollbar md:mx-0 md:px-0">
          <Segmented value={kind} onChange={setKind} options={(['today', 'week', 'month', 'year', 'custom'] as const).map((k) => ({ value: k, label: t(`p.${k}`) }))} />
        </div>
        {kind === 'custom' && (
          <div className="flex items-center gap-2">
            <Input type="date" aria-label={t('c.from')} value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} className="h-10 w-40" />
            <span className="text-muted">→</span>
            <Input type="date" aria-label={t('c.to')} value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} className="h-10 w-40" />
          </div>
        )}
        <span className="text-xs text-muted">{kind === 'today' ? fmt.dateLong(today) : `${fmt.date(range.from)} – ${fmt.date(range.to)}`}</span>
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-5 [&>*]:min-w-0">
        <div className="relative overflow-hidden rounded-xl2 bg-navy p-6 text-white shadow-lift lg:col-span-2 dark:bg-gradient-to-br dark:from-navy-700 dark:to-navy" style={{ animation: 'rise .5s both' }}>
          <div className="pointer-events-none absolute -end-16 -top-16 size-56 rounded-full bg-emerald/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 start-10 size-48 rounded-full bg-white/5 blur-2xl" />
          <p className="relative text-sm font-semibold text-white/70">{t('d.balance')}</p>
          <p className="num relative mt-2 text-[2.1rem] font-extrabold leading-tight tracking-tight">{fmt.money(m.balance)}</p>
          <div className="relative mt-6 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 text-xs">
            <div><span className="text-white/60">{t('d.income')}</span><p className="num mt-0.5 text-sm font-bold text-emerald">+{fmt.money(m.inc.income)}</p></div>
            <div><span className="text-white/60">{t('d.expenses')}</span><p className="num mt-0.5 text-sm font-bold">−{fmt.money(m.inc.expense)}</p></div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 lg:col-span-3">
          <Stat icon={<TrendingUp className="size-5" />} tone="bg-accent/10 text-accent" label={t('d.income')} value={fmt.money(m.inc.income)} />
          <Stat icon={<Receipt className="size-5" />} tone="bg-danger/10 text-danger" label={t('d.expenses')} value={fmt.money(m.inc.expense)} />
          <Stat icon={<PiggyBank className="size-5" />} tone="bg-sky-500/10 text-sky-500" label={t('d.savings')} value={fmt.money(m.savings)} />
          <Stat icon={<CreditCard className="size-5" />} tone="bg-warn/15 text-warn" label={t('d.debts')} value={fmt.money(m.debts.payables.remaining)} sub={`${t('d.owedToYou')}: ${fmt.money(m.debts.receivables.remaining)}`} />
        </div>
      </div>

      <div className="grid grid-cols-4 gap-3 animate-rise" aria-label={t('d.quick')}>
        {quick.map((q) => (
          <button key={q.label} onClick={q.run} className="card flex flex-col items-center gap-2 px-2 py-3.5 text-[13px] font-bold transition hover:-translate-y-0.5 hover:shadow-lift active:scale-95 md:flex-row md:justify-center md:gap-3 md:py-4">
            <span className={cx('flex size-10 items-center justify-center rounded-xl', q.tone)}><q.icon className="size-5" /></span>{q.label}
          </button>
        ))}
      </div>

      {empty ? (
        <div className="card"><EmptyState icon={<Wallet2 className="size-8" />} title={t('d.emptyTitle')} sub={t('d.emptySub')} action={<Button variant="accent" onClick={() => open({ kind: 'tx' })}>{t('tx.add')}</Button>} /></div>
      ) : (
        <div className="grid min-w-0 gap-4 lg:grid-cols-5 [&>*]:min-w-0">
          <section className="card p-5 lg:col-span-3">
            <SectionTitle action={m.series.points.length === 7 && kind === 'today' ? <Badge>{t('d.trailing7')}</Badge> : undefined}>{t('d.incomeVsExpense')}</SectionTitle>
            <BarChart points={m.series.points.map((p) => ({ key: p.key, income: p.income, expense: p.expense, label: m.series.granularity === 'month' ? fmt.monthShort(p.key) : fmt.day(p.from) }))} />
          </section>
          <section className="card p-5 lg:col-span-2">
            <SectionTitle>{t('d.distribution')}</SectionTitle>
            {m.cat.length === 0 ? <p className="py-12 text-center text-sm text-muted">{t('d.noSpend')}</p> : (
              <div className="flex flex-col items-center gap-5 sm:flex-row lg:flex-col xl:flex-row">
                <Donut slices={lg} center={fmt.compact(m.inc.expense)} sub={t('d.expenses')} />
                <ul className="w-full flex-1 space-y-2.5">
                  {lg.map((s) => <li key={s.key} className="flex items-center gap-2.5 text-[13px]"><i className="size-2.5 shrink-0 rounded-full" style={{ background: s.color }} /><span className="flex-1 truncate">{s.label}</span><b className="num text-muted">{fmt.pct((s.value / m.inc.expense) * 100)}</b></li>)}
                </ul>
              </div>
            )}
          </section>
          <section className="card p-5 lg:col-span-2">
            <SectionTitle action={<Link href="/app/budgets" className="text-xs font-bold text-accent">{t('c.viewAll')}</Link>}>{t('d.budgetUse')}</SectionTitle>
            {m.bs ? (
              <div>
                <div className="mb-3 flex items-end justify-between"><span className="num text-3xl font-extrabold">{fmt.pct(m.bs.pct)}</span><Badge tone={m.bs.state === 'over' ? 'bad' : m.bs.state === 'warn' ? 'warn' : 'good'}>{t(`b.${m.bs.state}`)}</Badge></div>
                <Progress pct={m.bs.pct} tone={m.bs.state === 'over' ? 'danger' : m.bs.state === 'warn' ? 'warn' : 'accent'} height="h-3" />
                <p className="num mt-3 text-sm text-muted">{fmt.money(m.bs.spent)} {t('d.ofBudget')} {fmt.money(m.bs.budget.amount)} · {m.bs.remaining >= 0 ? `${fmt.money(m.bs.remaining)} ${t('d.left')}` : `${t('d.over')} ${fmt.money(-m.bs.remaining)}`}</p>
              </div>
            ) : <div className="py-6 text-center"><p className="mb-3 text-sm text-muted">{t('d.noBudget')}</p><Button size="sm" variant="soft" onClick={() => open({ kind: 'budget' })}>{t('d.setBudget')}</Button></div>}
            {m.due.length > 0 && <div className="mt-5 border-t border-line pt-4"><p className="mb-2 text-xs font-bold text-muted">{t('d.dueSoon')}</p>{m.due.map((v) => <div key={v.debt.id} className="flex justify-between py-1 text-[13px]"><span className="truncate">{v.debt.party}</span><span className={cx('num font-semibold', v.status === 'overdue' && 'text-danger')}>{fmt.money(v.remaining)} · {fmt.dateShort(v.debt.dueDate!)}</span></div>)}</div>}
          </section>
          <section className="card p-5 lg:col-span-3">
            <SectionTitle action={<Link href="/app/transactions" className="text-xs font-bold text-accent">{t('c.viewAll')}</Link>}>{t('d.recent')}</SectionTitle>
            <div className="divide-y divide-line/70">{recent.map((tx) => <TxRow key={tx.id} tx={tx} onClick={() => open({ kind: 'tx', edit: tx })} />)}</div>
          </section>
        </div>
      )}
    </div>
  );
}
function Stat({ icon, tone, label, value, sub }: { icon: React.ReactNode; tone: string; label: string; value: string; sub?: string }) {
  return (
    <div className="card flex flex-col justify-between p-4 transition hover:-translate-y-0.5 hover:shadow-lift md:p-5">
      <span className={cx('mb-3 flex size-10 items-center justify-center rounded-xl', tone)}>{icon}</span>
      <div><p className="text-xs font-semibold text-muted">{label}</p><p className="num mt-1 text-lg font-extrabold tracking-tight md:text-xl">{value}</p>{sub && <p className="num mt-0.5 text-[11px] text-muted">{sub}</p>}</div>
    </div>
  );
}
