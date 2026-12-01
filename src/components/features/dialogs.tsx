'use client';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { ImagePlus, Repeat, X, Lock } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth/provider';
import { LimitError, useLookups, useStore } from '@/lib/data/store';
import { AmountInput, Button, ConfirmDialog, Field, Input, Modal, Segmented, Select, Textarea, cx } from '@/components/ui';
import { useToast } from '@/components/ui/toast';
import { IconBubble } from '@/components/ui/icons';
import { ICONS, PALETTE } from '@/lib/categories';
import { parseAmount } from '@/lib/finance/money';
import { nextOccurrence } from '@/lib/finance/dates';
import { dueOccurrences } from '@/lib/finance/recurring';
import { debtView } from '@/lib/finance/calc';
import { canAddBudget, canAddDebt, hasFeature } from '@/lib/plans';
import { uid } from '@/lib/id';
import type { Account, AccountType, Budget, Category, Contribution, Debt, DebtPayment, Frequency, Goal, PayMethod, Recurring, Transaction, TxType } from '@/lib/types';
import type { TKey } from '@/lib/i18n/dict';

export type DialogState =
  | { kind: 'tx'; type?: TxType; edit?: Transaction }
  | { kind: 'debt'; direction?: Debt['direction']; edit?: Debt }
  | { kind: 'payment'; debtId: string }
  | { kind: 'budget'; edit?: Budget }
  | { kind: 'goal'; edit?: Goal }
  | { kind: 'contribute'; goalId: string }
  | { kind: 'category'; edit?: Category; catKind?: 'income' | 'expense' }
  | { kind: 'account'; edit?: Account }
  | { kind: 'delete'; message: string; run: () => Promise<void>; confirmLabel?: string }
  | null;

const DialogCtx = createContext<{ open: (d: NonNullable<DialogState>) => void; close: () => void }>({ open: () => {}, close: () => {} });
export const useDialogs = () => useContext(DialogCtx);

export function DialogProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DialogState>(null);
  const close = useCallback(() => setState(null), []);
  const value = useMemo(() => ({ open: (d: NonNullable<DialogState>) => setState(d), close }), [close]);
  return (
    <DialogCtx.Provider value={value}>
      {children}
      {state?.kind === 'tx' && <TransactionDialog state={state} onClose={close} />}
      {state?.kind === 'debt' && <DebtDialog state={state} onClose={close} />}
      {state?.kind === 'payment' && <PaymentDialog debtId={state.debtId} onClose={close} />}
      {state?.kind === 'budget' && <BudgetDialog edit={state.edit} onClose={close} />}
      {state?.kind === 'goal' && <GoalDialog edit={state.edit} onClose={close} />}
      {state?.kind === 'contribute' && <ContributeDialog goalId={state.goalId} onClose={close} />}
      {state?.kind === 'category' && <CategoryDialog edit={state.edit} catKind={state.catKind} onClose={close} />}
      {state?.kind === 'account' && <AccountDialog edit={state.edit} onClose={close} />}
      {state?.kind === 'delete' && <ConfirmDialog open onClose={close} message={state.message} onConfirm={state.run} confirmLabel={state.confirmLabel} />}
    </DialogCtx.Provider>
  );
}

/* ---------- shared bits ---------- */
type Errors = Record<string, string | undefined>;
const todayStr = (d: string) => d;
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
function useSubmit(onClose: () => void, savedMsg?: TKey) {
  const { t } = useI18n(); const toast = useToast(); const router = useRouter();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try { await fn(); toast(t(savedMsg ?? 'c.saved')); onClose(); }
    catch (e) {
      if (e instanceof LimitError) toast(t('tx.limit'), 'error', { label: t('c.upgrade'), run: () => router.push('/app/settings#plan') });
      else if (e instanceof Error && e.message === 'storage-full') toast(t('tx.fileBig'), 'error');
      else toast(t('c.error'), 'error');
    } finally { setBusy(false); }
  };
  return { busy, run };
}
function FormFooter({ onClose, busy, label, form }: { onClose: () => void; busy: boolean; label?: string; form: string }) {
  const { t } = useI18n();
  return <><Button type="button" variant="outline" className="flex-1" onClick={onClose}>{t('c.cancel')}</Button><Button type="submit" form={form} variant="accent" className="flex-[1.4]" loading={busy}>{label ?? t('c.save')}</Button></>;
}

