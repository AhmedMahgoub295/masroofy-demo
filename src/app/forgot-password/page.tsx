'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useI18n } from '@/lib/i18n';
import { AuthError, useAuth } from '@/lib/auth/provider';
import { AuthFrame } from '@/components/features/auth-frame';
import { Button, Field, Input } from '@/components/ui';

export default function ForgotPage() {
  const { t } = useI18n(); const { requestReset, localReset, mode } = useAuth();
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [stage, setStage] = useState<'email' | 'sent' | 'local' | 'done'>('email'); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErr(t('v.email'));
    if (stage === 'local' && pw.length < 8) return setErr(t('v.password'));
    setBusy(true);
    try {
      if (stage === 'local') { await localReset(email, pw); setStage('done'); }
      else { const r = await requestReset(email); setStage(r === 'sent' ? 'sent' : 'local'); }
    } catch (x) { setErr(x instanceof AuthError && x.code === 'notFound' ? t('auth.err.notFound') : t('c.error')); } finally { setBusy(false); }
  };
  return (
    <AuthFrame title={t('auth.resetTitle')} sub={mode === 'local' ? t('auth.resetSubLocal') : t('auth.resetSub')}>
      {stage === 'sent' || stage === 'done' ? <div className="space-y-4"><p className="rounded-xl bg-accent/10 px-4 py-3 text-sm font-medium text-accent">{stage === 'sent' ? t('auth.linkSent') : t('auth.passwordChanged')}</p><Link href="/login" className="font-bold text-accent">{t('auth.backToLogin')}</Link></div> : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label={t('auth.email')}>{(id, inv) => <Input id={id} type="email" dir="ltr" invalid={inv} value={email} readOnly={stage === 'local'} onChange={(e) => setEmail(e.target.value)} />}</Field>
          {stage === 'local' && <Field label={t('auth.newPassword')}>{(id) => <Input id={id} type="password" dir="ltr" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />}</Field>}
          {err && <p role="alert" className="rounded-xl bg-danger/10 px-3.5 py-2.5 text-sm font-medium text-danger">{err}</p>}
          <Button type="submit" variant="primary" size="lg" className="w-full" loading={busy}>{stage === 'local' ? t('auth.setPassword') : t('auth.sendLink')}</Button>
          <Link href="/login" className="block text-center text-sm font-bold text-accent">{t('auth.backToLogin')}</Link>
        </form>)}
    </AuthFrame>
  );
}
