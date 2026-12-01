'use client';
import { forwardRef, useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Loader2, Lock, X } from 'lucide-react';
import Link from 'next/link';
import { useI18n } from '@/lib/i18n';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

/* ---------- Button ---------- */
type Variant = 'primary' | 'accent' | 'outline' | 'ghost' | 'danger' | 'soft';
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-navy text-white hover:bg-navy-700 shadow-sm dark:bg-accent dark:text-navy-900 dark:hover:brightness-110',
  accent: 'bg-emerald text-white hover:bg-emerald-600 shadow-sm shadow-emerald/20',
  outline: 'border border-line bg-surface text-ink hover:bg-sunk',
  ghost: 'text-ink/80 hover:bg-sunk',
  soft: 'bg-accent/10 text-accent hover:bg-accent/15',
  danger: 'bg-danger/10 text-danger hover:bg-danger/15',
};
interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> { variant?: Variant; size?: 'sm' | 'md' | 'lg'; loading?: boolean; icon?: ReactNode }
export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button({ variant = 'primary', size = 'md', loading, icon, className, children, disabled, ...p }, ref) {
  const sz = size === 'sm' ? 'h-9 px-3 text-[13px] gap-1.5' : size === 'lg' ? 'h-12 px-6 text-[15px] gap-2' : 'h-11 px-4 text-sm gap-2';
  return (
    <button ref={ref} disabled={disabled || loading} className={cx('inline-flex select-none items-center justify-center rounded-xl font-semibold transition-all duration-200 active:scale-[.97] disabled:cursor-not-allowed disabled:opacity-50', VARIANTS[variant], sz, className)} {...p}>
      {loading ? <Loader2 className="size-4 animate-spin" /> : icon}
      {children}
    </button>
  );
});
export function LinkButton({ href, variant = 'primary', size = 'md', className, children }: { href: string; variant?: Variant; size?: 'sm' | 'md' | 'lg'; className?: string; children: ReactNode }) {
  const sz = size === 'sm' ? 'h-9 px-3 text-[13px]' : size === 'lg' ? 'h-12 px-6 text-[15px]' : 'h-11 px-4 text-sm';
  return <Link href={href} className={cx('inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-200 active:scale-[.97]', VARIANTS[variant], sz, className)}>{children}</Link>;
}
export function IconButton({ label, className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return <button aria-label={label} title={label} className={cx('inline-flex size-9 items-center justify-center rounded-lg text-muted transition hover:bg-sunk hover:text-ink active:scale-95', className)} {...p}>{children}</button>;
}

/* ---------- Form ---------- */
export function Field({ label, error, hint, optional, children, className }: { label: string; error?: string; hint?: string; optional?: boolean; children: (id: string, invalid: boolean) => ReactNode; className?: string }) {
  const id = useId();
  const { t } = useI18n();
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}{optional && <span className="ms-1.5 font-normal text-muted">({t('c.optional')})</span>}</label>
      {children(id, !!error)}
      {error ? <p role="alert" className="mt-1.5 text-xs font-medium text-danger">{error}</p> : hint ? <p className="mt-1.5 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}
const inputCls = (invalid?: boolean) => cx('h-11 w-full rounded-xl border bg-surface px-3.5 text-sm text-ink placeholder:text-muted/70 transition focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/10', invalid ? 'border-danger' : 'border-line hover:border-muted/50');
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(function Input({ invalid, className, ...p }, ref) {
  return <input ref={ref} aria-invalid={invalid} className={cx(inputCls(invalid), className)} {...p} />;
});
export function Select({ invalid, className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
  return <select aria-invalid={invalid} className={cx(inputCls(invalid), 'appearance-none bg-[length:1rem] bg-[position:right_.9rem_center] bg-no-repeat pe-9 ps-3.5 rtl:bg-[position:left_.9rem_center]', className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }} {...p}>{children}</select>;
}
export function Textarea({ invalid, className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }) {
  return <textarea aria-invalid={invalid} rows={2} className={cx(inputCls(invalid), 'h-auto min-h-[5rem] py-2.5', className)} {...p} />;
}
/** Money input: free text so Arabic-Indic digits and decimal separators work on every keyboard. */
export function AmountInput({ value, onChange, invalid, id, currency }: { value: string; onChange: (v: string) => void; invalid?: boolean; id?: string; currency: string }) {
  return (
    <div className="relative">
      <Input id={id} inputMode="decimal" autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} invalid={invalid} placeholder="0.00" className="num pe-16 text-base font-semibold" />
      <span className="pointer-events-none absolute inset-y-0 end-3.5 flex items-center text-xs font-bold tracking-wide text-muted">{currency}</span>
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options, className, size = 'md', full }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode; tone?: string }[]; className?: string; size?: 'sm' | 'md'; full?: boolean }) {
  return (
    <div role="tablist" className={cx('inline-flex max-w-full gap-1 overflow-x-auto max-sm:[&>button]:flex-1 rounded-xl bg-sunk p-1', full && 'flex w-full', className)}>
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}
          className={cx('whitespace-nowrap rounded-lg font-semibold transition-all duration-200', full && 'flex-1', size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-[13px] max-sm:px-1 max-sm:text-xs',
            value === o.value ? cx('bg-surface shadow-sm', o.tone ?? 'text-ink') : 'text-muted hover:text-ink')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Display ---------- */
export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'good' | 'warn' | 'bad' | 'brand'; children: ReactNode }) {
  const m = { neutral: 'bg-sunk text-muted', good: 'bg-accent/12 text-accent', warn: 'bg-warn/15 text-warn', bad: 'bg-danger/12 text-danger', brand: 'bg-navy text-white dark:bg-accent dark:text-navy-900' };
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold', m[tone])}>{children}</span>;
}
export function Progress({ pct, tone = 'accent', height = 'h-2' }: { pct: number; tone?: 'accent' | 'warn' | 'danger' | 'navy'; height?: string }) {
  const c = { accent: 'bg-accent', warn: 'bg-warn', danger: 'bg-danger', navy: 'bg-ink' }[tone];
  return (
    <div className={cx('w-full overflow-hidden rounded-full bg-sunk', height)} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cx('h-full rounded-full transition-[width] duration-700 ease-out', c)} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
    </div>
  );
}
export function EmptyState({ icon, title, sub, action }: { icon: ReactNode; title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-4 flex size-16 items-center justify-center rounded-2xl bg-accent/10 text-accent">{icon}</div>
      <h3 className="text-base font-bold">{title}</h3>
      {sub && <p className="mt-1.5 max-w-xs text-sm text-muted">{sub}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
export function Spinner({ className }: { className?: string }) { return <Loader2 className={cx('animate-spin text-accent', className ?? 'size-6')} />; }
export function PageLoading() {
  return <div className="space-y-4" aria-busy="true"><div className="skeleton h-9 w-48" /><div className="grid gap-4 md:grid-cols-3"><div className="skeleton h-32" /><div className="skeleton h-32" /><div className="skeleton h-32" /></div><div className="skeleton h-72" /></div>;
}
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useI18n();
  return <div className="card flex flex-col items-center gap-3 p-10 text-center"><p className="text-sm text-danger">{message}</p>{onRetry && <Button variant="outline" onClick={onRetry}>{t('c.retry')}</Button>}</div>;
}
export function LockCard({ title, sub, onUpgrade }: { title: string; sub?: string; onUpgrade: () => void }) {
  const { t } = useI18n();
  return (
    <div className="card flex flex-col items-center gap-3 border-dashed p-8 text-center">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-navy text-white dark:bg-accent dark:text-navy-900"><Lock className="size-5" /></div>
      <div><p className="font-bold">{title}</p>{sub && <p className="mt-1 text-sm text-muted">{sub}</p>}</div>
      <Button variant="accent" size="sm" onClick={onUpgrade}>{t('c.upgrade')}</Button>
    </div>
  );
}

/* ---------- Modal / Sheet ---------- */
export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    const first = ref.current?.querySelector<HTMLElement>('input:not([type=hidden]), select, textarea');
    first?.focus({ preventScroll: true });
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center md:items-center md:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 animate-fade bg-navy-900/55 backdrop-blur-[2px]" onClick={onClose} />
      <div ref={ref} className={cx('relative flex max-h-[92dvh] w-full animate-sheet flex-col rounded-t-[1.75rem] bg-surface shadow-lift md:rounded-3xl', wide ? 'md:max-w-2xl' : 'md:max-w-lg')}>
        <div className="flex items-center justify-between gap-4 px-6 pb-3 pt-5">
          <h2 className="text-lg font-extrabold">{title}</h2>
          <IconButton label={t('c.close')} onClick={onClose}><X className="size-5" /></IconButton>
        </div>
        <div className="overflow-y-auto px-6 pb-4 pt-1">{children}</div>
        {footer && <div className="flex gap-3 border-t border-line/70 px-6 py-4">{footer}</div>}
      </div>
    </div>
  );
}
export function ConfirmDialog({ open, onClose, onConfirm, message, confirmLabel }: { open: boolean; onClose: () => void; onConfirm: () => void | Promise<void>; message: string; confirmLabel?: string }) {
  const { t } = useI18n();
  return (
    <Modal open={open} onClose={onClose} title={t('c.confirm')} footer={<><Button variant="outline" className="flex-1" onClick={onClose}>{t('c.cancel')}</Button><Button variant="danger" className="flex-1" onClick={async () => { await onConfirm(); onClose(); }}>{confirmLabel ?? t('c.delete')}</Button></>}>
      <p className="py-2 text-sm text-muted">{message}</p>
    </Modal>
  );
}

