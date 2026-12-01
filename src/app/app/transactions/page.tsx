'use client';
import { useMemo, useState } from 'react';
import { MoreVertical, Copy, Download, Pause, Pencil, Play, Plus, Receipt, Repeat, Search, Trash2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth/provider';
import { useLookups, useStore } from '@/lib/data/store';
import { useDialogs } from '@/components/features/dialogs';
import { TxRow } from '@/components/features/bits';
import { Button, EmptyState, ErrorState, IconButton, Input, LockCard, PageHeader, PageLoading, Segmented, Select, cx } from '@/components/ui';
import { useToast } from '@/components/ui/toast';
import { totals } from '@/lib/finance/calc';
import { transactionsCSV, withBOM } from '@/lib/finance/csv';
import { hasFeature } from '@/lib/plans';
import { useRouter } from 'next/navigation';
import { download } from '@/lib/download';
import { IconBubble } from '@/components/ui/icons';

export default function TransactionsPage() {
  const { t, fmt } = useI18n(); const { profile } = useAuth(); const router = useRouter(); const toast = useToast();
  const { data, loading, error, reload, remove, duplicateTransaction, upsert, today } = useStore(); const { catName, accName } = useLookups(); const { open } = useDialogs();
  const [tab, setTab] = useState<'history' | 'recurring'>('history');
  const [q, setQ] = useState(''); const [type, setType] = useState(''); const [cat, setCat] = useState(''); const [acc, setAcc] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [limit, setLimit] = useState(40);
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return data.transactions.filter((x) => (!type || x.type === type) && (!cat || x.categoryId === (cat === '_none' ? null : cat)) && (!acc || x.accountId === acc || x.toAccountId === acc) && (!from || x.date >= from) && (!to || x.date <= to)
      && (!s || `${x.description} ${x.notes ?? ''} ${catName(x.categoryId)}`.toLowerCase().includes(s)))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [data.transactions, q, type, cat, acc, from, to, catName]);
  if (loading) return <PageLoading />;
  if (error) return <ErrorState message={t('c.error')} onRetry={reload} />;
  const sums = totals(filtered); const filtersOn = !!(q || type || cat || acc || from || to);
  const groups: [string, typeof filtered][] = []; for (const x of filtered.slice(0, limit)) { const g = groups[groups.length - 1]; if (g && g[0] === x.date) g[1].push(x); else groups.push([x.date, [x]]); }
  const exportCsv = () => download(`masroofy-transactions-${today}.csv`, withBOM(transactionsCSV(filtered, { cols: [t('c.date'), t('tx.allTypes'), t('c.amount'), t('tx.category'), t('tx.account'), t('tx.method'), t('tx.description'), t('c.notes')], type: (k) => t(`t.${k}`), cat: (id) => catName(id), acc: (id) => accName(id), method: (m) => t(`m.${m as 'cash'}`) })));
  const del = (id: string) => open({ kind: 'delete', message: t('c.deleteConfirm'), run: async () => { await remove('transactions', id); toast(t('c.deleted')); } });
  return (
    <div>
      <PageHeader title={t('tx.title')} sub={`${fmt.num(data.transactions.length)} ${t('tx.results')}`} actions={<>
        <Button variant="outline" size="sm" icon={<Download className="size-4" />} onClick={exportCsv} disabled={!filtered.length}>{t('tx.export')}</Button>
        <Button variant="accent" size="sm" icon={<Plus className="size-4" />} onClick={() => open({ kind: 'tx' })}>{t('tx.add')}</Button></>} />
      <Segmented className="mb-5" value={tab} onChange={setTab} options={[{ value: 'history', label: t('tx.history') }, { value: 'recurring', label: <span className="flex items-center gap-1.5"><Repeat className="size-3.5" />{t('tx.recurring')}</span> }]} />
      {tab === 'history' ? (
        <>
          <div className="card mb-4 space-y-3 p-4">
            <div className="relative"><Search className="pointer-events-none absolute start-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted" /><Input aria-label={t('c.search')} placeholder={t('tx.searchPh')} value={q} onChange={(e) => setQ(e.target.value)} className="ps-10" /></div>
            <div className="grid grid-cols-2 gap-2.5 md:grid-cols-5">
              <Select aria-label={t('tx.allTypes')} value={type} onChange={(e) => setType(e.target.value)}><option value="">{t('tx.allTypes')}</option>{(['income', 'expense', 'transfer'] as const).map((k) => <option key={k} value={k}>{t(`t.${k}`)}</option>)}</Select>
              <Select aria-label={t('tx.allCategories')} value={cat} onChange={(e) => setCat(e.target.value)}><option value="">{t('tx.allCategories')}</option><option value="_none">{t('cat.uncategorized')}</option>{data.categories.map((c) => <option key={c.id} value={c.id}>{catName(c.id)}</option>)}</Select>
              <Select aria-label={t('tx.allAccounts')} value={acc} onChange={(e) => setAcc(e.target.value)}><option value="">{t('tx.allAccounts')}</option>{data.accounts.map((a) => <option key={a.id} value={a.id}>{accName(a.id)}</option>)}</Select>
              <Input type="date" aria-label={t('c.from')} value={from} onChange={(e) => setFrom(e.target.value)} /><Input type="date" aria-label={t('c.to')} value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
            {filtersOn && <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted"><span className="num">{fmt.num(filtered.length)} {t('tx.results')} · <b className="text-accent">+{fmt.money(sums.income)}</b> · <b className="text-ink">−{fmt.money(sums.expense)}</b></span><button className="font-bold text-accent" onClick={() => { setQ(''); setType(''); setCat(''); setAcc(''); setFrom(''); setTo(''); }}>{t('tx.clear')}</button></div>}
          </div>
          {data.transactions.length === 0 ? <div className="card"><EmptyState icon={<Receipt className="size-8" />} title={t('tx.empty')} sub={t('tx.emptySub')} action={<Button variant="accent" onClick={() => open({ kind: 'tx' })}>{t('tx.add')}</Button>} /></div>
            : filtered.length === 0 ? <div className="card"><EmptyState icon={<Search className="size-8" />} title={t('tx.noMatch')} sub={t('tx.noMatchSub')} /></div>
            : <div className="space-y-5">
              {groups.map(([date, list]) => (
                <section key={date}>
                  <h3 className="mb-2 px-1 text-xs font-bold text-muted">{date === today ? t('c.today') : fmt.dateLong(date)}</h3>
                  <div className="card divide-y divide-line/70 px-4">
                    {list.map((x) => <TxRow key={x.id} tx={x} onClick={() => open({ kind: 'tx', edit: x })} actions={
                      <><MobileMenu items={[
                        { label: t('c.edit'), run: () => open({ kind: 'tx', edit: x }) },
                        { label: t('c.duplicate'), run: async () => { try { await duplicateTransaction(x.id); toast(t('tx.duplicated')); } catch { toast(t('tx.limit'), 'error', { label: t('c.upgrade'), run: () => router.push('/app/settings#plan') }); } } },
                        { label: t('c.delete'), run: () => del(x.id), danger: true },
                      ]} /><div className="hidden shrink-0 gap-0.5 md:flex md:opacity-0 md:transition md:group-hover:opacity-100 md:focus-within:opacity-100">
                        <IconButton label={t('c.edit')} onClick={() => open({ kind: 'tx', edit: x })}><Pencil className="size-4" /></IconButton>
                        <IconButton label={t('c.duplicate')} onClick={async () => { try { await duplicateTransaction(x.id); toast(t('tx.duplicated')); } catch { toast(t('tx.limit'), 'error', { label: t('c.upgrade'), run: () => router.push('/app/settings#plan') }); } }}><Copy className="size-4" /></IconButton>
                        <IconButton label={t('c.delete')} onClick={() => del(x.id)} className="hover:text-danger"><Trash2 className="size-4" /></IconButton>
                      </div></>} />)}
                  </div>
                </section>))}
              {filtered.length > limit && <div className="text-center"><Button variant="outline" onClick={() => setLimit(limit + 40)}>{t('c.more')}</Button></div>}
            </div>}
        </>
      ) : !hasFeature(profile!.plan, 'recurring') ? <LockCard title={t('c.premium')} sub={t('tx.recurringSub')} onUpgrade={() => router.push('/app/settings#plan')} />
        : data.recurring.length === 0 ? <div className="card"><EmptyState icon={<Repeat className="size-8" />} title={t('tx.recurringEmpty')} sub={t('tx.recurringSub')} action={<Button variant="accent" onClick={() => open({ kind: 'tx' })}>{t('tx.add')}</Button>} /></div>
        : <div className="space-y-3">
          <p className="text-xs text-muted">{t('tx.recurringNote')}</p>
          {data.recurring.map((r) => { const c = data.categories.find((x) => x.id === r.categoryId); return (
            <div key={r.id} className={cx('card flex items-center gap-3 p-4', !r.active && 'opacity-60')}>
              <IconBubble name={c?.icon ?? 'repeat'} color={c?.color ?? '#64748B'} />
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{r.description || catName(r.categoryId)}</p><p className="text-xs text-muted">{t(`tx.${r.frequency}`)} · {t('tx.nextRun')}: {fmt.date(r.nextDate)}</p></div>
              <span className={cx('num text-sm font-extrabold', r.type === 'income' && 'text-accent')}>{r.type === 'income' ? '+' : '−'}{fmt.money(r.amount)}</span>
              <IconButton label={r.active ? t('tx.pause') : t('tx.resume')} onClick={() => upsert('recurring', { ...r, active: !r.active })}>{r.active ? <Pause className="size-4" /> : <Play className="size-4" />}</IconButton>
              <IconButton label={t('c.delete')} className="hover:text-danger" onClick={() => open({ kind: 'delete', message: t('c.deleteConfirm'), run: async () => { await remove('recurring', r.id); toast(t('c.deleted')); } })}><Trash2 className="size-4" /></IconButton>
            </div>); })}
        </div>}
    </div>
  );
}

function MobileMenu({ items }: { items: { label: string; run: () => void | Promise<void>; danger?: boolean }[] }) {
  const [o, setO] = useState(false);
  return (
    <div className="relative md:hidden" onClick={(e) => e.stopPropagation()}>
      <IconButton label="⋯" onClick={() => setO((v) => !v)}><MoreVertical className="size-4" /></IconButton>
      {o && <>
        <button aria-hidden tabIndex={-1} className="fixed inset-0 z-30 cursor-default" onClick={() => setO(false)} />
        <div role="menu" className="card absolute end-0 top-full z-40 mt-1 min-w-36 overflow-hidden py-1 shadow-lg">
          {items.map((i) => <button key={i.label} role="menuitem" onClick={() => { setO(false); void i.run(); }} className={cx('block w-full px-4 py-2.5 text-start text-sm font-semibold hover:bg-sunk', i.danger && 'text-danger')}>{i.label}</button>)}
        </div>
      </>}
    </div>
  );
}
