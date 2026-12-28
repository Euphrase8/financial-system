import { ArrowDownToLine, ArrowUpFromLine, ChevronDown, HandCoins, Scale } from 'lucide-react';
import type { ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Menu, MenuItem } from '@/components/ui/Menu';
import { useMe } from '@/features/identity/queries';
import { moneyText } from '@/lib/money';
import { wealthApi, type Investment } from './api';
import { Entries } from './Entries';
import { InvestmentForm } from './InvestmentForm';
import { Loaded } from './Loaded';
import { MoveForm, type MoveFor } from './MoveForm';
import { MoveList } from './MoveList';
import { PaymentForm, type PaymentFor } from './PaymentForm';
import { useInvestment } from './queries';
import { Facts, RecordHeader } from './RecordHeader';
import { usePanel } from './use-panel';
import { ValueForm } from './ValueForm';
import { dayText, investmentKinds } from './wealth';

/** `files` shows the documents, from the module that keeps them. */
export function InvestmentPage({ files }: { files?: (id: string) => ReactNode }) {
  const { id = '' } = useParams();
  return <Loaded query={useInvestment(id)}>{(investment) => <Detail key={investment.id} investment={investment} files={files?.(investment.id)} />}</Loaded>;
}

function Detail({ investment, files }: { investment: Investment; files: ReactNode }) {
  const { currency } = useMe();
  const paying = usePanel<PaymentFor>();
  const moving = usePanel<MoveFor>();
  const valuing = usePanel<Investment>();
  const changing = usePanel<Investment>();
  const { id, title, kind, archived_at, paid_in, money_back, set_aside, accounts, value, valued_on, left, note, valuations = [], moves = [] } = investment;
  const move = (release: boolean) => moving.show({ target: { kind: 'investments', id, name: title, accounts }, release });
  return (
    <>
      <RecordHeader title={title} archived={archived_at !== null} onChange={() => changing.show(investment)} archive={(archived) => wealthApi.changeInvestment(id, { archived })}>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
          <dl className="flex flex-wrap items-end gap-x-10 gap-y-5">
            <div>
              <dt className="text-[13px] text-muted">{valued_on ? `Worth on ${dayText(valued_on)}` : 'Worth, by what is paid in'}</dt>
              <dd className="mt-2 text-[36px] leading-none font-semibold tracking-tight tabular-nums">
                <span className="mr-2 text-base font-medium text-muted">{currency}</span>
                {moneyText(value)}
              </dd>
            </div>
            <div>
              <dt className="text-[13px] text-muted">Paid in</dt>
              <dd className="mt-2 text-2xl leading-none font-semibold tracking-tight tabular-nums">{moneyText(paid_in)}</dd>
            </div>
          </dl>
          {!archived_at && (
            <div className="flex gap-2 max-sm:w-full max-sm:*:flex-1">
              <Menu trigger={<Button icon={ChevronDown}>More</Button>}>
                <MenuItem icon={Scale} onSelect={() => valuing.show(investment)}>
                  Add value
                </MenuItem>
                <MenuItem icon={ArrowDownToLine} onSelect={() => move(false)}>
                  Set aside
                </MenuItem>
                {set_aside > 0 && (
                  <MenuItem icon={ArrowUpFromLine} onSelect={() => move(true)}>
                    Release
                  </MenuItem>
                )}
                {paid_in > 0 && (
                  <MenuItem icon={HandCoins} onSelect={() => paying.show({ kind: 'back', investment })}>
                    Money back
                  </MenuItem>
                )}
              </Menu>
              <Button onClick={() => paying.show({ kind: 'pay', investment })}>Pay</Button>
            </div>
          )}
        </div>
        <Facts
          facts={[
            ['Kind', investmentKinds[kind].label],
            ['Left to pay', left !== null && moneyText(left)],
            ['Set aside', set_aside > 0 && moneyText(set_aside)],
            ['Money back', money_back > 0 && moneyText(money_back)],
          ]}
        />
        {note && <p className="mt-5 text-muted whitespace-pre-line">{note}</p>}
      </RecordHeader>
      <Entries query={{ investment_id: id }} empty="No payments yet" />
      {moves.length > 0 && (
        <section aria-label="Set aside">
          <h2 className="border-b border-line px-4 pt-8 pb-3 font-semibold sm:px-6">Set aside</h2>
          <MoveList moves={moves} />
        </section>
      )}
      {valuations.length > 0 && (
        <section aria-label="Values">
          <h2 className="border-b border-line px-4 pt-8 pb-3 font-semibold sm:px-6">Values</h2>
          <ul className="divide-y divide-line border-b border-line">
            {valuations.map((one) => (
              <li key={one.valued_on} className="flex min-h-12 items-center justify-between gap-4 px-4 sm:px-6">
                <span className="text-muted">{dayText(one.valued_on)}</span>
                <span className="font-medium tabular-nums">{moneyText(one.value)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {files}
      {paying.shown && <PaymentForm key={paying.shown.clientId} about={paying.shown.value} clientId={paying.shown.clientId} open={paying.open} onOpenChange={paying.onOpenChange} />}
      {moving.shown && <MoveForm key={moving.shown.clientId} {...moving.shown.value} clientId={moving.shown.clientId} open={moving.open} onOpenChange={moving.onOpenChange} />}
      {valuing.shown && <ValueForm key={valuing.shown.clientId} investment={valuing.shown.value} clientId={valuing.shown.clientId} open={valuing.open} onOpenChange={valuing.onOpenChange} />}
      {changing.shown && <InvestmentForm key={changing.shown.clientId} investment={changing.shown.value} clientId={changing.shown.clientId} open={changing.open} onOpenChange={changing.onOpenChange} />}
    </>
  );
}
