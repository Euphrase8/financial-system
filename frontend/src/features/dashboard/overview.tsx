import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BarList } from '@/components/charts/BarList';
import { accountIcon } from '@/features/ledger/kinds';
import { GoalRow, InvestmentRow } from '@/features/wealth/rows';
import { cn } from '@/lib/cn';
import { formatDay } from '@/lib/dates';
import { moneyText } from '@/lib/money';
import type { Home } from './api';
import { entriesOf } from './home';

const shownCategories = 6;

function Block({ title, to, link, children }: { title: string; to: string; link: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className="border-t border-line pt-5 pb-6 first:border-t-0">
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
      <ul className="divide-y divide-line border-y border-line">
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

export function ThisMonth({ home }: { home: Home }) {
  const { income, spent, fees, fees_id, spending, period } = home.month;
  const facts = [
    { name: 'Income', value: income, to: entriesOf(home, { type: 'income' }) },
    { name: 'Spent', value: spent, to: entriesOf(home, { type: 'expense' }) },
    { name: 'Fees', value: fees, to: entriesOf(home, { category_id: fees_id }) },
  ];
  const shown = spending.slice(0, shownCategories).map(({ id, name, amount }) => ({ label: name, value: amount, to: entriesOf(home, { category_id: id }) }));
  return (
    <Block title={formatDay(`${period}-01`, 'en-GB', { month: 'long' })} to={entriesOf(home)} link="All entries">
      <dl className="grid grid-cols-3 gap-4 px-4 sm:px-6">
        {facts.map(({ name, value, to }) => (
          <div key={name} className="min-w-0">
            <dt className="text-[13px] text-muted">{name}</dt>
            <dd className="mt-1 font-semibold tabular-nums">
              <Link to={to} className="transition-colors hover:text-accent">
                {moneyText(value)}
              </Link>
            </dd>
          </div>
        ))}
      </dl>
      {shown.length > 0 && (
        <div className="mt-4 px-4 sm:px-6">
          <BarList rows={shown} format={moneyText} />
        </div>
      )}
    </Block>
  );
}

export function WealthLines({ home: { goals, investments } }: { home: Home }) {
  if (goals.length + investments.length === 0) return null;
  return (
    <Block title="Akiba and investment" to="/wealth" link="See all">
      <ul className="divide-y divide-line border-y border-line">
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
