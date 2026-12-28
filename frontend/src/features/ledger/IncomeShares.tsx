import { MoneyInput } from '@/components/ui/MoneyInput';
import { SwitchRow } from '@/components/ui/Switch';
import { moneyText, toMinor } from '@/lib/money';
import type { DraftShare } from './entry';

interface IncomeSharesProps {
  amount: number;
  shares: DraftShare[];
  /** Off means that all of this income stays free. */
  on: boolean;
  error?: string;
  onToggle: (on: boolean) => void;
  onChange: (shares: DraftShare[]) => void;
}

/** What this income will set aside. The proposal comes from the rule, and can be changed. */
export function IncomeShares({ amount, shares, on, error, onToggle, onChange }: IncomeSharesProps) {
  const free = amount - shares.reduce((sum, share) => sum + toMinor(share.amount), 0);
  return (
    <section aria-label="Set aside" className="animate-fade-in rounded-lg border border-line px-4 pb-1">
      <SwitchRow label="Set aside from this income" checked={on} onChange={onToggle} />
      {on && (
        <div className="grid gap-3 border-t border-line py-4">
          {shares.map((share, index) => (
            <label key={`${share.goal_id ?? share.investment_id}`} className="flex items-center justify-between gap-4">
              <span className="min-w-0 truncate">{share.name}</span>
              <span className="w-40 shrink-0">
                <MoneyInput value={share.amount} onChange={(text) => onChange(shares.map((one, at) => (at === index ? { ...one, amount: text } : one)))} />
              </span>
            </label>
          ))}
          <p className="flex justify-between gap-4 border-t border-line pt-3 font-medium tabular-nums">
            <span>Free to spend</span>
            <span className={free < 0 ? 'text-danger' : undefined}>{moneyText(free)}</span>
          </p>
        </div>
      )}
      {error && (
        <p role="alert" className="pb-3 text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
