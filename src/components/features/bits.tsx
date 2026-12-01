'use client';
import { ArrowDownLeft, ArrowUpRight, ArrowLeftRight, ImageIcon, Repeat } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useLookups } from '@/lib/data/store';
import { IconBubble } from '@/components/ui/icons';
import type { Transaction } from '@/lib/types';
import { cx } from '@/components/ui';

export function TxRow({ tx, actions, onClick }: { tx: Transaction; actions?: React.ReactNode; onClick?: () => void }) {
  const { fmt, t } = useI18n(); const { cats, catName, accName } = useLookups();
  const cat = tx.categoryId ? cats.get(tx.categoryId) : undefined;
  const sign = tx.type === 'income' ? '+' : tx.type === 'expense' ? '−' : '';
  return (
    <div className="group flex items-center gap-3 py-3">
      <button onClick={onClick} className="flex min-w-0 flex-1 items-center gap-3 text-start">
        {tx.type === 'transfer'
          ? <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-sunk text-muted"><ArrowLeftRight className="size-5" /></span>
          : <IconBubble name={cat?.icon ?? 'circle-dollar-sign'} color={cat?.color ?? '#64748B'} />}
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 truncate text-sm font-bold">{tx.description || (tx.type === 'transfer' ? t('t.transfer') : catName(tx.categoryId))}
            {tx.recurringId && <Repeat className="size-3.5 shrink-0 text-muted" />}{tx.receipt && <ImageIcon className="size-3.5 shrink-0 text-muted" />}</span>
          <span className="block truncate text-xs text-muted">{tx.type === 'transfer' ? `${accName(tx.accountId)} → ${accName(tx.toAccountId)}` : `${catName(tx.categoryId)} · ${accName(tx.accountId)}`} · {fmt.dateShort(tx.date)}</span>
        </span>
        <span className={cx('num shrink-0 text-sm font-extrabold', tx.type === 'income' ? 'text-accent' : tx.type === 'expense' ? 'text-ink' : 'text-muted')}>{sign}{fmt.money(tx.amount)}</span>
      </button>
      {actions}
    </div>
  );
}
export const TypeIcon = ({ type }: { type: Transaction['type'] }) => (type === 'income' ? <ArrowDownLeft className="size-4" /> : type === 'expense' ? <ArrowUpRight className="size-4" /> : <ArrowLeftRight className="size-4" />);
