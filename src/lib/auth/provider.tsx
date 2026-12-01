'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Profile } from '../types';
import { useI18n } from '../i18n';
import { allowPlanSimulation, getSupabase, isSupabaseConfigured } from '../supabase';
import { LS, LocalRepository, readJSON, writeJSON } from '../data/local';
import { SupabaseRepository } from '../data/supabase-repo';
import type { Repository } from '../data/repository';
import { buildDemoData, defaultStructure } from '../data/demo';
import { todayISO } from '../finance/dates';
import { appUrl } from '../config';
import { createUser, normEmail, setUserPassword, userExists, verifyUser } from './local';

export type AuthStatus = 'loading' | 'anon' | 'authed';
export type AuthErrorCode = 'invalid' | 'exists' | 'notFound' | 'generic' | 'confirm';
interface AuthCtx {
  status: AuthStatus; profile: Profile | null; repo: Repository | null; mode: 'local' | 'supabase'; canSimulatePlan: boolean;
  signIn(email: string, pw: string): Promise<void>;
  signInWithGoogle(): Promise<void>;
  signUp(name: string, email: string, pw: string): Promise<{ needsConfirmation: boolean }>;
  signOut(): Promise<void>;
  requestReset(email: string): Promise<'sent' | 'local'>;
  localReset(email: string, pw: string): Promise<void>;
  updatePassword(pw: string): Promise<void>;
  updateProfile(patch: Partial<Profile>): Promise<void>;
  startDemo(): Promise<void>;
  setPlan(plan: Profile['plan']): Promise<void>;
}
const Ctx = createContext<AuthCtx | null>(null);
export class AuthError extends Error { constructor(public code: AuthErrorCode) { super(code); } }
const DEMO_ID = 'demo';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { lang, theme, currency, setLang, setTheme, setCurrency } = useI18n();
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [repo, setRepo] = useState<Repository | null>(null);
  const prefs = useRef({ lang, theme });
  const uidRef = useRef<string | null>(null);
  prefs.current = { lang, theme };

  const applyProfile = useCallback((p: Profile, r: Repository) => {
    setProfile(p); setRepo(r); setStatus('authed');
    setLang(p.language); setTheme(p.theme); setCurrency(p.currency);
  }, [setLang, setTheme, setCurrency]);

  const newProfile = (id: string, name: string, email: string, extra: Partial<Profile> = {}): Profile => ({
    id, name, email, currency: 'EGP', language: prefs.current.lang, theme: prefs.current.theme, plan: 'free', weekStart: 6, ...extra,
  });

  /* ----- restore session ----- */
  useEffect(() => {
    let cancelled = false;
    const sid = readJSON<string | null>(LS.session, null);
    const restoreLocal = (id: string) => {
      const p = readJSON<Profile | null>(LS.profile(id), null);
      if (p) { applyProfile(p, new LocalRepository(id)); return true; }
      return false;
    };
    if (sid === DEMO_ID && restoreLocal(DEMO_ID)) return;
    if (!isSupabaseConfigured) {
      if (!(sid && restoreLocal(sid))) setStatus('anon');
      return;
    }
    const sb = getSupabase();
    const load = async (uid: string, email: string, meta?: string) => {
      if (uidRef.current === uid) return; // token refreshes and tab re-focus fire SIGNED_IN again: do not rebuild the session
      uidRef.current = uid;
      localStorage.removeItem(LS.session); // a leftover demo/local session must not win over a real account on the next visit
      const { data } = await sb.from('profiles').select('*').eq('id', uid).maybeSingle();
      if (cancelled) return;
      const p: Profile = data
        ? { id: uid, name: data.full_name ?? '', email, currency: data.currency ?? 'EGP', language: data.language ?? 'ar', theme: data.theme ?? 'system', plan: data.plan ?? 'free', weekStart: data.week_start ?? 6 }
        : newProfile(uid, meta ?? '', email);
      applyProfile(p, new SupabaseRepository(sb, uid));
    };
    sb.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      const s = data.session;
      if (s) void load(s.user.id, s.user.email ?? '', s.user.user_metadata?.full_name);
      else setStatus('anon');
    });
    const { data: sub } = sb.auth.onAuthStateChange((evt, s) => {
      if (evt === 'SIGNED_OUT') { uidRef.current = null; setProfile(null); setRepo(null); setStatus('anon'); }
      else if (evt === 'SIGNED_IN' && s) void load(s.user.id, s.user.email ?? '', s.user.user_metadata?.full_name);
    });
    return () => { cancelled = true; sub.subscription.unsubscribe(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signIn: AuthCtx['signIn'] = async (email, pw) => {
    if (isSupabaseConfigured) {
      const { error } = await getSupabase().auth.signInWithPassword({ email: normEmail(email), password: pw });
      if (error) throw new AuthError(/confirm/i.test(error.message) ? 'confirm' : 'invalid');
      return;
    }
    try {
      const u = await verifyUser(email, pw);
      writeJSON(LS.session, u.id);
      const p = readJSON<Profile>(LS.profile(u.id), newProfile(u.id, u.name, u.email));
      applyProfile(p, new LocalRepository(u.id));
    } catch { throw new AuthError('invalid'); }
  };

  const signInWithGoogle: AuthCtx['signInWithGoogle'] = async () => {
    if (!isSupabaseConfigured) throw new AuthError('generic');
    const { error } = await getSupabase().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: appUrl('/app'), queryParams: { prompt: 'select_account' } } });
    if (error) throw new AuthError('generic');
  };

  const signUp: AuthCtx['signUp'] = async (name, email, pw) => {
    if (isSupabaseConfigured) {
      const { data, error } = await getSupabase().auth.signUp({ email: normEmail(email), password: pw, options: { data: { full_name: name, language: lang }, emailRedirectTo: appUrl('/login') } });
      if (error) throw new AuthError(/registered|exists/i.test(error.message) ? 'exists' : 'generic');
      return { needsConfirmation: !data.session };
    }
    try {
      const u = await createUser(name, email, pw);
      const r = new LocalRepository(u.id);
      const s = defaultStructure();
      await r.replaceAll({ ...(await r.load()), ...s });
      const p = newProfile(u.id, u.name, u.email);
      await r.saveProfile(p);
      writeJSON(LS.session, u.id);
      applyProfile(p, r);
      return { needsConfirmation: false };
    } catch (e) { throw new AuthError(e instanceof Error && e.message === 'exists' ? 'exists' : 'generic'); }
  };

  const signOut = async () => {
    if (isSupabaseConfigured && profile && !profile.demo) { uidRef.current = null; await getSupabase().auth.signOut(); }
    localStorage.removeItem(LS.session);
    setProfile(null); setRepo(null); setStatus('anon');
  };

  const requestReset: AuthCtx['requestReset'] = async (email) => {
    if (isSupabaseConfigured) {
      const { error } = await getSupabase().auth.resetPasswordForEmail(normEmail(email), { redirectTo: appUrl('/reset-password') });
      if (error) throw new AuthError('generic');
      return 'sent';
    }
    if (!userExists(email)) throw new AuthError('notFound');
    return 'local';
  };
  const localReset: AuthCtx['localReset'] = async (email, pw) => {
    try { await setUserPassword(email, pw); } catch { throw new AuthError('notFound'); }
  };
  const updatePassword: AuthCtx['updatePassword'] = async (pw) => {
    if (isSupabaseConfigured) {
      const { error } = await getSupabase().auth.updateUser({ password: pw });
      if (error) throw new AuthError('generic');
    } else if (profile) await setUserPassword(profile.email, pw);
  };

  const updateProfile: AuthCtx['updateProfile'] = async (patch) => {
    if (!profile || !repo) return;
    const next = { ...profile, ...patch };
    await repo.saveProfile(next);
    setProfile(next);
    if (patch.language) setLang(patch.language);
    if (patch.theme) setTheme(patch.theme);
    if (patch.currency) setCurrency(patch.currency);
  };

  const setPlan: AuthCtx['setPlan'] = async (plan) => {
    if (!profile) return;
    if (isSupabaseConfigured && !profile.demo) {
      const { error } = await getSupabase().rpc('simulate_plan', { p_plan: plan });
      if (error) throw new Error(error.message);
      setProfile({ ...profile, plan });
    } else {
      const next = { ...profile, plan };
      await repo?.saveProfile(next);
      setProfile(next);
    }
  };

  const startDemo = async () => {
    const r = new LocalRepository(DEMO_ID);
    await r.replaceAll(buildDemoData(todayISO(), prefs.current.lang));
    const p = newProfile(DEMO_ID, prefs.current.lang === 'ar' ? 'زائر تجريبي' : 'Demo visitor', 'demo@masroofy.app', { plan: 'premium', demo: true });
    await r.saveProfile(p);
    writeJSON(LS.session, DEMO_ID);
    applyProfile(p, r);
  };

  const value = useMemo<AuthCtx>(() => ({
    status, profile, repo, mode: isSupabaseConfigured ? 'supabase' : 'local', canSimulatePlan: !isSupabaseConfigured || allowPlanSimulation || !!profile?.demo,
    signIn, signInWithGoogle, signUp, signOut, requestReset, localReset, updatePassword, updateProfile, startDemo, setPlan,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [status, profile, repo]);
  void currency;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useAuth() { const c = useContext(Ctx); if (!c) throw new Error('useAuth outside provider'); return c; }
