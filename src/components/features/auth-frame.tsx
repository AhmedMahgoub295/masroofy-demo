'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShieldCheck, TrendingUp } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth/provider';
import { LangToggle, ThemeToggle } from '@/components/layout/controls';
import { Logo, Spinner } from '@/components/ui';

export function AuthFrame({ title, sub, children, redirectAuthed = true }: { title: string; sub: string; children: React.ReactNode; redirectAuthed?: boolean }) {
  const { t } = useI18n(); const { status, mode } = useAuth(); const router = useRouter();
  useEffect(() => { if (redirectAuthed && status === 'authed') router.replace('/app'); }, [status, router, redirectAuthed]);
  if (status === 'loading' || (redirectAuthed && status === 'authed')) return <div className="flex min-h-dvh items-center justify-center"><Spinner className="size-8" /></div>;
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-navy p-12 text-white lg:flex lg:flex-col lg:justify-between dark:bg-navy-900">
        <div className="pointer-events-none absolute -end-24 top-1/4 size-[28rem] rounded-full bg-emerald/20 blur-3xl" />
        <Link href="/"><Logo light /></Link>
        <div className="relative max-w-md">
          <h2 className="text-[2.6rem] font-extrabold leading-[1.15] tracking-tight">{t('brand.tagline')}</h2>
          <p className="mt-5 text-white/65">{t('l.hero.sub')}</p>
          <ul className="mt-8 space-y-3 text-sm font-semibold text-white/85">
            <li className="flex items-center gap-3"><ShieldCheck className="size-5 text-emerald" />{t('l.sec.1')}</li><li className="flex items-center gap-3"><TrendingUp className="size-5 text-emerald" />{t('l.trust3')}</li>
          </ul>
        </div>
        <p className="relative text-xs text-white/40">{t('l.footer')}</p>
      </aside>
      <main className="flex flex-col px-5 py-6 md:px-12">
        <div className="mb-8 flex items-center justify-between"><Link href="/" className="lg:invisible"><Logo /></Link><div className="flex gap-1"><LangToggle /><ThemeToggle /></div></div>
        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center pb-10 animate-rise">
          <h1 className="text-[1.75rem] font-extrabold tracking-tight">{title}</h1><p className="mb-7 mt-1.5 text-sm text-muted">{sub}</p>
          {children}
          {mode === 'local' && <p className="mt-8 rounded-xl bg-sunk px-4 py-3 text-xs text-muted">{t('auth.localNote')}</p>}
        </div>
      </main>
    </div>
  );
}
