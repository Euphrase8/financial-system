import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { accountIcon } from '@/features/ledger/kinds';
import { GoalRow, InvestmentRow } from '@/features/wealth/rows';
import { cn } from '@/lib/cn';
import { moneyText } from '@/lib/money';
import type { Home } from './api';

function Block({ title, to, link, children }: { title: string; to: string; link: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className="pt-5 pb-6">
      <div className="flex items-baseline justify-between gap-4 px-4 pb-3 sm:px-6">
        <h2 className="font-semibold">{title}</h2>
        <Link to={to} className="text-[13px] text-muted tabular-nums transition-colors hover:text-accent">
          {link}
        </Link>
      </div>
      {children}
    </section>
  );
}

export function AccountLines({ home: { accounts } }: { home: Home }) {
  if (accounts.length === 0) return null;
  return (
    <Block title="Accounts" to="/accounts" link="See all">
      <ul className="divide-y divide-line border-t border-line">
        {accounts.map(({ id, name, kind, balance }) => {
          const Icon = accountIcon[kind];
          return (
            <li key={id}>
              <Link to={`/accounts/${id}`} className="flex min-h-12 items-center gap-3 px-4 transition-colors hover:bg-sunken focus-visible:-outline-offset-2 sm:px-6">
                <Icon aria-hidden size={18} strokeWidth={1.75} className="shrink-0 text-muted" />
                <span className="min-w-0 flex-1 truncate">{name}</span>
                <span className={cn('font-semibold tabular-nums', balance < 0 && 'text-danger')}>{moneyText(balance)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Block>
  );
}

export function WealthLines({ home: { goals, investments } }: { home: Home }) {
  if (goals.length + investments.length === 0) return null;
  return (
    <Block title="Akiba and investment" to="/wealth" link="See all">
      <ul className="divide-y divide-line border-t border-line">
        {goals.map((goal) => (
          <GoalRow key={goal.id} goal={goal} />
        ))}
        {investments.map((investment) => (
          <InvestmentRow key={investment.id} investment={investment} />
        ))}
      </ul>
    </Block>
  );
}
