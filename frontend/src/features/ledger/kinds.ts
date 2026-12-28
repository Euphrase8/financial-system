import {
  ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Banknote, Flag, HandCoins, Landmark, Scale, Smartphone, Sprout, Undo2, type LucideIcon,
} from 'lucide-react';
import type { AccountKind, Transaction, TransactionType } from './api';

export const accountIcon: Record<AccountKind, LucideIcon> = { mobile: Smartphone, bank: Landmark, cash: Banknote };
export const accountKind: Record<AccountKind, string> = { mobile: 'Mobile money', bank: 'Bank', cash: 'Cash' };

export interface Provider {
  id: string;
  name: string;
  kind: AccountKind;
}

/** Offered in this order. */
export const providers: Provider[] = [
  { id: 'mpesa', name: 'M-Pesa', kind: 'mobile' },
  { id: 'airtel', name: 'Airtel Money', kind: 'mobile' },
  { id: 'selcom', name: 'Selcom Pesa', kind: 'mobile' },
  { id: 'selcom_bank', name: 'Selcom Microfinance Bank', kind: 'bank' },
  { id: 'crdb', name: 'CRDB', kind: 'bank' },
  { id: 'nmb', name: 'NMB', kind: 'bank' },
  { id: 'dtb', name: 'DTB', kind: 'bank' },
  { id: 'cash', name: 'Cash', kind: 'cash' },
  { id: 'other', name: 'Other', kind: 'bank' },
];

export const typeName: Record<TransactionType, string> = {
  expense: 'Expense',
  income: 'Income',
  transfer: 'Transfer',
  opening: 'Opening balance',
  adjustment: 'Unexplained',
  investment: 'Investment',
  debt: 'Debt',
  reversal: 'Cancellation',
};

export const typeIcon: Record<TransactionType, LucideIcon> = {
  expense: ArrowUpRight,
  income: ArrowDownLeft,
  transfer: ArrowLeftRight,
  opening: Flag,
  adjustment: Scale,
  investment: Sprout,
  debt: HandCoins,
  reversal: Undo2,
};

/** The one line that names an entry: who it was with, else what it was for. */
export function entryTitle(entry: Transaction): string {
  if (entry.payee) return entry.payee;
  if (entry.type === 'transfer') return `${entry.account?.name ?? ''} to ${entry.to_account?.name ?? ''}`;
  return entry.type === 'reversal' ? typeName.reversal : (entry.category?.name ?? typeName[entry.type]);
}

/** What the title leaves out. */
export function entryDetail(entry: Transaction): string {
  const title = entryTitle(entry);
  const accounts = [entry.account?.name, entry.to_account?.name].filter(Boolean).join(' to ');
  return [typeName[entry.type], entry.category?.name, accounts]
    .filter((part, index) => part && part !== title && !(index === 0 && (entry.type === 'expense' || entry.type === 'income')))
    .join(', ');
}

/** Money that was gained. Repaid debts and money back from an investment were already theirs. */
export const isGain = ({ type, change, voided_at }: Transaction) =>
  change > 0 && !voided_at && (type === 'income' || type === 'adjustment');
