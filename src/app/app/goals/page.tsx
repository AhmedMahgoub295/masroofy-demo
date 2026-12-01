'use client';
import { useState } from 'react';
import { Pencil, Plus, Target, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth/provider';
import { useStore } from '@/lib/data/store';
import { useDialogs } from '@/components/features/dialogs';
import { Button, EmptyState, ErrorState, IconButton, LockCard, PageHeader, PageLoading, Progress, Segmented } from '@/components/ui';
import { IconBubble } from '@/components/ui/icons';
import { Ring } from '@/components/charts';
import { useToast } from '@/components/ui/toast';
import { goalView } from '@/lib/finance/calc';
import { hasFeature } from '@/lib/plans';

export default function GoalsPage() {
  const { t, fmt } = useI18n(); const { profile } = useAuth(); const router = useRouter(); const toast = useToast();
  const { data, loading, error, reload, remove, today } = useStore(); const { open } = useDialogs(); const [tab, setTab] = useState<'active' | 'done'>('active');
  if (!hasFeature(profile!.plan, 'goals')) return <div><PageHeader title={t('g.title')} /><LockCard title={t('g.locked')} sub={t('g.emptySub')} onUpgrade={() => router.push('/app/settings#plan')} /></div>;
  if (loading) return <PageLoading />;
  if (error) return <ErrorState message={t('c.error')} onRetry={reload} />;
  const views = data.goals.map((g) => goalView(g, data.contributions, today)); const list = views.filter((v) => (tab === 'done') === v.done);
  return (
    <div>
      <PageHeader title={t('g.title')} actions={<Button variant="accent" size="sm" icon={<Plus className="size-4" />} onClick={() => open({ kind: 'goal' })}>{t('g.add')}</Button>} />
      <Segmented className="mb-5" value={tab} onChange={setTab} options={[{ value: 'active', label: `${t('g.active')} (${fmt.num(views.filter((v) => !v.done).length)})` }, { value: 'done', label: `${t('g.completed')} (${fmt.num(views.filter((v) => v.done).length)})` }]} />
      {list.length === 0 ? <div className="card"><EmptyState icon={<Target className="size-8" />} title={tab === 'done' && views.length ? t('g.emptyDone') : t('g.empty')} sub={t('g.emptySub')} action={tab === 'active' ? <Button variant="accent" onClick={() => open({ kind: 'goal' })}>{t('g.add')}</Button> : undefined} /></div> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((v) => (
            <div key={v.goal.id} className="card p-5">
              <div className="mb-4 flex items-start gap-3"><IconBubble name={v.goal.icon} color={v.goal.color} size="lg" /><div className="min-w-0 flex-1"><p className="truncate font-extrabold">{v.goal.name}</p><p className="text-xs text-muted">{v.goal.targetDate ? fmt.date(v.goal.targetDate) : t('g.noDate')}</p></div>
                <div className="flex"><IconButton label={t('c.edit')} onClick={() => open({ kind: 'goal', edit: v.goal })}><Pencil className="size-4" /></IconButton><IconButton label={t('c.delete')} className="hover:text-danger" onClick={() => open({ kind: 'delete', message: t('c.deleteConfirm'), run: async () => { await remove('goals', v.goal.id); toast(t('c.deleted')); } })}><Trash2 className="size-4" /></IconButton></div></div>
              <div className="flex items-center gap-4"><Ring pct={v.pct} color={v.goal.color} size={72}><span className="num text-sm font-extrabold">{fmt.pct(v.pct)}</span></Ring>
                <div className="min-w-0"><p className="text-xs text-muted">{t('g.saved')}</p><p className="num text-lg font-extrabold">{fmt.money(v.saved)}</p><p className="num text-xs text-muted">{t('c.of')} {fmt.money(v.goal.target)}</p></div></div>
              <div className="mt-4"><Progress pct={v.pct} /></div>
              {v.done ? <p className="mt-3 text-sm font-bold text-accent">{t('g.reached')}</p> : v.monthlyNeeded !== null && <p className="num mt-3 text-xs text-muted">{t('g.monthly')}: <b className="text-ink">{fmt.money(v.monthlyNeeded)}</b></p>}
              {!v.done && <Button size="sm" variant="soft" className="mt-4 w-full" onClick={() => open({ kind: 'contribute', goalId: v.goal.id })}>{t('g.contribute')}</Button>}
            </div>))}
        </div>)}
    </div>
  );
}
