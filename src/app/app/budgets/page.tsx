'use client';
import { useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Pencil, Plus, Trash2, Wallet } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth/provider';
import { useLookups, useStore } from '@/lib/data/store';
import { useDialogs } from '@/components/features/dialogs';
import { Badge, Button, EmptyState, ErrorState, IconButton, PageHeader, PageLoading, Progress, cx } from '@/components/ui';
import { IconBubble } from '@/components/ui/icons';
import { useToast } from '@/components/ui/toast';
import { budgetStatus, type BudgetStatus } from '@/lib/finance/calc';
import { addMonthKey, monthKey } from '@/lib/finance/dates';
import { canAddBudget } from '@/lib/plans';

export default function BudgetsPage() {
  const { t, fmt, isRtl } = useI18n(); const { profile } = useAuth(); const toast = useToast();
  const { data, loading, error, reload, remove, today } = useStore(); const { cats, catName } = useLookups(); const { open } = useDialogs();
  const [month, setMonth] = useState(monthKey(today));
  if (loading) return <PageLoading />;
  if (error) return <ErrorState message={t('c.error')} onRetry={reload} />;
  const all = data.budgets.map((b) => budgetStatus(b, data.transactions, month));
  const overall = all.find((s) => s.budget.categoryId === null); const perCat = all.filter((s) => s.budget.categoryId !== null).sort((a, b) => b.pct - a.pct);
  const alerts = all.filter((s) => s.state !== 'ok');
  const tone = (s: BudgetStatus) => (s.state === 'over' ? 'danger' : s.state === 'warn' ? 'warn' : 'accent') as 'danger' | 'warn' | 'accent';
  const name = (s: BudgetStatus) => (s.budget.categoryId ? catName(s.budget.categoryId) : t('b.overall'));
  const Prev = isRtl ? ChevronRight : ChevronLeft, Next = isRtl ? ChevronLeft : ChevronRight;
  const del = (id: string) => open({ kind: 'delete', message: t('c.deleteConfirm'), run: async () => { await remove('budgets', id); toast(t('c.deleted')); } });
  const addable = !profile || canAddBudget(profile.plan, data.budgets, null) || !!data.categories.length;
  return (
    <div>
      <PageHeader title={t('b.title')} actions={<><div className="flex items-center gap-1 rounded-xl bg-sunk p-1"><IconButton label="prev" onClick={() => setMonth(addMonthKey(month, -1))}><Prev className="size-4" /></IconButton><span className="min-w-28 text-center text-[13px] font-bold">{fmt.month(month)}</span><IconButton label="next" onClick={() => setMonth(addMonthKey(month, 1))}><Next className="size-4" /></IconButton></div>
        {addable && <Button variant="accent" size="sm" icon={<Plus className="size-4" />} onClick={() => open({ kind: 'budget' })}>{t('b.add')}</Button>}</>} />
      {data.budgets.length === 0 ? <div className="card"><EmptyState icon={<Wallet className="size-8" />} title={t('b.empty')} sub={t('b.emptySub')} action={<Button variant="accent" onClick={() => open({ kind: 'budget' })}>{t('b.add')}</Button>} /></div> : (
        <div className="space-y-5">
          {alerts.map((s) => <div key={s.budget.id} className={cx('flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold animate-rise', s.state === 'over' ? 'bg-danger/10 text-danger' : 'bg-warn/15 text-warn')}><AlertTriangle className="size-5 shrink-0" />{s.state === 'over' ? `${t('b.alertOver')} ${name(s)}: ${fmt.money(-s.remaining)}` : `${t('b.alertWarn')} ${name(s)} (${fmt.pct(s.pct)})`}</div>)}
          {overall && (
            <section className="card relative overflow-hidden p-6">
              <div className="mb-4 flex items-start justify-between gap-3"><div><p className="text-sm font-semibold text-muted">{t('b.overall')}</p><p className="num mt-1 text-3xl font-extrabold">{fmt.pct(overall.pct)}</p></div>
                <div className="flex items-center gap-1"><Badge tone={overall.state === 'over' ? 'bad' : overall.state === 'warn' ? 'warn' : 'good'}>{t(`b.${overall.state}`)}</Badge><IconButton label={t('c.edit')} onClick={() => open({ kind: 'budget', edit: overall.budget })}><Pencil className="size-4" /></IconButton><IconButton label={t('c.delete')} className="hover:text-danger" onClick={() => del(overall.budget.id)}><Trash2 className="size-4" /></IconButton></div></div>
              <Progress pct={overall.pct} tone={tone(overall)} height="h-3.5" />
              <div className="mt-5 grid grid-cols-3 gap-3 text-sm"><Fig l={t('b.planned')} v={fmt.money(overall.budget.amount)} /><Fig l={t('b.actual')} v={fmt.money(overall.spent)} /><Fig l={t('b.remaining')} v={fmt.money(overall.remaining)} bad={overall.remaining < 0} /></div>
            </section>)}
          {perCat.length > 0 && <section><h2 className="mb-3 text-[15px] font-extrabold">{t('b.categoryBudgets')}</h2><div className="grid gap-3 md:grid-cols-2">
            {perCat.map((s) => { const c = cats.get(s.budget.categoryId!); return (
              <div key={s.budget.id} className="card group p-4">
                <div className="mb-3 flex items-center gap-3"><IconBubble name={c?.icon ?? 'circle-dollar-sign'} color={c?.color ?? '#64748B'} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{name(s)}</p><p className="num text-xs text-muted">{fmt.money(s.spent)} / {fmt.money(s.budget.amount)}</p></div>
                  <span className={cx('num text-sm font-extrabold', s.state === 'over' ? 'text-danger' : s.state === 'warn' ? 'text-warn' : 'text-ink')}>{fmt.pct(s.pct)}</span>
                  <div className="flex md:opacity-0 md:transition md:group-hover:opacity-100"><IconButton label={t('c.edit')} onClick={() => open({ kind: 'budget', edit: s.budget })}><Pencil className="size-4" /></IconButton><IconButton label={t('c.delete')} className="hover:text-danger" onClick={() => del(s.budget.id)}><Trash2 className="size-4" /></IconButton></div></div>
                <Progress pct={s.pct} tone={tone(s)} />
              </div>); })}</div></section>}
          {data.budgets.length > 0 && <section className="card p-5"><h2 className="mb-4 text-[15px] font-extrabold">{t('b.vsTitle')}</h2>
            <div className="overflow-x-auto"><table className="w-full min-w-[420px] text-sm"><thead><tr className="text-xs text-muted"><th className="pb-2 text-start font-semibold" /><th className="pb-2 text-end font-semibold">{t('b.planned')}</th><th className="pb-2 text-end font-semibold">{t('b.actual')}</th><th className="pb-2 text-end font-semibold">{t('b.remaining')}</th></tr></thead>
              <tbody className="divide-y divide-line/70">{[...(overall ? [overall] : []), ...perCat].map((s) => <tr key={s.budget.id}><td className="py-2.5 font-semibold">{name(s)}</td><td className="num py-2.5 text-end">{fmt.money(s.budget.amount)}</td><td className="num py-2.5 text-end">{fmt.money(s.spent)}</td><td className={cx('num py-2.5 text-end font-bold', s.remaining < 0 ? 'text-danger' : 'text-accent')}>{fmt.money(s.remaining)}</td></tr>)}</tbody></table></div></section>}
        </div>)}
    </div>
  );
}
const Fig = ({ l, v, bad }: { l: string; v: string; bad?: boolean }) => <div><p className="text-xs text-muted">{l}</p><p className={cx('num mt-0.5 font-extrabold', bad && 'text-danger')}>{v}</p></div>;
