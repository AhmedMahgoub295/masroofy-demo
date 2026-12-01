'use client';
import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, CalendarClock, HandCoins, Pencil, Plus, Trash2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useStore } from '@/lib/data/store';
import { useDialogs } from '@/components/features/dialogs';
import { Badge, Button, EmptyState, ErrorState, IconButton, PageHeader, PageLoading, Progress, Segmented, cx } from '@/components/ui';
import { useToast } from '@/components/ui/toast';
import { debtSummary, type DebtView } from '@/lib/finance/calc';
import { diffDays } from '@/lib/finance/dates';

export default function DebtsPage() {
  const { t, fmt } = useI18n(); const toast = useToast();
  const { data, loading, error, reload, remove, today } = useStore(); const { open } = useDialogs();
  const [tab, setTab] = useState<'receivable' | 'payable'>('receivable'); const [hide, setHide] = useState(false);
  if (loading) return <PageLoading />;
  if (error) return <ErrorState message={t('c.error')} onRetry={reload} />;
  const s = debtSummary(data.debts, data.debtPayments, today);
  const list = s.views.filter((v) => v.debt.direction === tab && (!hide || v.status !== 'settled')).sort((a, b) => (a.status === 'settled' ? 1 : 0) - (b.status === 'settled' ? 1 : 0) || (a.debt.dueDate ?? '9').localeCompare(b.debt.dueDate ?? '9'));
  return (
    <div>
      <PageHeader title={t('db.title')} actions={<Button variant="accent" size="sm" icon={<Plus className="size-4" />} onClick={() => open({ kind: 'debt', direction: tab })}>{t('db.add')}</Button>} />
      <div className="mb-5 grid gap-4 sm:grid-cols-2">
        <Total tone="accent" icon={<ArrowDownLeft className="size-5" />} label={t('db.receivables')} value={fmt.money(s.receivables.remaining)} sub={`${fmt.num(s.receivables.open)} ${t('db.status.open')} · ${fmt.money(s.receivables.total)}`} />
        <Total tone="danger" icon={<ArrowUpRight className="size-5" />} label={t('db.payables')} value={fmt.money(s.payables.remaining)} sub={`${fmt.num(s.payables.open)} ${t('db.status.open')} · ${fmt.money(s.payables.total)}`} />
      </div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented value={tab} onChange={setTab} options={[{ value: 'receivable', label: t('db.receivable') }, { value: 'payable', label: t('db.payable') }]} />
        <button className="text-xs font-bold text-muted hover:text-ink" onClick={() => setHide(!hide)}>{hide ? t('db.showSettled') : t('db.hideSettled')}</button>
      </div>
      {list.length === 0 ? <div className="card"><EmptyState icon={<HandCoins className="size-8" />} title={t('db.empty')} sub={t('db.emptySub')} action={<Button variant="accent" onClick={() => open({ kind: 'debt', direction: tab })}>{t('db.add')}</Button>} /></div> : (
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((v) => <DebtCard key={v.debt.id} v={v} today={today} onDelete={() => open({ kind: 'delete', message: t('c.deleteConfirm'), run: async () => { await remove('debts', v.debt.id); toast(t('c.deleted')); } })} onDeletePayment={(id) => open({ kind: 'delete', message: t('c.deleteConfirm'), run: async () => { await remove('debtPayments', id); toast(t('c.deleted')); } })} />)}
        </div>)}
    </div>
  );
}
function Total({ tone, icon, label, value, sub }: { tone: 'accent' | 'danger'; icon: React.ReactNode; label: string; value: string; sub: string }) {
  return <div className="card flex items-center gap-4 p-5"><span className={cx('flex size-12 items-center justify-center rounded-2xl', tone === 'accent' ? 'bg-accent/10 text-accent' : 'bg-danger/10 text-danger')}>{icon}</span><div><p className="text-xs font-semibold text-muted">{label}</p><p className="num text-2xl font-extrabold">{value}</p><p className="num text-[11px] text-muted">{sub}</p></div></div>;
}
function DebtCard({ v, today, onDelete, onDeletePayment }: { v: DebtView; today: string; onDelete: () => void; onDeletePayment: (id: string) => void }) {
  const { t, fmt } = useI18n(); const { open } = useDialogs(); const [show, setShow] = useState(false);
  const d = v.debt; const days = d.dueDate ? diffDays(today, d.dueDate) : null;
  return (
    <div className={cx('card p-5', v.status === 'settled' && 'opacity-70')}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0"><p className="truncate text-base font-extrabold">{d.party}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted"><CalendarClock className="size-3.5" />{d.dueDate ? `${fmt.date(d.dueDate)}${v.status === 'settled' ? '' : days! < 0 ? ` · ${t('db.overdueIn')} ${fmt.num(-days!)} ${t('db.days')}` : days! <= 30 ? ` · ${t('db.dueIn')} ${fmt.num(days!)} ${t('db.days')}` : ''}` : t('c.noDue')}</p></div>
        <div className="flex items-center gap-1"><Badge tone={v.status === 'settled' ? 'good' : v.status === 'overdue' ? 'bad' : 'neutral'}>{t(`db.status.${v.status}`)}</Badge>
          <IconButton label={t('c.edit')} onClick={() => open({ kind: 'debt', edit: d })}><Pencil className="size-4" /></IconButton><IconButton label={t('c.delete')} className="hover:text-danger" onClick={onDelete}><Trash2 className="size-4" /></IconButton></div>
      </div>
      <div className="mb-3 flex items-end justify-between"><div><p className="text-xs text-muted">{t('db.remaining')}</p><p className="num text-2xl font-extrabold">{fmt.money(v.remaining)}</p></div><p className="num text-xs text-muted">{t('db.paid')} {fmt.money(v.paid)} / {fmt.money(d.amount)}</p></div>
      <Progress pct={v.pct} tone={v.status === 'overdue' ? 'danger' : 'accent'} />
      {d.notes && <p className="mt-3 text-xs text-muted">{d.notes}</p>}
      <div className="mt-4 flex items-center justify-between gap-2">
        {v.status !== 'settled' ? <Button size="sm" variant="soft" onClick={() => open({ kind: 'payment', debtId: d.id })}>{t('db.addPayment')}</Button> : <span className="text-xs font-bold text-accent">{t('db.settledMsg')}</span>}
        <button className="text-xs font-bold text-muted hover:text-ink" onClick={() => setShow(!show)}>{t('db.payments')} ({fmt.num(v.payments.length)})</button>
      </div>
      {show && <div className="mt-3 divide-y divide-line/70 border-t border-line pt-1">{v.payments.length === 0 ? <p className="py-3 text-center text-xs text-muted">{t('db.noPayments')}</p> : v.payments.map((p) => <div key={p.id} className="flex items-center justify-between py-2 text-[13px]"><span className="text-muted">{fmt.date(p.date)}</span><span className="num font-bold">{fmt.money(p.amount)}</span><IconButton label={t('c.delete')} className="size-7 hover:text-danger" onClick={() => onDeletePayment(p.id)}><Trash2 className="size-3.5" /></IconButton></div>)}</div>}
    </div>
  );
}
