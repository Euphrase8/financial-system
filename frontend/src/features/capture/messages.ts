import type { EntryBody } from '@/features/ledger/api';
import { newDraft, toBody, type Draft, type DraftShare } from '@/features/ledger/entry';
import { fromMinor } from '@/lib/money';
import type { Message, PasteResult } from './api';

/** The Add form, filled with what the message says. */
export function draftOf({ id, reading, account_id, to_account_id, category_id, other }: Message): Partial<Draft> {
  const fee = reading.fee + reading.levy;
  const transfer = other !== null;
  return {
    type: transfer ? 'transfer' : reading.direction === 'in' ? 'income' : 'expense',
    amount: reading.amount > 0 ? fromMinor(reading.amount) : '',
    fee: fee > 0 && reading.direction !== 'in' ? fromMinor(fee) : '',
    account: account_id || undefined,
    toAccount: to_account_id || undefined,
    category: category_id || undefined,
    ...(reading.occurred_at ? { moment: reading.occurred_at } : {}),
    payee: transfer ? '' : reading.other_party,
    reference: reading.reference,
    toReference: other?.reading.reference ?? '',
    messageIds: other ? [id, other.id] : [id],
  };
}

/** What turns the entry that exists into a transfer, once its other half is known. */
export function mergeOf({ id, reading, account_id, to_account_id }: Message): Partial<Draft> {
  const arrived = reading.direction === 'in';
  const fee = reading.fee + reading.levy;
  return {
    type: 'transfer',
    account: account_id,
    toAccount: to_account_id,
    category: undefined,
    payee: '',
    ...(arrived ? { toReference: reading.reference } : { reference: reading.reference, fee: fee > 0 ? fromMinor(fee) : '' }),
    messageIds: [id],
  };
}

/** A ready message as the entry that will be saved. `clientId` stays the same for every try. */
export function bodyOf(message: Message, clientId: string, timeZone: string, shares: DraftShare[]): EntryBody {
  return toBody(newDraft(timeZone, { ...draftOf(message), clientId }), timeZone, shares);
}

const count = (value: number, one: string, many: string) => (value === 1 ? `1 ${one}` : `${value} ${many}`);

export function pasteSummary({ added, known, recorded, refused, too_long }: PasteResult): { title: string; description?: string } {
  const rest = [
    known > 0 && `${count(known, 'was', 'were')} pasted before`,
    recorded > 0 && `${count(recorded, 'is', 'are')} already recorded`,
    refused > 0 && `${count(refused, 'may hold a code or PIN, so it was', 'may hold a code or PIN, so they were')} not kept`,
    too_long > 0 && `${count(too_long, 'is', 'are')} too long`,
  ].filter((part): part is string => Boolean(part));
  return { title: added > 0 ? `${count(added, 'message', 'messages')} to check` : 'Nothing new', description: rest.length > 0 ? `${rest.join('. ')}.` : undefined };
}
