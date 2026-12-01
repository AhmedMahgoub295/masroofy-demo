'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, Download, Pencil, Plus, Sparkles, Trash2, Upload } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useAuth, AuthError } from '@/lib/auth/provider';
import { useLookups, useStore } from '@/lib/data/store';
import { useDialogs } from '@/components/features/dialogs';
import { Badge, Button, Field, IconButton, Input, PageHeader, SectionTitle, Segmented, Select, cx } from '@/components/ui';
import { IconBubble } from '@/components/ui/icons';
import { useToast } from '@/components/ui/toast';
import { CURRENCIES } from '@/lib/format';
import { download } from '@/lib/download';
import { type Lang, type Theme } from '@/lib/types';
import { BackupError, createBackup, parseBackup } from '@/lib/backup';
import type { TKey } from '@/lib/i18n/dict';
import { allowPlanSimulation, isSupabaseConfigured } from '@/lib/supabase';

const FREE: TKey[] = ['pl.f.basic', 'pl.f.limit', 'pl.f.dash', 'pl.f.budget1', 'pl.f.debt5'];
const PREM: TKey[] = ['pl.f.unlimited', 'pl.f.analytics', 'pl.f.pdf', 'pl.f.budgets', 'pl.f.debts', 'pl.f.goals', 'pl.f.recurring', 'pl.f.backup'];

