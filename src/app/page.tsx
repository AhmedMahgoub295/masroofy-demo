'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BarChart3, Check, CreditCard, LayoutDashboard, Lock, PiggyBank, Receipt, ShieldCheck, Target, Wallet } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth/provider';
import { LangToggle, ThemeToggle } from '@/components/layout/controls';
import { Button, LinkButton, Logo } from '@/components/ui';
import { BarChart, Donut } from '@/components/charts';
import type { TKey } from '@/lib/i18n/dict';

const FEATURES: [typeof Receipt, TKey, TKey][] = [
  [LayoutDashboard, 'l.f1.t', 'l.f1.d'], [Receipt, 'l.f2.t', 'l.f2.d'], [Wallet, 'l.f3.t', 'l.f3.d'],
  [CreditCard, 'l.f4.t', 'l.f4.d'], [Target, 'l.f5.t', 'l.f5.d'], [BarChart3, 'l.f6.t', 'l.f6.d'],
];
export default function Landing() {
  const { t, fmt } = useI18n(); const { status, startDemo } = useAuth(); const router = useRouter();
  const authed = status === 'authed';
  const demo = async () => { await startDemo(); router.push('/app'); };
  // Illustrative marketing numbers only. Never stored, never shown inside the app.
  const mock = [[62, 41], [70, 52], [58, 47], [81, 55], [66, 44], [92, 58]].map(([i, e], k) => ({ key: String(k), label: fmt.num(k + 1), income: i * 100, expense: e * 100 }));
  return (
    <div className="overflow-x-clip">
      <header className="sticky top-0 z-40 border-b border-line/50 bg-bg/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Logo />
          <nav className="hidden items-center gap-8 text-sm font-semibold text-ink/70 md:flex"><a href="#features" className="hover:text-ink">{t('l.nav.features')}</a><a href="#security" className="hover:text-ink">{t('l.nav.security')}</a><a href="#pricing" className="hover:text-ink">{t('l.nav.pricing')}</a></nav>
          <div className="flex items-center gap-1.5"><LangToggle /><ThemeToggle />
            {authed ? <LinkButton href="/app" size="sm" className="ms-2">{t('nav.dashboard')}</LinkButton> : <><Link href="/login" className="ms-2 hidden px-3 text-sm font-bold sm:block">{t('l.haveAccount')}</Link><LinkButton href="/register" size="sm" variant="accent">{t('l.cta')}</LinkButton></>}</div>
        </div>
      </header>

      <section className="relative">
        <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[620px] bg-[radial-gradient(60%_60%_at_80%_0%,rgb(var(--accent)/.14),transparent),radial-gradient(40%_50%_at_0%_20%,rgb(20_36_58/.07),transparent)]" />
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-14 lg:grid-cols-[1.05fr_1fr] lg:pt-24">
          <div className="animate-rise">
            <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3.5 py-1.5 text-xs font-bold text-accent"><ShieldCheck className="size-4" />{t('l.trust1')}</span>
            <h1 className="text-[2.8rem] font-extrabold leading-[1.12] tracking-tight md:text-[4rem]">{t('l.hero.title1')}<br /><span className="text-accent">{t('l.hero.title2')}</span></h1>
            <p className="mt-6 max-w-lg text-lg text-muted">{t('l.hero.sub')}</p>
            <div className="mt-9 flex flex-wrap gap-3"><LinkButton href={authed ? '/app' : '/register'} size="lg" variant="primary">{t('l.cta')}</LinkButton><Button size="lg" variant="outline" onClick={demo}>{t('l.cta2')}</Button></div>
            <div className="mt-9 flex flex-wrap gap-x-7 gap-y-2 text-sm font-semibold text-muted">{(['l.trust1', 'l.trust2', 'l.trust3'] as const).map((k) => <span key={k} className="flex items-center gap-2"><Check className="size-4 text-accent" />{t(k)}</span>)}</div>
          </div>
          <div className="relative mx-auto w-full max-w-[520px]" style={{ animation: 'rise .7s .15s both' }} aria-label={t('l.preview.label')}>
            <div className="absolute -inset-6 -z-10 rounded-[3rem] bg-gradient-to-br from-accent/20 to-transparent blur-2xl" />
            <div className="rounded-[2rem] border border-line bg-surface p-4 shadow-lift">
              <div className="rounded-2xl bg-navy p-5 text-white dark:bg-navy-700"><p className="text-xs text-white/60">{t('l.mock.balance')}</p><p className="num mt-1 text-3xl font-extrabold">{fmt.money(84250.5)}</p>
                <div className="mt-4 flex gap-6 text-xs"><span className="text-emerald">▲ {fmt.money(18500)}</span><span className="text-white/60">▼ {fmt.money(9420)}</span></div></div>
              <div className="mt-4 grid grid-cols-5 gap-4"><div className="col-span-3 rounded-2xl border border-line/70 p-3"><BarChart height={130} points={mock} /></div>
                <div className="col-span-2 flex items-center justify-center rounded-2xl border border-line/70 p-2"><Donut size={112} center="62%" sub={t('b.title')} slices={[{ key: 'a', label: '', value: 38, color: '#16A085' }, { key: 'b', label: '', value: 24, color: '#14243A' }, { key: 'c', label: '', value: 14, color: '#F59E0B' }, { key: 'd', label: '', value: 10, color: '#3B82F6' }]} /></div></div>
            </div>
            <div className="absolute -bottom-5 -start-4 flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-lift" style={{ animation: 'rise .7s .45s both' }}><span className="flex size-10 items-center justify-center rounded-xl bg-accent/10 text-accent"><PiggyBank className="size-5" /></span><div><p className="text-xs text-muted">{t('nav.goals')}</p><p className="num text-sm font-extrabold">{fmt.pct(72)}</p></div></div>
            <p className="mt-8 text-center text-[11px] text-muted">{t('l.preview.label')}</p>
          </div>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
        <div className="mx-auto mb-12 max-w-2xl text-center"><h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">{t('l.features.title')}</h2><p className="mt-4 text-muted">{t('l.features.sub')}</p></div>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{FEATURES.map(([I, a, b], i) => (
          <div key={a} className="card group p-6 transition duration-300 hover:-translate-y-1 hover:shadow-lift" style={{ animation: `rise .5s ${i * 60}ms both` }}>
            <span className="mb-5 flex size-12 items-center justify-center rounded-2xl bg-accent/10 text-accent transition group-hover:bg-accent group-hover:text-white"><I className="size-6" strokeWidth={1.8} /></span><h3 className="text-lg font-extrabold">{t(a)}</h3><p className="mt-2 text-sm leading-relaxed text-muted">{t(b)}</p></div>))}</div>
      </section>

      <section id="security" className="scroll-mt-20 bg-navy py-20 text-white dark:bg-navy-900">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 lg:grid-cols-2">
          <div><Lock className="mb-5 size-9 text-emerald" /><h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">{t('l.sec.title')}</h2><p className="mt-4 text-white/65">{t('l.sec.sub')}</p></div>
          <ul className="space-y-3">{(['l.sec.1', 'l.sec.2', 'l.sec.3'] as const).map((k) => <li key={k} className="flex items-center gap-4 rounded-2xl bg-white/[.06] px-5 py-4 font-semibold"><Check className="size-5 shrink-0 text-emerald" />{t(k)}</li>)}</ul>
        </div>
      </section>

      <section id="pricing" className="mx-auto max-w-4xl scroll-mt-20 px-5 py-20">
        <div className="mb-12 text-center"><h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">{t('l.pricing.title')}</h2><p className="mt-4 text-muted">{t('l.pricing.sub')}</p></div>
        <div className="grid gap-5 md:grid-cols-2">
          {([['free', ['pl.f.basic', 'pl.f.limit', 'pl.f.dash', 'pl.f.budget1', 'pl.f.debt5']], ['premium', ['pl.f.unlimited', 'pl.f.analytics', 'pl.f.pdf', 'pl.f.budgets', 'pl.f.debts', 'pl.f.goals', 'pl.f.recurring', 'pl.f.backup']]] as const).map(([k, f]) => (
            <div key={k} className={k === 'premium' ? 'rounded-xl2 bg-navy p-7 text-white shadow-lift dark:bg-navy-700' : 'card p-7'}>
              <h3 className="text-lg font-extrabold">{t(`pl.${k}.t`)}</h3><p className="num mt-2 text-3xl font-extrabold">{t(`pl.${k}.price`)}</p>
              <ul className={`mt-6 space-y-3 text-sm ${k === 'premium' ? 'text-white/80' : 'text-muted'}`}>{f.map((x) => <li key={x} className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-emerald" />{t(x as TKey)}</li>)}</ul>
              <LinkButton href="/register" variant={k === 'premium' ? 'accent' : 'primary'} className="mt-7 w-full">{k === 'premium' ? t('l.soon') : t('l.cta')}</LinkButton></div>))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-20"><div className="relative overflow-hidden rounded-[2rem] bg-navy px-8 py-16 text-center text-white dark:bg-navy-700">
        <div className="pointer-events-none absolute -top-24 start-1/2 size-80 -translate-x-1/2 rounded-full bg-emerald/25 blur-3xl" /><h2 className="relative text-3xl font-extrabold md:text-4xl">{t('l.final.title')}</h2>
        <div className="relative mt-8 flex flex-wrap justify-center gap-3"><LinkButton href="/register" variant="accent" size="lg">{t('l.cta')}</LinkButton></div></div></section>
      <footer className="border-t border-line py-8 text-center text-xs text-muted">{t('l.footer')}</footer>
    </div>
  );
}
