import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Breadcrumb } from '@/components/shared/Breadcrumb';
import { FileDrop } from '@/components/shared/FileDrop';
import { ErrorState, LoadingState } from '@/components/shared/States';
import { SystemPage } from '@/components/system/SystemPage';
import { ActionButton } from '@/components/ui/ActionButton';
import { Button } from '@/components/ui/Button';
import { toast } from '@/components/ui/toast';
import { messageFor } from '@/features/auth/api';
import type { Account } from '@/features/ledger/api';
import { useAccounts, useCategories, useLedgerWrite } from '@/features/ledger/queries';
import { newId } from '@/lib/id';
import { moneyText } from '@/lib/money';
import { captureApi, type Columns, type ImportAnswer } from './api';
import { firstChoice, remember, remembered, rowBody, type Choices } from './import-rows';
import { ImportColumns } from './ImportColumns';
import { ImportRows } from './ImportRows';

export function ImportPage() {
  const { id } = useParams();
  const accounts = useAccounts();
  const categories = useCategories();
  const account = accounts.data?.find((one) => one.id === id && !one.archived_at);
  if (accounts.isPending || categories.isPending) return <LoadingState label="Loading account" rows={6} />;
  if (!accounts.data || !categories.data) {
    return <ErrorState message={(accounts.error ?? categories.error)?.message ?? ''} onRetry={() => void Promise.all([accounts.refetch(), categories.refetch()])} />;
  }
  if (!account) return <SystemPage kind="not-found" />;
  const active = accounts.data.filter(({ archived_at }) => !archived_at);
  return <Import key={account.id} account={account} accounts={active} categories={categories.data.filter(({ archived_at, system }) => !archived_at && !system)} />;
}

interface ImportProps {
  account: Account;
  accounts: Account[];
  categories: NonNullable<ReturnType<typeof useCategories>['data']>;
}

const same = (one: string[], other: string[]) => one.length === other.length && one.every((name, at) => name === other[at]);

function Import({ account, accounts, categories }: ImportProps) {
  const navigate = useNavigate();
  const [file, setFile] = useState<File>();
  const [answer, setAnswer] = useState<ImportAnswer>();
  const [choices, setChoices] = useState<Choices>({});
  const [error, setError] = useState<string>();
  const [reading, setReading] = useState(false);
  const save = useLedgerWrite(captureApi.save);
  /** One id for each row, so sending the import again records nothing twice. */
  const [ids, setIds] = useState<Record<number | 'closing', string>>({ closing: '' });

  const show = (next: ImportAnswer) => {
    setIds({ ...Object.fromEntries(next.rows.map(({ line }) => [line, newId()])), closing: newId() });
    setAnswer(next);
    setChoices(Object.fromEntries(next.rows.map((row) => [row.line, firstChoice(row, categories)])));
  };
  const open = async (chosen: File) => {
    setError(undefined);
    setReading(true);
    try {
      const before = remembered(account.id);
      // The columns of last time count only for a file with the same headings.
      const again = before && (await captureApi.preview(chosen, account.id, before.columns).catch(() => undefined));
      show(before && again && same(again.headings, before.headings) ? again : await captureApi.preview(chosen, account.id));
      setFile(chosen);
    } catch (cause) {
      setError(messageFor(cause));
    } finally {
      setReading(false);
    }
  };
  const readAgain = async (columns: Columns) => {
    if (!file) return;
    setError(undefined);
    try {
      const next = await captureApi.preview(file, account.id, columns);
      show(next);
      if (next.clear) remember(account.id, next);
    } catch (cause) {
      setError(messageFor(cause));
      throw cause;
    }
  };

  const rows = answer?.rows ?? [];
  const bodies = rows.flatMap((row) => rowBody(row, choices[row.line] ?? 'leave', account.id, ids[row.line] ?? '') ?? []);
  const errors = answer?.errors ?? [];
  const send = async () => {
    setError(undefined);
    const closing = answer?.closing ? { ...answer.closing, client_id: ids.closing } : undefined;
    const { saved, difference } = await save.mutateAsync({ account_id: account.id, rows: bodies, closing });
    toast.success(saved === 1 ? '1 entry imported' : `${saved.toLocaleString()} entries imported`, {
      description: difference === null ? undefined : difference === 0 ? 'The balance matches the statement.' : `The statement shows ${moneyText(difference, { signed: true })} compared with your entries.`,
    });
    void navigate(`/accounts/${account.id}`);
  };

  return (
    <>
      <header className="border-b border-line px-4 pt-3 pb-5 sm:px-6">
        <Breadcrumb trail={[{ label: 'Accounts', to: '/accounts' }, { label: account.name, to: `/accounts/${account.id}` }]} />
        <div className="mt-1 flex items-center justify-between gap-3">
          <h1 className="min-w-0 truncate text-lg font-semibold">Import statement</h1>
          {answer && (
            <Button size="sm" variant="ghost" disabled={save.isPending} onClick={() => setAnswer(undefined)}>
              Change file
            </Button>
          )}
        </div>
        {answer && <p className="mt-1 truncate text-[13px] text-muted">{file?.name}</p>}
      </header>

      {!answer && (
        <div className="px-4 py-6 sm:px-6">
          {reading ? (
            <LoadingState label="Reading the file" rows={4} />
          ) : (
            <FileDrop label="Choose or drop a statement" hint="CSV or Excel (.xlsx), up to 5 MB. Nothing is saved until you import." accept=".csv,.txt,.xlsx" onFile={(chosen) => void open(chosen)} />
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="px-4 pt-5 text-danger sm:px-6">
          {error}
        </p>
      )}
      {answer && !answer.clear && <ImportColumns key={answer.columns.header} answer={answer} onRead={readAgain} />}
      {errors.length > 0 && (
        <section aria-label="Rows that cannot be read" className="border-b border-line px-4 py-5 sm:px-6">
          <h2 className="font-semibold text-danger">Correct these rows in the file first</h2>
          <ul className="mt-2 text-[13px]">
            {errors.slice(0, 10).map(({ line, message }) => (
              <li key={line} className="flex gap-4 py-1">
                <span className="w-20 shrink-0 text-muted tabular-nums">Row {line}</span>
                {message}
              </li>
            ))}
          </ul>
          {errors.length > 10 && <p className="mt-1 text-[13px] text-muted">And {errors.length - 10} more</p>}
        </section>
      )}
      {rows.length > 0 && (
        <>
          {answer?.closing && (
            <p className="flex justify-between gap-4 border-b border-line px-4 py-3 text-muted sm:px-6">
              Balance on the statement
              <span className="font-medium text-ink tabular-nums">{moneyText(answer.closing.balance)}</span>
            </p>
          )}
          <ImportRows {...{ rows, accounts, categories, choices }} accountId={account.id} disabled={save.isPending} onChoose={(line, choice) => setChoices((now) => ({ ...now, [line]: choice }))} />
          <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] lg:bottom-0 border-t border-line bg-surface px-4 py-3 sm:px-6">
            <ActionButton
              variant="primary"
              className="ml-auto max-sm:h-12 max-sm:w-full sm:flex"
              disabled={errors.length > 0 || (bodies.length === 0 && !answer?.closing)}
              action={send}
              onError={(cause) => setError(messageFor(cause))}
              loadingText="Importing"
              successText="Imported"
            >
              {bodies.length === 0 ? 'Compare balance' : `Import ${bodies.length.toLocaleString()} ${bodies.length === 1 ? 'entry' : 'entries'}`}
            </ActionButton>
          </div>
        </>
      )}
    </>
  );
}