export default function SettingsPage() {
  const { t, fmt } = useI18n(); const toast = useToast(); const { open } = useDialogs();
  const { profile, updateProfile, setPlan, updatePassword, mode, canSimulatePlan } = useAuth();
  const { data, remove, replaceAll, clearAll, loadSample, today } = useStore(); const { catName, accName } = useLookups();
  const [name, setName] = useState(profile!.name); const [pw, setPw] = useState(''); const [pwErr, setPwErr] = useState(''); const file = useRef<HTMLInputElement>(null);
  useEffect(() => { if (location.hash === '#plan') document.getElementById('plan')?.scrollIntoView({ behavior: 'smooth' }); }, []);
  const p = profile!; const guard = async (fn: () => Promise<void>, ok: TKey) => { try { await fn(); toast(t(ok)); } catch { toast(t('c.error'), 'error'); } };
  const backup = () => download(`masroofy-backup-${today}.json`, JSON.stringify(createBackup(data, { currency: p.currency, language: p.language, theme: p.theme, weekStart: p.weekStart }), null, 2), 'application/json');
  const restore = async (f?: File) => {
    if (!f) return;
    if (file.current) file.current.value = '';
    try {
      if (f.size > 50_000_000) throw new BackupError('tooLarge');
      const r = parseBackup(await f.text());
      const c = r.counts;
      open({ kind: 'delete', confirmLabel: t('s.restoreDo'),
        message: `${t('s.restoreConfirm')} ${fmt.num(c.transactions)} ${t('s.restoreRows')}, ${fmt.num(c.accounts)} ${t('s.accounts')}, ${fmt.num(c.debts)} ${t('nav.debts')}, ${fmt.num(c.goals)} ${t('nav.goals')}.${r.remappedIds ? ` ${t('s.restoreFixedIds')}` : ''}`,
        run: async () => { try { await replaceAll(r.data); toast(t('s.restoreOk')); } catch { toast(t('c.error'), 'error'); } } });
    } catch (e) {
      if (e instanceof BackupError && e.code === 'version') toast(t('s.restoreNewer'), 'error');
      else if (e instanceof BackupError && e.code === 'row') toast(`${t('s.restoreBadAt')} ${e.detail}`, 'error');
      else toast(t('s.restoreBad'), 'error');
    }
  };
  const changePw = async () => { if (pw.length < 8) { setPwErr(t('v.password')); return; } setPwErr(''); try { await updatePassword(pw); setPw(''); toast(t('auth.passwordChanged')); } catch (e) { toast(e instanceof AuthError ? t('c.error') : t('c.error'), 'error'); } };
  const catList = (kind: 'expense' | 'income') => data.categories.filter((c) => c.kind === kind);
  const inUse = (id: string) => data.transactions.some((x) => x.accountId === id || x.toAccountId === id) || data.recurring.some((r) => r.accountId === id);
  const delAcc = (id: string) => { if (data.accounts.length <= 1) return toast(t('s.lastAccount'), 'error'); if (inUse(id)) return toast(t('s.accountInUse'), 'error'); open({ kind: 'delete', message: t('c.deleteConfirm'), run: async () => { await remove('accounts', id); toast(t('c.deleted')); } }); };
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title={t('s.title')} />
      <section className="card space-y-4 p-5"><SectionTitle>{t('s.profile')}</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2"><Field label={t('auth.name')}>{(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} />}</Field><Field label={t('auth.email')}>{(id) => <Input id={id} value={p.email} readOnly className="bg-sunk" />}</Field></div>
        <Button size="sm" variant="primary" onClick={() => guard(() => updateProfile({ name: name.trim() }), 's.profileSaved')}>{t('c.save')}</Button></section>
      <section className="card space-y-4 p-5"><SectionTitle>{t('s.preferences')}</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('s.language')}>{(id) => <Select id={id} value={p.language} onChange={(e) => updateProfile({ language: e.target.value as Lang })}><option value="ar">العربية</option><option value="en">English</option></Select>}</Field>
          <Field label={t('s.currency')}>{(id) => <Select id={id} value={p.currency} onChange={(e) => updateProfile({ currency: e.target.value })}>{CURRENCIES.map((c) => <option key={c} value={c}>{c} · {fmt.currencyName(c)}</option>)}</Select>}</Field>
          <Field label={t('s.weekStart')}>{(id) => <Select id={id} value={p.weekStart} onChange={(e) => updateProfile({ weekStart: Number(e.target.value) })}>{([6, 0, 1] as const).map((d) => <option key={d} value={d}>{d === 1 ? t('s.days.1') : d === 0 ? t('s.days.0') : t('s.days.6')}</option>)}</Select>}</Field>
          <div><span className="label">{t('s.theme')}</span><Segmented full value={p.theme} onChange={(v: Theme) => updateProfile({ theme: v })} options={(['light', 'dark', 'system'] as const).map((k) => ({ value: k, label: t(`s.${k}`) }))} /></div>
        </div></section>
      <section id="plan" className="card scroll-mt-24 space-y-4 p-5"><SectionTitle action={<Badge tone={p.plan === 'premium' ? 'brand' : 'neutral'}>{p.plan === 'premium' ? t('c.premium') : t('c.free')}</Badge>}>{t('s.plan')}</SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2">
          {([['free', FREE], ['premium', [...PREM]]] as const).map(([k, f]) => (
            <div key={k} className={cx('rounded-2xl border p-4', p.plan === k ? 'border-accent bg-accent/5' : 'border-line')}>
              <div className="mb-3 flex items-center justify-between"><b>{t(`pl.${k}.t`)}</b>{p.plan === k && <Check className="size-4 text-accent" />}</div>
              <ul className="space-y-1.5 text-[13px] text-muted">{(k === 'premium' ? f : f).map((x) => <li key={x} className="flex gap-2"><Check className="mt-0.5 size-3.5 shrink-0 text-accent" />{t(x)}</li>)}</ul></div>))}
        </div>
        {canSimulatePlan && (p.plan === 'free' ? <Button variant="accent" icon={<Sparkles className="size-4" />} onClick={() => guard(() => setPlan('premium'), 's.planUpdated')}>{t('s.upgradeSim')}</Button> : <Button variant="outline" onClick={() => guard(() => setPlan('free'), 's.planUpdated')}>{t('s.downgrade')}</Button>)}
        <p className="text-xs text-muted">{t('s.upgradeNote')}</p></section>
      {(['expense', 'income'] as const).map((k) => (
        <section key={k} className="card p-5"><SectionTitle action={<Button size="sm" variant="soft" icon={<Plus className="size-4" />} onClick={() => open({ kind: 'category', catKind: k })}>{t('s.addCategory')}</Button>}>{k === 'expense' ? t('s.expenseCats') : t('s.incomeCats')}</SectionTitle>
          <div className="grid gap-2 sm:grid-cols-2">{catList(k).map((c) => <div key={c.id} className="group flex items-center gap-3 rounded-xl border border-line/70 p-2.5"><IconBubble name={c.icon} color={c.color} size="sm" /><span className="flex-1 truncate text-sm font-semibold">{catName(c.id)}</span>
            <IconButton label={t('c.edit')} className="size-8" onClick={() => open({ kind: 'category', edit: c })}><Pencil className="size-3.5" /></IconButton>
            <IconButton label={t('c.delete')} className="size-8 hover:text-danger" onClick={() => open({ kind: 'delete', message: `${t('c.deleteConfirm')} ${t('s.catUsed')}`, run: async () => { await remove('categories', c.id); toast(t('c.deleted')); } })}><Trash2 className="size-3.5" /></IconButton></div>)}</div></section>))}
      <section className="card p-5"><SectionTitle action={<Button size="sm" variant="soft" icon={<Plus className="size-4" />} onClick={() => open({ kind: 'account' })}>{t('s.addAccount')}</Button>}>{t('s.accounts')}</SectionTitle>
        <div className="divide-y divide-line/70">{data.accounts.map((a) => <div key={a.id} className="flex items-center gap-3 py-2.5"><span className="flex-1 text-sm font-semibold">{accName(a.id)} <span className="text-xs font-normal text-muted">· {t(`a.${a.type}`)}</span></span><span className="num text-xs text-muted">{t('s.openingBalance')}: {fmt.money(a.openingBalance)}</span>
          <IconButton label={t('c.edit')} onClick={() => open({ kind: 'account', edit: a })}><Pencil className="size-4" /></IconButton><IconButton label={t('c.delete')} className="hover:text-danger" onClick={() => delAcc(a.id)}><Trash2 className="size-4" /></IconButton></div>)}</div></section>
      <section className="card space-y-3 p-5"><SectionTitle>{t('s.data')}</SectionTitle>
        <p className="text-xs text-muted">{t('s.storage')}: <b>{mode === 'supabase' && !p.demo ? t('s.storageCloud') : t('s.storageLocal')}</b></p>
        <p className="text-xs text-muted">{t('s.backupHint')}</p>
        <div className="flex flex-wrap gap-2.5">
          <Button size="sm" variant="outline" icon={<Download className="size-4" />} onClick={backup}>{t('s.exportBackup')}</Button>
          <Button size="sm" variant="outline" icon={<Upload className="size-4" />} onClick={() => file.current?.click()}>{t('s.restore')}</Button>
          <input ref={file} type="file" accept="application/json" className="sr-only" onChange={(e) => restore(e.target.files?.[0])} />
          <Button size="sm" variant="outline" onClick={() => guard(loadSample, 's.sample')}>{t('s.loadSample')}</Button>
          <Button size="sm" variant="danger" onClick={() => open({ kind: 'delete', message: t('s.clearConfirm'), run: async () => { await clearAll(); toast(t('s.cleared')); } })}>{t('s.clearAll')}</Button></div>
        <p className="text-xs text-muted">{t('s.sampleNote')}</p></section>
      {!p.demo && <section className="card space-y-3 p-5"><SectionTitle>{t('s.security')}</SectionTitle><Field label={t('auth.newPassword')} error={pwErr}>{(id, inv) => <Input id={id} type="password" autoComplete="new-password" invalid={inv} value={pw} onChange={(e) => setPw(e.target.value)} />}</Field><Button size="sm" onClick={changePw}>{t('s.changePassword')}</Button></section>}
    </div>
  );
}
void allowPlanSimulation; void isSupabaseConfigured;