async function compressImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const max = 900, k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.65);
  } finally { URL.revokeObjectURL(url); }
}

/* ---------- Transaction ---------- */
function TransactionDialog({ state, onClose }: { state: Extract<DialogState, { kind: 'tx' }>; onClose: () => void }) {
  const { t, fmt } = useI18n(); const { profile } = useAuth(); const toast = useToast();
  const { data, addTransaction, upsert, today } = useStore(); const { catName, accName } = useLookups();
  const e = state.edit;
  const [type, setType] = useState<TxType>(e?.type ?? state.type ?? 'expense');
  const [amount, setAmount] = useState(e ? String(e.amount) : '');
  const [categoryId, setCategoryId] = useState<string>(e?.categoryId ?? '');
  const [accountId, setAccountId] = useState(e?.accountId ?? data.accounts[0]?.id ?? '');
  const [toAccountId, setTo] = useState(e?.toAccountId ?? data.accounts[1]?.id ?? '');
  const [date, setDate] = useState(e?.date ?? today);
  const [method, setMethod] = useState<PayMethod>(e?.method ?? 'cash');
  const [description, setDescription] = useState(e?.description ?? '');
  const [notes, setNotes] = useState(e?.notes ?? '');
  const [receipt, setReceipt] = useState<string | null>(e?.receipt ?? null);
  const [repeat, setRepeat] = useState(false);
  const [freq, setFreq] = useState<Frequency>('monthly');
  const [errors, setErrors] = useState<Errors>({});
  const { busy, run } = useSubmit(onClose);
  const canRepeat = !e && type !== 'transfer' && !!profile && hasFeature(profile.plan, 'recurring');
  const cats = data.categories.filter((c) => c.kind === (type === 'income' ? 'income' : 'expense'));
  const title = e ? t('tx.edit') : type === 'income' ? t('tx.newIncome') : type === 'expense' ? t('tx.newExpense') : t('tx.newTransfer');

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const amt = parseAmount(amount); const er: Errors = {};
    if (!amt || amt <= 0) er.amount = t('v.amount'); else if (amt > 999999999) er.amount = t('v.max');
    if (!isDate(date)) er.date = t('v.date');
    if (!accountId) er.account = t('v.required');
    if (type === 'transfer' && (!toAccountId || toAccountId === accountId)) er.to = t('v.differentAccount');
    setErrors(er); if (Object.keys(er).length) return;
    const base = { type, amount: amt!, categoryId: type === 'transfer' ? null : categoryId || null, accountId, toAccountId: type === 'transfer' ? toAccountId : null, date, method, description: description.trim(), notes: notes.trim() || undefined, receipt };
    void run(async () => {
      if (e) await upsert('transactions', { ...e, ...base });
      else if (repeat && canRepeat) {
        const rule: Recurring = { id: uid(), type: type as 'income' | 'expense', amount: amt!, categoryId: base.categoryId, accountId, method, description: base.description, frequency: freq, startDate: date, nextDate: date, endDate: null, active: true };
        const res = dueOccurrences(rule, today, uid, new Date().toISOString());
        await upsert('recurring', res.rule);
        for (const tx of res.transactions) await upsert('transactions', { ...tx, notes: base.notes, receipt });
      } else await addTransaction(base);
    });
  };
  const pickFile = async (f?: File) => { if (!f) return; try { setReceipt(await compressImage(f)); } catch { toast(t('tx.fileBig'), 'error'); } };
  const clr = (k: string) => setErrors((x) => ({ ...x, [k]: undefined }));
  return (
    <Modal open onClose={onClose} title={title} footer={<FormFooter onClose={onClose} busy={busy} form="tx-form" />}>
      <form id="tx-form" onSubmit={submit} className="space-y-4 pb-2" noValidate>
        {!e && <Segmented full value={type} onChange={(v) => { setType(v); setCategoryId(''); }} options={[{ value: 'expense', label: t('t.expense'), tone: 'text-danger' }, { value: 'income', label: t('t.income'), tone: 'text-accent' }, { value: 'transfer', label: t('t.transfer') }]} />}
        <Field label={t('c.amount')} error={errors.amount}>{(id, inv) => <AmountInput id={id} invalid={inv} value={amount} currency={fmt.currency} onChange={(v) => { setAmount(v); clr('amount'); }} />}</Field>
        {type !== 'transfer' && (
          <Field label={t('tx.category')}>{(id) => (
            <Select id={id} value={categoryId} onChange={(ev) => setCategoryId(ev.target.value)}>
              <option value="">{t('cat.uncategorized')}</option>{cats.map((c) => <option key={c.id} value={c.id}>{catName(c.id)}</option>)}
            </Select>)}
          </Field>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={type === 'transfer' ? t('tx.fromAccount') : t('tx.account')} error={errors.account}>{(id, inv) => <Select id={id} invalid={inv} value={accountId} onChange={(ev) => setAccountId(ev.target.value)}>{data.accounts.map((a) => <option key={a.id} value={a.id}>{accName(a.id)}</option>)}</Select>}</Field>
          {type === 'transfer'
            ? <Field label={t('tx.toAccount')} error={errors.to}>{(id, inv) => <Select id={id} invalid={inv} value={toAccountId} onChange={(ev) => { setTo(ev.target.value); clr('to'); }}>{data.accounts.map((a) => <option key={a.id} value={a.id}>{accName(a.id)}</option>)}</Select>}</Field>
            : <Field label={t('tx.method')}>{(id) => <Select id={id} value={method} onChange={(ev) => setMethod(ev.target.value as PayMethod)}>{(['cash', 'card', 'bank', 'wallet'] as const).map((m) => <option key={m} value={m}>{t(`m.${m}`)}</option>)}</Select>}</Field>}
        </div>
        <Field label={t('c.date')} error={errors.date}>{(id, inv) => <Input id={id} type="date" invalid={inv} value={todayStr(date)} onChange={(ev) => { setDate(ev.target.value); clr('date'); }} />}</Field>
        <Field label={t('tx.description')} optional>{(id) => <Input id={id} value={description} maxLength={120} onChange={(ev) => setDescription(ev.target.value)} />}</Field>
        <Field label={t('c.notes')} optional>{(id) => <Textarea id={id} value={notes} maxLength={500} onChange={(ev) => setNotes(ev.target.value)} />}</Field>
        {type !== 'transfer' && (
          <div>
            <span className="label">{t('tx.receipt')} <span className="font-normal text-muted">({t('c.optional')})</span></span>
            {receipt ? (
              <div className="flex items-center gap-3 rounded-xl border border-line p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={receipt} alt="" className="size-14 rounded-lg object-cover" />
                <Button type="button" variant="ghost" size="sm" icon={<X className="size-4" />} onClick={() => setReceipt(null)}>{t('tx.removeReceipt')}</Button>
              </div>
            ) : (
              <label className="flex h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line text-sm font-semibold text-muted transition hover:border-accent hover:text-accent">
                <ImagePlus className="size-5" />{t('tx.attach')}
                <input type="file" accept="image/*" className="sr-only" onChange={(ev) => pickFile(ev.target.files?.[0])} />
              </label>
            )}
          </div>
        )}
        {!e && type !== 'transfer' && (
          <div className="rounded-xl bg-sunk p-3.5">
            <label className="flex cursor-pointer items-center gap-3">
              <input type="checkbox" className="size-4 accent-[#16A085]" checked={repeat} disabled={!canRepeat} onChange={(ev) => setRepeat(ev.target.checked)} />
              <span className="flex-1 text-sm font-semibold">{t('tx.repeat')}</span>
              {canRepeat ? <Repeat className="size-4 text-muted" /> : <span className="flex items-center gap-1 text-[11px] font-bold text-muted"><Lock className="size-3.5" />{t('c.premium')}</span>}
            </label>
            {repeat && canRepeat && <div className="mt-3"><Segmented size="sm" value={freq} onChange={setFreq} options={[{ value: 'weekly', label: t('tx.weekly') }, { value: 'monthly', label: t('tx.monthly') }, { value: 'yearly', label: t('tx.yearly') }]} /></div>}
          </div>
        )}
      </form>
    </Modal>
  );
}

/* ---------- Debt ---------- */
function DebtDialog({ state, onClose }: { state: Extract<DialogState, { kind: 'debt' }>; onClose: () => void }) {
  const { t, fmt } = useI18n(); const { profile } = useAuth(); const { data, upsert, today } = useStore();
  const e = state.edit;
  const [direction, setDirection] = useState<Debt['direction']>(e?.direction ?? state.direction ?? 'receivable');
  const [party, setParty] = useState(e?.party ?? ''); const [amount, setAmount] = useState(e ? String(e.amount) : '');
  const [date, setDate] = useState(e?.date ?? today); const [dueDate, setDue] = useState(e?.dueDate ?? ''); const [notes, setNotes] = useState(e?.notes ?? '');
  const [errors, setErrors] = useState<Errors>({}); const { busy, run } = useSubmit(onClose); const toast = useToast();
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault(); const amt = parseAmount(amount); const er: Errors = {};
    if (!party.trim()) er.party = t('v.required');
    if (!amt || amt <= 0) er.amount = t('v.amount');
    if (e && amt) { const paid = debtView(e, data.debtPayments, today).paid; if (amt < paid) er.amount = t('db.maxPay'); }
    if (!isDate(date)) er.date = t('v.date');
    if (dueDate && !isDate(dueDate)) er.due = t('v.date');
    setErrors(er); if (Object.keys(er).length) return;
    if (!e && profile) {
      const open = data.debts.filter((d) => debtView(d, data.debtPayments, today).status !== 'settled').length;
      if (!canAddDebt(profile.plan, open)) { toast(t('db.limit'), 'error'); return; }
    }
    void run(() => upsert('debts', { id: e?.id ?? uid(), direction, party: party.trim(), amount: amt!, date, dueDate: dueDate || null, notes: notes.trim(), createdAt: e?.createdAt ?? new Date().toISOString() }));
  };
  return (
    <Modal open onClose={onClose} title={e ? t('db.edit') : t('db.add')} footer={<FormFooter onClose={onClose} busy={busy} form="debt-form" />}>
      <form id="debt-form" onSubmit={submit} className="space-y-4 pb-2" noValidate>
        <Segmented full value={direction} onChange={setDirection} options={[{ value: 'receivable', label: t('db.receivable'), tone: 'text-accent' }, { value: 'payable', label: t('db.payable'), tone: 'text-danger' }]} />
        <Field label={t('db.party')} error={errors.party}>{(id, inv) => <Input id={id} invalid={inv} value={party} maxLength={80} onChange={(ev) => setParty(ev.target.value)} />}</Field>
        <Field label={t('c.amount')} error={errors.amount}>{(id, inv) => <AmountInput id={id} invalid={inv} value={amount} currency={fmt.currency} onChange={setAmount} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('c.date')} error={errors.date}>{(id, inv) => <Input id={id} type="date" invalid={inv} value={date} onChange={(ev) => setDate(ev.target.value)} />}</Field>
          <Field label={t('db.dueDate')} optional error={errors.due}>{(id, inv) => <Input id={id} type="date" invalid={inv} value={dueDate} onChange={(ev) => setDue(ev.target.value)} />}</Field>
        </div>
        <Field label={t('c.notes')} optional>{(id) => <Textarea id={id} value={notes} maxLength={500} onChange={(ev) => setNotes(ev.target.value)} />}</Field>
      </form>
    </Modal>
  );
}
function PaymentDialog({ debtId, onClose }: { debtId: string; onClose: () => void }) {
  const { t, fmt } = useI18n(); const { data, upsert, today } = useStore(); const { accName } = useLookups();
  const debt = data.debts.find((d) => d.id === debtId);
  const view = debt ? debtView(debt, data.debtPayments, today) : null;
  const [amount, setAmount] = useState(view ? String(view.remaining) : ''); const [date, setDate] = useState(today);
  const [accountId, setAccountId] = useState(data.accounts[0]?.id ?? ''); const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Errors>({}); const { busy, run } = useSubmit(onClose);
  if (!debt || !view) return null;
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault(); const amt = parseAmount(amount); const er: Errors = {};
    if (!amt || amt <= 0) er.amount = t('v.amount'); else if (amt > view.remaining) er.amount = t('db.maxPay');
    if (!isDate(date)) er.date = t('v.date');
    setErrors(er); if (Object.keys(er).length) return;
    const p: DebtPayment = { id: uid(), debtId, amount: amt!, date, accountId: accountId || null, note: note.trim() };
    void run(() => upsert('debtPayments', p));
  };
  return (
    <Modal open onClose={onClose} title={`${t('db.addPayment')} · ${debt.party}`} footer={<FormFooter onClose={onClose} busy={busy} form="pay-form" />}>
      <form id="pay-form" onSubmit={submit} className="space-y-4 pb-2" noValidate>
        <div className="flex items-center justify-between rounded-xl bg-sunk px-4 py-3 text-sm"><span className="text-muted">{t('db.remaining')}</span><b className="num">{fmt.money(view.remaining)}</b></div>
        <Field label={t('c.amount')} error={errors.amount}>{(id, inv) => <AmountInput id={id} invalid={inv} value={amount} currency={fmt.currency} onChange={setAmount} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('c.date')} error={errors.date}>{(id, inv) => <Input id={id} type="date" invalid={inv} value={date} onChange={(ev) => setDate(ev.target.value)} />}</Field>
          <Field label={t('db.payFromAccount')}>{(id) => <Select id={id} value={accountId} onChange={(ev) => setAccountId(ev.target.value)}><option value="">{t('db.noAccount')}</option>{data.accounts.map((a) => <option key={a.id} value={a.id}>{accName(a.id)}</option>)}</Select>}</Field>
        </div>
        <Field label={t('c.notes')} optional>{(id) => <Input id={id} value={note} maxLength={120} onChange={(ev) => setNote(ev.target.value)} />}</Field>
      </form>
    </Modal>
  );
}

