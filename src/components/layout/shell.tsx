'use client';
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { BarChart3, CreditCard, LayoutDashboard, LogOut, MoreHorizontal, PiggyBank, Plus, Receipt, Settings, Target, Wallet, Sparkles } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth/provider';
import { DataProvider, useStore } from '@/lib/data/store';
import { DialogProvider, useDialogs } from '@/components/features/dialogs';
import { Button, Logo, Modal, Progress, Spinner, cx } from '@/components/ui';
import { LangToggle, ThemeToggle } from './controls';
import { PLANS } from '@/lib/plans';
import type { TKey } from '@/lib/i18n/dict';
import type { LucideIcon } from 'lucide-react';

const NAV: { href: string; label: TKey; icon: LucideIcon }[] = [
  { href: '/app', label: 'nav.dashboard', icon: LayoutDashboard }, { href: '/app/transactions', label: 'nav.transactions', icon: Receipt },
  { href: '/app/budgets', label: 'nav.budgets', icon: Wallet }, { href: '/app/debts', label: 'nav.debts', icon: CreditCard },
  { href: '/app/goals', label: 'nav.goals', icon: Target }, { href: '/app/reports', label: 'nav.reports', icon: BarChart3 },
  { href: '/app/settings', label: 'nav.settings', icon: Settings },
];
const isActive = (path: string, href: string) => (href === '/app' ? path === '/app' : path.startsWith(href));

export function AppShell({ children }: { children: ReactNode }) {
  const { status } = useAuth(); const router = useRouter();
  useEffect(() => { if (status === 'anon') router.replace('/login'); }, [status, router]);
  if (status !== 'authed') return <div className="flex min-h-dvh items-center justify-center"><Spinner className="size-8" /></div>;
  return <DataProvider><DialogProvider><Frame>{children}</Frame></DialogProvider></DataProvider>;
}

