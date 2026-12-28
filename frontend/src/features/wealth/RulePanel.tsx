import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ErrorState, LoadingState } from '@/components/shared/States';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/FormField';
import { IconButton } from '@/components/ui/IconButton';
import { MoneyInput } from '@/components/ui/MoneyInput';
import { Select, type Option } from '@/components/ui/Select';
import { SidePanel } from '@/components/ui/SidePanel';
import { Tabs } from '@/components/ui/Tabs';
import { useAction } from '@/components/ui/use-action';
import { messageFor } from '@/features/auth/api';
import { useLedgerWrite } from '@/features/ledger/queries';
import { usePlanItems } from '@/features/planning/queries';
import { ApiError } from '@/lib/api';
import { newId } from '@/lib/id';
import { fromMinor, moneyText, toMinor } from '@/lib/money';
import { wealthApi, type IncomeKind, type Rules, type Step } from './api';
import { useGoals, useInvestments, useRules } from './queries';
import { distribute } from './wealth';

interface RulePanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** What every salary or other income sets aside, before the rest is free. */
export function RulePanel({ open, onOpenChange }: RulePanelProps) {
  const rules = useRules();
  const [kind, setKind] = useState<IncomeKind>('salary');
  const tab = (id: IncomeKind, label: string) => ({
    id,
    label,
    content: rules.data ? <RuleForm key={id} kind={id} rules={rules.data} /> : rules.error ? <ErrorState message={rules.error.message} onRetry={() => void rules.refetch()} /> : <LoadingState label="Loading the rule" rows={3} />,
  });
  return (
    <SidePanel open={open} onOpenChange={onOpenChange} title="Split income">
      <Tabs label="Kind of income" className="-mt-3 mb-6" value={kind} onChange={(next) => setKind(next as IncomeKind)} tabs={[tab('salary', 'Salary'), tab('income', 'Other income')]} />
    </SidePanel>
  );
}

interface Row {
  key: string;
  target?: string;
  mode: Step['mode'];
  /** Money or percent, as typed. */
  text: string;
}

const modes: Option[] = [
  { value: 'fixed', label: 'Amount' },
  { value: 'percent', label: 'Percent' },
];
const usual: Record<IncomeKind, number> = { salary: 100_000_000, income: 10_000_000 };

