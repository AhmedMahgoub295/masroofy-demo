'use client';
import { Moon, Sun } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth/provider';
import { cx } from '@/components/ui';

export function LangToggle({ className, onDark }: { className?: string; onDark?: boolean }) {
  const { lang, setLang } = useI18n(); const { profile, updateProfile } = useAuth();
  const next = lang === 'ar' ? 'en' : 'ar';
  return (
    <button onClick={() => { setLang(next); if (profile) void updateProfile({ language: next }); }} aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
      className={cx('inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2.5 text-[13px] font-bold transition active:scale-95', onDark ? 'text-white/80 hover:bg-white/10' : 'text-ink/80 hover:bg-sunk', className)}>
      {lang === 'ar' ? 'EN' : 'عربي'}
    </button>
  );
}
export function ThemeToggle({ className, onDark }: { className?: string; onDark?: boolean }) {
  const { resolvedTheme, setTheme } = useI18n(); const { profile, updateProfile } = useAuth();
  const next = resolvedTheme === 'dark' ? 'light' : 'dark';
  return (
    <button onClick={() => { setTheme(next); if (profile) void updateProfile({ theme: next }); }} aria-label={next === 'dark' ? 'Dark mode' : 'Light mode'}
      className={cx('inline-flex size-9 items-center justify-center rounded-lg transition active:scale-95', onDark ? 'text-white/80 hover:bg-white/10' : 'text-ink/80 hover:bg-sunk', className)}>
      {resolvedTheme === 'dark' ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
    </button>
  );
}