/* ---------- Budget ---------- */
function BudgetDialog({ edit, onClose }: { edit?: Budget; onClose: () => void }) {
  const { t, fmt } = useI18n(); const { profile } = useAuth(); const { data, upsert } = useStore(); const { catName } = useLookups(); const toast = useToast();
  const [scope, setScope] = useState<string>(edit ? edit.categoryId ?? '' : data.budgets.some((b) => b.categoryId === null) ? data.categories.find((c) => c.kind === 'expense' && !data.budgets.some((b) => b.categoryId === c.id))?.id ?? '' : '');
  const [amount, setAmount] = useState(edit ? String(edit.amount) : ''); const [alertAt, setAlertAt] = useState(String(edit?.alertAt ?? 80));
  const [errors, setErrors] = useState<Errors>({}); const { busy, run } = useSubmit(onClose);
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault(); const amt = parseAmount(amount); const pct = Number(alertAt); const er: Errors = {};
    if (!amt || amt <= 0) er.amount = t('v.amount');
    if (!Number.isFinite(pct) || pct < 1 || pct > 100) er.alert = t('v.percent');
    const catId = scope || null;
    if (!edit && profile && !canAddBudget(profile.plan, data.budgets, catId)) er.scope = data.budgets.some((b) => b.categoryId === catId) ? t('b.duplicate') : t('b.lockedCat');
    if (edit && data.budgets.some((b) => b.id !== edit.id && b.categoryId === catId)) er.scope = t('b.duplicate');
    setErrors(er); if (Object.keys(er).length) { if (er.scope) toast(er.scope, 'error'); return; }
    void run(() => upsert('budgets', { id: edit?.id ?? uid(), categoryId: catId, amount: amt!, alertAt: Math.round(pct) }));
  };
  return (
    <Modal open onClose={onClose} title={edit ? t('b.edit') : t('b.add')} footer={<FormFooter onClose={onClose} busy={busy} form="budget-form" />}>
      <form id="budget-form" onSubmit={submit} className="space-y-4 pb-2" noValidate>
        <Field label={t('b.scope')} error={errors.scope}>{(id, inv) => (
          <Select id={id} invalid={inv} value={scope} disabled={!!edit} onChange={(ev) => setScope(ev.target.value)}>
            <option value="">{t('b.overall')}</option>{data.categories.filter((c) => c.kind === 'expense').map((c) => <option key={c.id} value={c.id}>{catName(c.id)}</option>)}
          </Select>)}
        </Field>
        <Field label={`${t('c.amount')} (${t('c.per')})`} error={errors.amount}>{(id, inv) => <AmountInput id={id} invalid={inv} value={amount} currency={fmt.currency} onChange={setAmount} />}</Field>
        <Field label={`${t('b.alertAt')} (%)`} hint={t('b.alertHint')} error={errors.alert}>{(id, inv) => <Input id={id} invalid={inv} inputMode="numeric" value={alertAt} onChange={(ev) => setAlertAt(ev.target.value)} className="num" />}</Field>
      </form>
    </Modal>
  );
}

