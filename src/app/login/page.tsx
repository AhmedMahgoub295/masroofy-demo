'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/lib/i18n';
import { AuthError, useAuth } from '@/lib/auth/provider';
import { AuthFrame } from '@/components/features/auth-frame';
import { Button, Field, Input } from '@/components/ui';
import { GoogleButton } from '@/components/features/google-button';

export default function LoginPage() {
  const { t } = useI18n(); const { signIn, startDemo } = useAuth(); const router = useRouter();
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [err, setErr] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false); const [form, setForm] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); const er: Record<string, string> = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) er.email = t('v.email'); if (!pw) er.pw = t('v.required');
    setErr(er); setForm(''); if (Object.keys(er).length) return;
    setBusy(true);
    try { await signIn(email, pw); router.replace('/app'); } catch (x) { setForm(x instanceof AuthError && x.code === 'confirm' ? t('auth.confirmEmail') : t('auth.err.invalid')); } finally { setBusy(false); }
  };
  return (
    <AuthFrame title={t('auth.welcomeBack')} sub={t('auth.loginSub')}>
      <GoogleButton onError={setForm} />
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label={t('auth.email')} error={err.email}>{(id, inv) => <Input id={id} type="email" autoComplete="email" dir="ltr" invalid={inv} value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        <Field label={t('auth.password')} error={err.pw}>{(id, inv) => <Input id={id} type="password" autoComplete="current-password" dir="ltr" invalid={inv} value={pw} onChange={(e) => setPw(e.target.value)} />}</Field>
        <div className="text-end"><Link href="/forgot-password" className="text-xs font-bold text-accent">{t('auth.forgot')}</Link></div>
        {form && <p role="alert" className="rounded-xl bg-danger/10 px-3.5 py-2.5 text-sm font-medium text-danger">{form}</p>}
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={busy}>{t('auth.login')}</Button>
      </form>
      <div className="my-5 flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line" />{t('auth.or')}<span className="h-px flex-1 bg-line" /></div>
      <Button variant="outline" size="lg" className="w-full" onClick={async () => { await startDemo(); router.replace('/app'); }}>{t('auth.demo')}</Button>
      <p className="mt-6 text-center text-sm text-muted">{t('auth.noAccount')} <Link href="/register" className="font-bold text-accent">{t('auth.register')}</Link></p>
    </AuthFrame>
  );
}