/* ---------- Layout bits ---------- */
export function PageHeader({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3 animate-rise">
      <div><h1 className="text-2xl font-extrabold tracking-tight md:text-[1.7rem]">{title}</h1>{sub && <p className="mt-1 text-sm text-muted">{sub}</p>}</div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-[15px] font-extrabold">{children}</h2>{action}</div>;
}
export function Logo({ className, light }: { className?: string; light?: boolean }) {
  const { t } = useI18n();
  return (
    <span className={cx('inline-flex items-center gap-2.5', className)}>
      <svg viewBox="0 0 40 40" className="size-9 shrink-0" aria-hidden>
        <rect width="40" height="40" rx="11" fill="#16A085" />
        <path d="M9 28V15.5c0-1 .8-1.7 1.7-1.5 1 .2 1.5.8 2.3 1.9l3.6 5.3c.5.7 1.4.7 1.9 0l3.6-5.3c.8-1.1 1.3-1.7 2.3-1.9.9-.2 1.7.5 1.7 1.5V28" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="31" cy="12" r="2.6" fill="#14243A" opacity=".85" />
      </svg>
      <span className={cx('text-[19px] font-extrabold leading-none tracking-tight', light ? 'text-white' : 'text-ink')}>{t('brand.name')}</span>
    </span>
  );
}