function Frame({ children }: { children: ReactNode }) {
  const { t, isRtl } = useI18n(); const { profile, signOut, startDemo } = useAuth(); const { txCountThisMonth } = useStore();
  const path = usePathname(); const { open } = useDialogs(); const router = useRouter();
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [path]);
  const limit = PLANS[profile!.plan].txPerMonth;
  void startDemo;
  return (
    <div data-app-shell className="min-h-dvh md:flex">
      {/* Sidebar */}
      <aside className="no-print sticky top-0 hidden h-dvh w-[264px] shrink-0 flex-col bg-navy px-4 py-6 text-white md:flex dark:bg-navy-900">
        <Link href="/app" className="mb-8 px-2"><Logo light /></Link>
        <nav className="flex flex-1 flex-col gap-1">
          {NAV.map((n) => {
            const a = isActive(path, n.href);
            return (
              <Link key={n.href} href={n.href} className={cx('group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[14px] font-semibold transition-all', a ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white')}>
                {a && <span className="absolute inset-y-2 start-0 w-1 rounded-full bg-emerald" />}
                <n.icon className={cx('size-5 transition-colors', a ? 'text-emerald' : 'text-white/50 group-hover:text-white/80')} strokeWidth={1.9} />{t(n.label)}
              </Link>
            );
          })}
        </nav>
        {profile!.plan === 'free' ? (
          <div className="mb-4 rounded-2xl bg-white/[.06] p-4">
            <div className="mb-2 flex items-center justify-between text-xs"><span className="text-white/60">{t('tx.used')}</span><b className="num">{txCountThisMonth} / {limit}</b></div>
            <Progress pct={(txCountThisMonth / limit) * 100} tone={txCountThisMonth >= limit ? 'danger' : 'accent'} height="h-1.5" />
            <Button size="sm" variant="accent" className="mt-3 w-full" icon={<Sparkles className="size-4" />} onClick={() => router.push('/app/settings#plan')}>{t('c.upgrade')}</Button>
          </div>
        ) : <div className="mb-4 flex items-center gap-2 rounded-2xl bg-white/[.06] px-4 py-3 text-xs font-bold text-emerald"><Sparkles className="size-4" />{t('c.premium')}</div>}
        <div className="flex items-center gap-3 rounded-2xl px-2 py-1.5">
          <span className="flex size-9 items-center justify-center rounded-full bg-emerald/20 text-sm font-extrabold text-emerald">{(profile!.name || profile!.email)[0]?.toUpperCase()}</span>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{profile!.name || profile!.email}</p><p className="truncate text-[11px] text-white/50">{profile!.email}</p></div>
          <button aria-label={t('auth.logout')} title={t('auth.logout')} onClick={async () => { await signOut(); router.replace('/'); }} className="rounded-lg p-2 text-white/50 transition hover:bg-white/10 hover:text-white"><LogOut className="size-[18px] flip-rtl" /></button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line/60 bg-bg/80 px-4 backdrop-blur-xl md:px-8">
          <Link href="/app" className="md:hidden"><Logo /></Link>
          <div className="hidden md:block" />
          <div className="flex items-center gap-1.5">
            <LangToggle /><ThemeToggle />
            <Button size="sm" variant="accent" className="ms-2 hidden md:inline-flex" icon={<Plus className="size-4" />} onClick={() => open({ kind: 'tx' })}>{t('tx.add')}</Button>
          </div>
        </header>
        {profile!.demo && (
          <div className="no-print flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-warn/15 px-4 py-2 text-center text-[13px] font-semibold text-warn">
            {t('d.demoBanner')}
            <button className="underline underline-offset-2" onClick={async () => { await signOut(); router.push('/register'); }}>{t('d.leaveDemo')}</button>
          </div>
        )}
        <main className="mx-auto w-full max-w-[1180px] flex-1 px-4 pb-32 pt-6 md:px-8 md:pb-16 md:pt-8">{children}</main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line/70 bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden" aria-label="Primary">
        <div className="mx-auto grid max-w-md grid-cols-5 items-end px-2">
          <TabLink href="/app" icon={LayoutDashboard} label={t('nav.dashboard')} path={path} />
          <TabLink href="/app/transactions" icon={Receipt} label={t('nav.transactions')} path={path} />
          <div className="flex justify-center pb-2">
            <button aria-label={t('nav.add')} onClick={() => open({ kind: 'tx' })} className="-mt-6 flex size-14 items-center justify-center rounded-2xl bg-emerald text-white shadow-lift ring-4 ring-bg transition active:scale-90"><Plus className="size-7" strokeWidth={2.4} /></button>
          </div>
          <TabLink href="/app/budgets" icon={Wallet} label={t('nav.budgets')} path={path} />
          <button onClick={() => setMore(true)} className={cx('flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold', ['/app/debts', '/app/goals', '/app/reports', '/app/settings'].some((h) => path.startsWith(h)) ? 'text-accent' : 'text-muted')}>
            <MoreHorizontal className="size-[22px]" strokeWidth={1.9} />{t('nav.more')}
          </button>
        </div>
      </nav>
      <Modal open={more} onClose={() => setMore(false)} title={t('nav.more')}>
        <div className="grid grid-cols-2 gap-3 pb-3">
          {[NAV[3], NAV[4], NAV[5], NAV[6]].map((n) => (
            <Link key={n.href} href={n.href} className="flex flex-col items-start gap-3 rounded-2xl border border-line p-4 transition active:scale-[.97]"><span className="flex size-10 items-center justify-center rounded-xl bg-accent/10 text-accent"><n.icon className="size-5" /></span><span className="text-sm font-bold">{t(n.label)}</span></Link>
          ))}
        </div>
        <Button variant="outline" className="mb-2 w-full" icon={<LogOut className={cx('size-4', isRtl && 'scale-x-[-1]')} />} onClick={async () => { await signOut(); router.replace('/'); }}>{t('auth.logout')}</Button>
      </Modal>
    </div>
  );
}
function TabLink({ href, icon: I, label, path }: { href: string; icon: LucideIcon; label: string; path: string }) {
  const a = isActive(path, href);
  return <Link href={href} className={cx('flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold transition', a ? 'text-accent' : 'text-muted')}><I className="size-[22px]" strokeWidth={a ? 2.3 : 1.9} />{label}</Link>;
}
export { PiggyBank };
