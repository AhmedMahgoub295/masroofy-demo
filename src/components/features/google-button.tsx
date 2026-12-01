'use client';
import { useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth/provider';
import { Button } from '@/components/ui';
import { GOOGLE_ENABLED } from '@/lib/config';

const G = (
  <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
    <path fill="#4285F4" d="M23 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.16a5.27 5.27 0 0 1-2.29 3.46v2.87h3.7C21.74 18.8 23 15.8 23 12.27Z" />
    <path fill="#34A853" d="M12 23.5c3.1 0 5.7-1.03 7.57-2.79l-3.7-2.87c-1.03.69-2.34 1.1-3.87 1.1-2.98 0-5.5-2.01-6.4-4.72H1.78v2.96A11.5 11.5 0 0 0 12 23.5Z" />
    <path fill="#FBBC05" d="M5.6 14.22a6.9 6.9 0 0 1 0-4.44V6.82H1.78a11.5 11.5 0 0 0 0 10.36l3.82-2.96Z" />
    <path fill="#EA4335" d="M12 5.06c1.69 0 3.2.58 4.39 1.72l3.29-3.29C17.7 1.64 15.1.5 12 .5A11.5 11.5 0 0 0 1.78 6.82L5.6 9.78C6.5 7.07 9.02 5.06 12 5.06Z" />
  </svg>
);

/** "Continue with Google". Only in Supabase mode and only when the Google provider is enabled for the project
 *  (NEXT_PUBLIC_GOOGLE_ENABLED=true); sign-in and sign-up are the same action for Google. */
export function GoogleButton({ onError }: { onError: (msg: string) => void }) {
  const { t } = useI18n(); const { mode, signInWithGoogle } = useAuth(); const [busy, setBusy] = useState(false);
  if (mode !== 'supabase' || !GOOGLE_ENABLED) return null;
  return (
    <>
      <Button type="button" variant="outline" size="lg" className="w-full" icon={G} loading={busy}
        onClick={async () => { setBusy(true); try { await signInWithGoogle(); } catch { onError(t('auth.googleFail')); setBusy(false); } }}>
        {t('auth.google')}
      </Button>
      <div className="my-5 flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line" />{t('auth.or')}<span className="h-px flex-1 bg-line" /></div>
    </>
  );
}
