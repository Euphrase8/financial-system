import { HandCoins, PiggyBank, Plus, Split, Sprout } from 'lucide-react';
import { ShareBar } from '@/components/charts/ShareBar';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/States';
import { Button } from '@/components/ui/Button';
import { Menu, MenuItem } from '@/components/ui/Menu';
import { useMe } from '@/features/identity/queries';
import { useAccounts } from '@/features/ledger/queries';
import { cn } from '@/lib/cn';
import { moneyText } from '@/lib/money';
import { DebtForm } from './DebtForm';
import { GoalForm } from './GoalForm';
import { InvestmentForm } from './InvestmentForm';
import { useDebts, useGoals, useInvestments } from './queries';
import { RulePanel } from './RulePanel';
import { DebtRow, GoalRow, InvestmentRow, Section } from './rows';
import { usePanel } from './use-panel';
import { netWorth } from './wealth';

const forms = { goal: GoalForm, investment: InvestmentForm, debt: DebtForm };

export function WealthPage() {
  const accounts = useAccounts();
  const goals = useGoals();
  const investments = useInvestments();
  const debts = useDebts();
  const making = usePanel<keyof typeof forms>();
  const rule = usePanel<null>();
  const all = [accounts, goals, investments, debts];
  const failed = all.find(({ data, error }) => !data && error);
  const Form = making.shown && forms[making.shown.value];
  const newItems = (
    <>
      <MenuItem icon={PiggyBank} onSelect={() => making.show('goal')}>
        Akiba goal
      </MenuItem>
      <MenuItem icon={Sprout} onSelect={() => making.show('investment')}>
        Investment
      </MenuItem>
      <MenuItem icon={HandCoins} onSelect={() => making.show('debt')}>
        Debt
      </MenuItem>
    </>
  );
  // A debt whose first entry was cancelled holds nothing.
  const real = debts.data?.filter(({ amount }) => amount > 0) ?? [];
  const none = goals.data?.length === 0 && investments.data?.length === 0 && real.length === 0;

  return (
    <>
      <PageHeader
        title="Wealth"
        actions={
          <>
            <Button icon={Split} onClick={() => rule.show(null)}>
              Split income
            </Button>
            <Menu trigger={<Button icon={Plus} iconMotion="turn">New</Button>}>{newItems}</Menu>
          </>
        }
      />
      {failed && <ErrorState message={failed.error?.message ?? ''} onRetry={() => all.forEach((query) => void query.refetch())} />}
      {!failed && all.some(({ data }) => !data) && <LoadingState label="Loading wealth" rows={8} />}
      {accounts.data && goals.data && investments.data && debts.data && (
        <div className="animate-fade-in">
          <NetWorth {...netWorth(accounts.data, investments.data, real)} />
          {none && <EmptyState art="recognition" title="Start with an akiba goal, an investment or a debt" action={<Menu trigger={<Button icon={Plus}>Add the first</Button>}>{newItems}</Menu>} />}
          <Section title="Akiba" total={goals.data.reduce((sum, { held }) => sum + held, 0)} items={goals.data} row={(goal) => <GoalRow key={goal.id} goal={goal} />} />
          <Section
            title="Investments"
            total={investments.data.reduce((sum, { value, archived_at }) => sum + (archived_at ? 0 : value), 0)}
            items={investments.data}
            row={(investment) => <InvestmentRow key={investment.id} investment={investment} />}
          />
          <Section title="Debts" items={real} row={(debt) => <DebtRow key={debt.id} debt={debt} />} />
        </div>
      )}
      {making.shown && Form && <Form key={making.shown.clientId} clientId={making.shown.clientId} open={making.open} onOpenChange={making.onOpenChange} />}
      {rule.shown && <RulePanel key={rule.shown.clientId} open={rule.open} onOpenChange={rule.onOpenChange} />}
    </>
  );
}

function NetWorth({ money, invested, owedToYou, youOwe, total }: ReturnType<typeof netWorth>) {
  const { currency } = useMe();
  const parts = [
    { label: 'Money', value: money, color: 'var(--chart-1)' },
    { label: 'Investments', value: invested, color: 'var(--chart-2)' },
    { label: 'Owed to you', value: owedToYou, color: 'var(--chart-3)' },
  ].filter(({ value }) => value > 0);
  return (
    <section aria-label="Net worth" className={cn('grid gap-6 px-4 py-8 sm:px-6', parts.length > 1 && 'lg:grid-cols-2 lg:items-center lg:gap-12')}>
      <div>
        <p className="text-[13px] text-muted">Net worth</p>
        <p className={cn('mt-2 text-[36px] leading-none font-semibold tracking-tight tabular-nums', total < 0 && 'text-danger')}>
          <span className="mr-2 text-base font-medium text-muted">{currency}</span>
          {moneyText(total)}
        </p>
        {youOwe > 0 && <p className="mt-3 text-[13px] text-muted tabular-nums">After {moneyText(youOwe)} that you owe</p>}
      </div>
      {parts.length > 1 && <ShareBar parts={parts} format={(value) => moneyText(value)} formatShare={(share) => `${Math.round(share * 100)}%`} />}
    </section>
  );
}
