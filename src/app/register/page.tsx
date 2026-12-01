'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/lib/i18n';
import { AuthError, useAuth } from '@/lib/auth/provider';
import { AuthFrame } from '@/components/features/auth-frame';
import { Button, Field, Input } from '@/components/ui';
import { GoogleButton } from '@/components/features/google-button';

export default function RegisterPage() {
  const { t } = useI18n(); const { signUp } = useAuth(); const router = useRouter();
  const [v, setV] = useState({ name: '', email: '', pw: '', pw2: '' }); const [err, setErr] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false); const [form, setForm] = useState(''); const [info, setInfo] = useState('');
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); const er: Record<string, string> = {};
    if (!v.name.trim()) er.name = t('v.required'); if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) er.email = t('v.email');
    if (v.pw.length < 8) er.pw = t('v.password'); if (v.pw2 !== v.pw) er.pw2 = t('v.match');
    setErr(er); setForm(''); if (Object.keys(er).length) return;
    setBusy(true);
    try { const r = await signUp(v.name, v.email, v.pw); if (r.needsConfirmation) setInfo(t('auth.confirmEmail')); else router.replace('/app'); }
    catch (x) { setForm(x instanceof AuthError && x.code === 'exists' ? t('auth.err.exists') : t('c.error')); } finally { setBusy(false); }
  };
  return (
    <AuthFrame title={t('auth.registerTitle')} sub={t('auth.registerSub')}>
      {info ? <div className="space-y-4"><p className="rounded-xl bg-accent/10 px-4 py-3 text-sm font-medium text-accent">{info}</p><Link href="/login" className="font-bold text-accent">{t('auth.backToLogin')}</Link></div> : (
        <><GoogleButton onError={setForm} />
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label={t('auth.name')} error={err.name}>{(id, inv) => <Input id={id} autoComplete="name" invalid={inv} value={v.name} onChange={set('name')} />}</Field>
          <Field label={t('auth.email')} error={err.email}>{(id, inv) => <Input id={id} type="email" autoComplete="email" dir="ltr" invalid={inv} value={v.email} onChange={set('email')} />}</Field>
          <Field label={t('auth.password')} error={err.pw}>{(id, inv) => <Input id={id} type="password" autoComplete="new-password" dir="ltr" invalid={inv} value={v.pw} onChange={set('pw')} />}</Field>
          <Field label={t('auth.confirm')} error={err.pw2}>{(id, inv) => <Input id={id} type="password" autoComplete="new-password" dir="ltr" invalid={inv} value={v.pw2} onChange={set('pw2')} />}</Field>
          {form && <p role="alert" className="rounded-xl bg-danger/10 px-3.5 py-2.5 text-sm font-medium text-danger">{form}</p>}
          <Button type="submit" variant="accent" size="lg" className="w-full" loading={busy}>{t('auth.register')}</Button>
        </form></>)}
      <p className="mt-6 text-center text-sm text-muted">{t('auth.haveAccount')} <Link href="/login" className="font-bold text-accent">{t('auth.login')}</Link></p>
    </AuthFrame>
  );
}
