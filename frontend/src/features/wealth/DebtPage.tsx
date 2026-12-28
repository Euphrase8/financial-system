import { useParams } from 'react-router-dom';
import { SystemPage } from '@/components/system/SystemPage';
import { Button } from '@/components/ui/Button';
import { Progress } from '@/components/ui/Progress';
import { useMe } from '@/features/identity/queries';
import { moneyText } from '@/lib/money';
import { wealthApi, type Debt } from './api';
import { DebtForm } from './DebtForm';
import { Entries } from './Entries';
import { Loaded } from './Loaded';
import { PaymentForm, type PaymentFor } from './PaymentForm';
import { useDebts } from './queries';
import { Facts, RecordHeader } from './RecordHeader';
import { usePanel } from './use-panel';
import { dayText } from './wealth';

export function DebtPage() {
  const { id } = useParams();
  return (
    <Loaded query={useDebts()}>
      {(debts) => {
        const debt = debts.find((one) => one.id === id);
        return debt ? <Detail key={debt.id} debt={debt} /> : <SystemPage kind="not-found" />;
      }}
    </Loaded>
  );
}

function Detail({ debt }: { debt: Debt }) {
  const { currency } = useMe();
  const paying = usePanel<PaymentFor>();
  const changing = usePanel<Debt>();
  const { id, person, direction, amount, repaid, outstanding, due_on, note, archived_at } = debt;
  const mine = direction === 'borrowed';
  return (
    <>
      <RecordHeader title={person} archived={archived_at !== null} onChange={() => changing.show(debt)} archive={(archived) => wealthApi.changeDebt(id, { archived })}>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-[13px] text-muted">{mine ? 'You still owe' : 'Still owes you'}</p>
            <p className="mt-2 text-[36px] leading-none font-semibold tracking-tight tabular-nums">
              <span className="mr-2 text-base font-medium text-muted">{currency}</span>
              {moneyText(outstanding)}
            </p>
          </div>
          {outstanding > 0 && (
            <Button onClick={() => paying.show({ kind: 'repay', debt })} className="max-sm:w-full">
              {mine ? 'Repay' : 'Record repayment'}
            </Button>
          )}
        </div>
        <Progress label="Repaid" value={amount > 0 ? repaid / amount : 0} className="mt-5 h-2" />
        <Facts
          facts={[
            [mine ? 'Borrowed' : 'Lent', moneyText(amount)],
            ['Repaid', moneyText(repaid)],
            ['To be repaid by', due_on && dayText(due_on)],
          ]}
        />
        {note && <p className="mt-5 text-muted whitespace-pre-line">{note}</p>}
      </RecordHeader>
      <Entries query={{ debt_id: id }} empty="No entries" />
      {paying.shown && <PaymentForm key={paying.shown.clientId} about={paying.shown.value} clientId={paying.shown.clientId} open={paying.open} onOpenChange={paying.onOpenChange} />}
      {changing.shown && <DebtForm key={changing.shown.clientId} debt={changing.shown.value} clientId={changing.shown.clientId} open={changing.open} onOpenChange={changing.onOpenChange} />}
    </>
  );
}
