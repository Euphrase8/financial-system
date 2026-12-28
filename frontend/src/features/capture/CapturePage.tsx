import { MessageSquareText } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState, LoadingState } from '@/components/shared/States';
import { ActionButton } from '@/components/ui/ActionButton';
import { FormField } from '@/components/ui/FormField';
import { Textarea } from '@/components/ui/Textarea';
import { toast } from '@/components/ui/toast';
import { messageFor } from '@/features/auth/api';
import { useMe } from '@/features/identity/queries';
import { ledgerApi, type EntryBody } from '@/features/ledger/api';
import { isSalary, newDraft, type DraftShare } from '@/features/ledger/entry';
import { useCategories, useLedgerWrite } from '@/features/ledger/queries';
import { useRules } from '@/features/wealth/queries';
import { distribute } from '@/features/wealth/wealth';
import { ApiError } from '@/lib/api';
import { newId } from '@/lib/id';
import { toMinor } from '@/lib/money';
import { takeShared } from '@/lib/shared';
import { captureApi, type Message } from './api';
import { MessageRow } from './MessageRow';
import { bodyOf, draftOf, isRoute, pasteSummary } from './messages';
import { useMessages } from './queries';

/** Saves one after the other, and says which one stopped it. What was saved stays saved. */
async function saveAll(bodies: EntryBody[]) {
  for (const body of bodies) await ledgerApi.record(body);
}

export function CapturePage() {
  const zone = useMe().time_zone;
  const messages = useMessages();
  const categories = useCategories().data ?? [];
  const rules = useRules().data;
  const [text, setText] = useState('');
  const paste = useLedgerWrite(captureApi.paste);
  const save = useLedgerWrite(saveAll);
  /** One id for each message, so trying again never records twice. */
  const ids = useRef(new Map<string, string>());

  useEffect(() => {
    void takeShared().then((shared) => shared && setText(shared));
  }, []);

  const sharesOf = (message: Message): DraftShare[] => {
    if (message.reading.direction !== 'in' || isRoute(message)) return [];
    const salary = isSalary(newDraft(zone, draftOf(message)), categories.find(({ id }) => id === message.category_id)?.name);
    return distribute(message.reading.amount, rules?.[salary ? 'salary' : 'income'] ?? []);
  };
  const clientId = (id: string) => {
    const known = ids.current.get(id) ?? newId();
    ids.current.set(id, known);
    return known;
  };
  const list = messages.data ?? [];
  const ready = list.filter((message) => message.ready);
  const fail = (error: unknown) => {
    toast.error(messageFor(error));
    void messages.refetch();
  };
  const read = async () => {
    if (!text.trim()) throw new Error('Paste a message first');
    const result = await paste.mutateAsync(text);
    setText('');
    const { title, description } = pasteSummary(result);
    toast.success(title, { description });
  };

  return (
    <>
      <PageHeader
        title="Messages"
        actions={
          ready.length > 0 && (
            <ActionButton
              variant="primary"
              action={() => save.mutateAsync(ready.map((message) => bodyOf(message, clientId(message.id), zone, sharesOf(message))))}
              onError={fail}
              loadingText="Saving"
              successText="Saved"
            >
              {`Save ${ready.length} ready`}
            </ActionButton>
          )
        }
      />
      <section aria-label="Paste messages" className="border-b border-line px-4 py-5 sm:px-6">
        <FormField label="Messages from your bank or phone" hint="Leave out codes and PINs. They are never kept.">
          {(control) => <Textarea {...control} value={text} onChange={(event) => setText(event.target.value)} autoComplete="off" spellCheck={false} className="min-h-28" />}
        </FormField>
        <ActionButton
          icon={MessageSquareText}
          variant={ready.length > 0 ? undefined : 'primary'}
          className="mt-4 max-sm:h-12 max-sm:w-full"
          action={read}
          onError={(error) => void toast.error(error instanceof Error && !(error instanceof ApiError) ? error.message : messageFor(error))}
          loadingText="Reading"
          successText="Read"
        >
          Read messages
        </ActionButton>
      </section>
      {messages.isPending && <LoadingState label="Loading messages" rows={4} />}
      {messages.isError && list.length === 0 && <ErrorState message={messages.error.message} onRetry={() => void messages.refetch()} />}
      {list.length > 0 && (
        <ul aria-label="Messages to check" className="divide-y divide-line border-b border-line">
          {list.map((message) => (
            <MessageRow key={message.id} message={message} setAside={sharesOf(message).reduce((sum, { amount }) => sum + toMinor(amount), 0)} />
          ))}
        </ul>
      )}
    </>
  );
}