/* ---------- Goals ---------- */
function GoalDialog({ edit, onClose }: { edit?: Goal; onClose: () => void }) {
  const { t, fmt } = useI18n(); const { upsert } = useStore();
  const [name, setName] = useState(edit?.name ?? ''); const [target, setTarget] = useState(edit ? String(edit.target) : '');
  const [targetDate, setTD] = useState(edit?.targetDate ?? ''); const [icon, setIcon] = useState(edit?.icon ?? 'piggy-bank'); const [color, setColor] = useState(edit?.color ?? PALETTE[0]);
  const [errors, setErrors] = useState<Errors>({}); const { busy, run } = useSubmit(onClose);
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault(); const amt = parseAmount(target); const er: Errors = {};
    if (!name.trim()) er.name = t('v.required'); if (!amt || amt <= 0) er.target = t('v.amount');
    if (targetDate && !isDate(targetDate)) er.date = t('v.date');
    setErrors(er); if (Object.keys(er).length) return;
    void run(() => upsert('goals', { id: edit?.id ?? uid(), name: name.trim(), target: amt!, targetDate: targetDate || null, icon, color, createdAt: edit?.createdAt ?? new Date().toISOString() }));
  };
  return (
    <Modal open onClose={onClose} title={edit ? t('g.edit') : t('g.add')} footer={<FormFooter onClose={onClose} busy={busy} form="goal-form" />}>
      <form id="goal-form" onSubmit={submit} className="space-y-4 pb-2" noValidate>
        <Field label={t('c.name')} error={errors.name}>{(id, inv) => <Input id={id} invalid={inv} value={name} maxLength={60} onChange={(ev) => setName(ev.target.value)} />}</Field>
        <Field label={t('g.target')} error={errors.target}>{(id, inv) => <AmountInput id={id} invalid={inv} value={target} currency={fmt.currency} onChange={setTarget} />}</Field>
        <Field label={t('g.targetDate')} optional error={errors.date}>{(id, inv) => <Input id={id} type="date" invalid={inv} value={targetDate} onChange={(ev) => setTD(ev.target.value)} />}</Field>
        <IconColorPicker icon={icon} color={color} setIcon={setIcon} setColor={setColor} />
      </form>
    </Modal>
  );
}
function ContributeDialog({ goalId, onClose }: { goalId: string; onClose: () => void }) {
  const { t, fmt } = useI18n(); const { data, upsert, today } = useStore(); const { accName } = useLookups();
  const goal = data.goals.find((g) => g.id === goalId);
  const [amount, setAmount] = useState(''); const [date, setDate] = useState(today); const [accountId, setAccountId] = useState(data.accounts[0]?.id ?? '');
  const [errors, setErrors] = useState<Errors>({}); const { busy, run } = useSubmit(onClose, 'g.contributed');
  if (!goal) return null;
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault(); const amt = parseAmount(amount); const er: Errors = {};
    if (!amt || amt <= 0) er.amount = t('v.amount'); if (!isDate(date)) er.date = t('v.date');
    setErrors(er); if (Object.keys(er).length) return;
    const c: Contribution = { id: uid(), goalId, amount: amt!, date, accountId: accountId || null, note: '' };
    void run(() => upsert('contributions', c));
  };
  return (
    <Modal open onClose={onClose} title={`${t('g.contribute')} · ${goal.name}`} footer={<FormFooter onClose={onClose} busy={busy} form="contrib-form" />}>
      <form id="contrib-form" onSubmit={submit} className="space-y-4 pb-2" noValidate>
        <Field label={t('c.amount')} error={errors.amount}>{(id, inv) => <AmountInput id={id} invalid={inv} value={amount} currency={fmt.currency} onChange={setAmount} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('c.date')} error={errors.date}>{(id, inv) => <Input id={id} type="date" invalid={inv} value={date} onChange={(ev) => setDate(ev.target.value)} />}</Field>
          <Field label={t('g.contribFrom')}>{(id) => <Select id={id} value={accountId} onChange={(ev) => setAccountId(ev.target.value)}><option value="">{t('db.noAccount')}</option>{data.accounts.map((a) => <option key={a.id} value={a.id}>{accName(a.id)}</option>)}</Select>}</Field>
        </div>
      </form>
    </Modal>
  );
}

