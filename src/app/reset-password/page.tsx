'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth/provider';
import { AuthFrame } from '@/components/features/auth-frame';
import { Button, Field, Input } from '@/components/ui';

/** Landing page of the Supabase recovery email link. Supabase signs the user in from the URL, then they pick a new password. */
export default function ResetPage() {
  const { t } = useI18n(); const { updatePassword, status } = useAuth();
  const [pw, setPw] = useState(''); const [err, setErr] = useState(''); const [done, setDone] = useState(false); const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (pw.length < 8) return setErr(t('v.password'));
    setBusy(true); try { await updatePassword(pw); setDone(true); } catch { setErr(t('c.error')); } finally { setBusy(false); }
  };
  return (
    <AuthFrame redirectAuthed={false} title={t('auth.resetTitle')} sub={t('auth.newPassword')}>
      {done ? <div className="space-y-4"><p className="rounded-xl bg-accent/10 px-4 py-3 text-sm font-medium text-accent">{t('auth.passwordChanged')}</p><Link href="/app" className="font-bold text-accent">{t('nav.dashboard')}</Link></div> : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label={t('auth.newPassword')} error={err}>{(id, inv) => <Input id={id} type="password" dir="ltr" autoComplete="new-password" invalid={inv} value={pw} onChange={(e) => setPw(e.target.value)} />}</Field>
          <Button type="submit" size="lg" className="w-full" loading={busy} disabled={status !== 'authed'}>{t('auth.setPassword')}</Button>
        </form>)}
    </AuthFrame>
  );
}
