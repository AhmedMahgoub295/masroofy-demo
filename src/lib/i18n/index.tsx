'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Lang, Theme } from '../types';
import { DICT, type TKey } from './dict';
import { makeFormatters, type Fmt } from '../format';

type Vars = Record<string, string | number>;
interface Ctx {
  lang: Lang; dir: 'rtl' | 'ltr'; isRtl: boolean; theme: Theme; resolvedTheme: 'light' | 'dark';
  currency: string; fmt: Fmt;
  t: (k: TKey, vars?: Vars) => string;
  setLang: (l: Lang) => void; setTheme: (t: Theme) => void; setCurrency: (c: string) => void;
}
const I18nCtx = createContext<Ctx | null>(null);
const COOKIE_OPTS = 'path=/; max-age=31536000; samesite=lax';

export function I18nProvider({ initialLang, initialTheme, children }: { initialLang: Lang; initialTheme: Theme; children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const [theme, setThemeState] = useState<Theme>(initialTheme);
  const [currency, setCurrency] = useState('EGP');
  const [sysDark, setSysDark] = useState(false);
  // static export has no server cookies: read the saved choice right after mount
  useEffect(() => {
    const l = document.cookie.match(/masroofy-lang=(\w+)/)?.[1]; if (l === 'en' || l === 'ar') setLangState(l);
    const th = document.cookie.match(/masroofy-theme=(\w+)/)?.[1]; if (th === 'light' || th === 'dark' || th === 'system') setThemeState(th);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    setSysDark(mq.matches);
    const h = (e: MediaQueryListEvent) => setSysDark(e.matches);
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, []);
  const resolvedTheme = theme === 'system' ? (sysDark ? 'dark' : 'light') : theme;
  const dir = lang === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    const el = document.documentElement;
    el.lang = lang; el.dir = dir; el.dataset.theme = resolvedTheme;
  }, [lang, dir, resolvedTheme]);

  const setLang = useCallback((l: Lang) => { setLangState(l); document.cookie = `masroofy-lang=${l}; ${COOKIE_OPTS}`; }, []);
  const setTheme = useCallback((t: Theme) => { setThemeState(t); document.cookie = `masroofy-theme=${t}; ${COOKIE_OPTS}`; }, []);
  const t = useCallback((k: TKey, vars?: Vars) => {
    let s: string = DICT[k][lang === 'ar' ? 0 : 1];
    if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace(`{${a}}`, String(b));
    return s;
  }, [lang]);
  const fmt = useMemo(() => makeFormatters(lang, currency), [lang, currency]);
  const value = useMemo(() => ({ lang, dir, isRtl: lang === 'ar', theme, resolvedTheme, currency, fmt, t, setLang, setTheme, setCurrency } as Ctx),
    [lang, dir, theme, resolvedTheme, currency, fmt, t, setLang, setTheme]);
  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>;
}
export function useI18n() {
  const c = useContext(I18nCtx);
  if (!c) throw new Error('useI18n outside provider');
  return c;
}
export type { TKey };