function RuleForm({ kind, rules }: { kind: IncomeKind; rules: Rules }) {
  const goals = (useGoals().data ?? []).filter(({ archived_at }) => !archived_at);
  const investments = (useInvestments().data ?? []).filter(({ archived_at }) => !archived_at);
  const plan = usePlanItems().data?.find((item) => item.kind === kind && !item.archived_at);
  const [rows, setRows] = useState<Row[]>(() =>
    rules[kind].map(({ goal_id, investment_id, mode, value }) => ({ key: newId(), target: goal_id ?? investment_id ?? undefined, mode, text: fromMinor(value) })),
  );
  const [error, setError] = useState<string>();
  const targets: Option[] = [...goals.map(({ id, name }) => ({ value: id, label: name })), ...investments.map(({ id, title }) => ({ value: id, label: title }))];
  const steps: Step[] = rows.flatMap(({ target, mode, text }) => {
    const chosen = targets.find(({ value }) => value === target);
    if (!chosen) return [];
    const isGoal = goals.some(({ id }) => id === target);
    // A percent is typed as 10.5 and stored as 1050, which is the same shift as money.
    return [{ goal_id: isGoal ? chosen.value : null, investment_id: isGoal ? null : chosen.value, name: chosen.label, mode, value: toMinor(text) }];
  });
  const save = useLedgerWrite(() => wealthApi.setRules(kind, steps));
  const { state, run } = useAction(() => save.mutateAsync(undefined), {
    onError: (cause) => setError((cause instanceof ApiError && cause.fields.steps) || messageFor(cause)),
  });
  const change = (next: Row[]) => {
    setRows(next);
    setError(undefined);
  };
  const edit = (key: string, values: Partial<Row>) => change(rows.map((row) => (row.key === key ? { ...row, ...values } : row)));
  const swap = (index: number, by: number) => change(rows.map((row, at) => (at === index ? rows[index + by] : at === index + by ? rows[index] : row) ?? row));
  const income = plan?.amount ?? usual[kind];

  if (targets.length === 0) return <p className="text-muted">Add an akiba goal or an investment first. Then choose here how much of each income goes to it.</p>;
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (rows.some(({ target, text }) => !target || toMinor(text) <= 0)) return setError('Choose where each step goes, and how much');
        void run();
      }}
    >
      <ol className="grid divide-y divide-line border-y border-line">
        {rows.map((row, index) => (
          <li key={row.key} className="grid gap-3 py-4">
            <div className="flex items-center gap-1">
              <div className="min-w-0 flex-1">
                <Select
                  aria-label={`Step ${index + 1} goes to`}
                  placeholder="Goal or investment"
                  options={targets.filter(({ value }) => value === row.target || !rows.some(({ target }) => target === value))}
                  value={row.target}
                  onChange={(target) => edit(row.key, { target })}
                />
              </div>
              <IconButton icon={ArrowUp} label={`Move step ${index + 1} up`} disabled={index === 0} onClick={() => swap(index, -1)} />
              <IconButton icon={ArrowDown} label={`Move step ${index + 1} down`} disabled={index === rows.length - 1} onClick={() => swap(index, 1)} />
              <IconButton icon={Trash2} label={`Remove step ${index + 1}`} onClick={() => change(rows.filter(({ key }) => key !== row.key))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Select aria-label={`Step ${index + 1} is`} options={modes} value={row.mode} onChange={(mode) => mode && edit(row.key, { mode: mode as Step['mode'], text: '' })} />
              {row.mode === 'fixed' ? (
                <MoneyInput aria-label={`Amount of step ${index + 1}`} value={row.text} onChange={(text) => edit(row.key, { text })} />
              ) : (
                <div className="relative">
                  <Input
                    aria-label={`Percent of step ${index + 1}`}
                    inputMode="decimal"
                    autoComplete="off"
                    value={row.text}
                    onChange={(event) => edit(row.key, { text: event.target.value.replace(/[^\d.]/g, '').slice(0, 6) })}
                    className="pr-9 text-right tabular-nums"
                  />
                  <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-muted">
                    %
                  </span>
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
      {rows.length < targets.length && (
        <Button variant="ghost" icon={Plus} className="mt-3 -ml-3 text-accent" onClick={() => change([...rows, { key: newId(), mode: 'fixed', text: '' }])}>
          Add a step
        </Button>
      )}
      {steps.length > 0 && <Example income={income} title={plan?.title} steps={steps} />}
      {error && (
        <p role="alert" className="mt-4 text-danger">
          {error}
        </p>
      )}
      <Button type="submit" variant="primary" state={state} loadingText="Saving" successText="Saved" className="mt-6 max-sm:h-12 max-sm:w-full">
        Save
      </Button>
    </form>
  );
}

function Example({ income, title, steps }: { income: number; title?: string; steps: Step[] }) {
  const shares = distribute(income, steps).map(({ name, amount }) => ({ name, amount: toMinor(amount) }));
  const free = income - shares.reduce((sum, { amount }) => sum + amount, 0);
  return (
    <section aria-label="Example" className="mt-6 rounded-lg bg-sunken p-4">
      <h3 className="text-[13px] text-muted">
        {title ? `${title} of` : 'For example, an income of'} <span className="tabular-nums">{moneyText(income)}</span>
      </h3>
      <dl className="mt-3 grid gap-2 tabular-nums">
        {shares.map(({ name, amount }) => (
          <div key={name} className="flex justify-between gap-4">
            <dt className="truncate">{name}</dt>
            <dd>{moneyText(amount)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 border-t border-line pt-2 font-semibold">
          <dt>Free to spend</dt>
          <dd>{moneyText(free)}</dd>
        </div>
      </dl>
    </section>
  );
}