/* ---------- Category / Account ---------- */
function IconColorPicker({ icon, color, setIcon, setColor }: { icon: string; color: string; setIcon: (i: string) => void; setColor: (c: string) => void }) {
  const { t } = useI18n();
  return (
    <>
      <div><span className="label">{t('s.icon')}</span>
        <div className="grid grid-cols-8 gap-1.5">{ICONS.map((i) => <button type="button" key={i} onClick={() => setIcon(i)} aria-label={i} className={cx('flex aspect-square items-center justify-center rounded-lg border transition', icon === i ? 'border-accent bg-accent/10' : 'border-transparent hover:bg-sunk')}><IconBubble name={i} color={icon === i ? color : '#94a3b8'} size="sm" /></button>)}</div>
      </div>
      <div><span className="label">{t('s.color')}</span>
        <div className="flex flex-wrap gap-2">{PALETTE.map((c) => <button type="button" key={c} onClick={() => setColor(c)} aria-label={c} className={cx('size-8 rounded-full ring-offset-2 ring-offset-surface transition', color === c && 'ring-2 ring-ink')} style={{ background: c }} />)}</div>
      </div>
    </>
  );
}
function CategoryDialog({ edit, catKind, onClose }: { edit?: Category; catKind?: 'income' | 'expense'; onClose: () => void }) {
  const { t } = useI18n(); const { upsert } = useStore(); const { catName } = useLookups();
  const [name, setName] = useState(edit ? catName(edit.id) : ''); const [kind, setKind] = useState<'income' | 'expense'>(edit?.kind ?? catKind ?? 'expense');
  const [icon, setIcon] = useState(edit?.icon ?? 'circle-dollar-sign'); const [color, setColor] = useState(edit?.color ?? PALETTE[2]);
  const [error, setError] = useState(''); const { busy, run } = useSubmit(onClose);
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault(); if (!name.trim()) { setError(t('v.required')); return; }
    // keep `key` for untouched defaults so they stay translated; a renamed default becomes a custom name
    const renamed = !edit?.key || name.trim() !== catName(edit.id);
    void run(() => upsert('categories', { id: edit?.id ?? uid(), kind, icon, color, ...(renamed ? { name: name.trim() } : { key: edit!.key }) }));
  };
  return (
    <Modal open onClose={onClose} title={edit ? t('c.edit') : t('s.addCategory')} footer={<FormFooter onClose={onClose} busy={busy} form="cat-form" />}>
      <form id="cat-form" onSubmit={submit} className="space-y-4 pb-2" noValidate>
        {!edit && <Segmented full value={kind} onChange={setKind} options={[{ value: 'expense', label: t('t.expense') }, { value: 'income', label: t('t.income') }]} />}
        <Field label={t('s.catName')} error={error}>{(id, inv) => <Input id={id} invalid={inv} value={name} maxLength={40} onChange={(ev) => { setName(ev.target.value); setError(''); }} />}</Field>
        <IconColorPicker icon={icon} color={color} setIcon={setIcon} setColor={setColor} />
      </form>
    </Modal>
  );
}
function AccountDialog({ edit, onClose }: { edit?: Account; onClose: () => void }) {
  const { t, fmt } = useI18n(); const { upsert } = useStore(); const { accName } = useLookups();
  const [name, setName] = useState(edit ? accName(edit.id) : ''); const [type, setType] = useState<AccountType>(edit?.type ?? 'bank'); const [opening, setOpening] = useState(edit ? String(edit.openingBalance) : '0');
  const [errors, setErrors] = useState<Errors>({}); const { busy, run } = useSubmit(onClose);
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault(); const er: Errors = {};
    const neg = opening.trim().startsWith('-'); const amt = parseAmount(opening.replace(/^-/, '') || '0');
    if (!name.trim()) er.name = t('v.required'); if (amt === null) er.opening = t('v.amount');
    setErrors(er); if (Object.keys(er).length) return;
    const renamed = !edit?.key || name.trim() !== accName(edit.id);
    void run(() => upsert('accounts', { id: edit?.id ?? uid(), type, openingBalance: neg ? -amt! : amt!, ...(renamed ? { name: name.trim() } : { key: edit!.key }) }));
  };
  return (
    <Modal open onClose={onClose} title={edit ? t('c.edit') : t('s.addAccount')} footer={<FormFooter onClose={onClose} busy={busy} form="acc-form" />}>
      <form id="acc-form" onSubmit={submit} className="space-y-4 pb-2" noValidate>
        <Field label={t('c.name')} error={errors.name}>{(id, inv) => <Input id={id} invalid={inv} value={name} maxLength={40} onChange={(ev) => setName(ev.target.value)} />}</Field>
        <Field label={t('s.type')}>{(id) => <Select id={id} value={type} onChange={(ev) => setType(ev.target.value as AccountType)}>{(['cash', 'bank', 'card', 'wallet'] as const).map((a) => <option key={a} value={a}>{t(`a.${a}`)}</option>)}</Select>}</Field>
        <Field label={t('s.openingBalance')} error={errors.opening}>{(id, inv) => <AmountInput id={id} invalid={inv} value={opening} currency={fmt.currency} onChange={setOpening} />}</Field>
      </form>
    </Modal>
  );
}
