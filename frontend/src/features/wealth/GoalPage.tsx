import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { SuccessCheck } from '@/components/motion/SuccessCheck';
import { EmptyState } from '@/components/shared/States';
import { Button } from '@/components/ui/Button';
import { Progress } from '@/components/ui/Progress';
import { useMe } from '@/features/identity/queries';
import { moneyText } from '@/lib/money';
import { useStored } from '@/lib/use-stored';
import { wealthApi, type Goal } from './api';
import { GoalForm } from './GoalForm';
import { Loaded } from './Loaded';
import { MoveForm, type MoveFor } from './MoveForm';
import { MoveList } from './MoveList';
import { useGoal } from './queries';
import { Facts, RecordHeader } from './RecordHeader';
import { usePanel } from './use-panel';
import { dayText, isReached } from './wealth';

export function GoalPage() {
  const { id = '' } = useParams();
  return <Loaded query={useGoal(id)}>{(goal) => <Detail key={goal.id} goal={goal} />}</Loaded>;
}

function Detail({ goal }: { goal: Goal }) {
  const { currency } = useMe();
  const moving = usePanel<MoveFor>();
  const changing = usePanel<Goal>();
  const move = (release: boolean) => moving.show({ target: { kind: 'goals', id: goal.id, name: goal.name, accounts: goal.accounts }, release });
  const moves = goal.moves ?? [];
  return (
    <>
      <RecordHeader title={goal.name} archived={goal.archived_at !== null} onChange={() => changing.show(goal)} archive={(archived) => wealthApi.changeGoal(goal.id, { archived })}>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-[36px] leading-none font-semibold tracking-tight tabular-nums">
              <span className="mr-2 text-base font-medium text-muted">{currency}</span>
              {moneyText(goal.held)}
            </p>
            {goal.target !== null && <p className="mt-3 text-[13px] text-muted tabular-nums">of {moneyText(goal.target)}</p>}
          </div>
          {!goal.archived_at && (
            <div className="flex gap-2 max-sm:w-full max-sm:*:flex-1">
              {goal.held > 0 && <Button onClick={() => move(true)}>Release</Button>}
              <Button onClick={() => move(false)}>Set aside</Button>
            </div>
          )}
        </div>
        {goal.target !== null && <Progress label={`${goal.name} reached`} value={Math.min(1, goal.held / goal.target)} className="mt-5 h-2" />}
        {isReached(goal) && <Reached goal={goal} />}
        <Facts
          facts={[
            ['Left', goal.target !== null && !isReached(goal) && moneyText(goal.target - goal.held)],
            ['Wanted by', goal.target_on && dayText(goal.target_on)],
            ['Expected with your salary', goal.finish_on && dayText(goal.finish_on)],
            ...goal.accounts.map(({ name, amount }): [string, string] => [`In ${name}`, moneyText(amount)]),
          ]}
        />
      </RecordHeader>
      {moves.length === 0 ? <EmptyState art="activity" title="Nothing set aside yet" /> : <MoveList moves={moves} />}
      {moving.shown && <MoveForm key={moving.shown.clientId} {...moving.shown.value} clientId={moving.shown.clientId} open={moving.open} onOpenChange={moving.onOpenChange} />}
      {changing.shown && <GoalForm key={changing.shown.clientId} goal={changing.shown.value} clientId={changing.shown.clientId} open={changing.open} onOpenChange={changing.onOpenChange} />}
    </>
  );
}

/** Draws the large tick the first time this device sees the goal reached. Later it is a plain line. */
function Reached({ goal }: { goal: Goal }) {
  const [seen, setSeen] = useStored<string[]>('goals-reached', []);
  const [first] = useState(!seen.includes(goal.id));
  if (!first) return <p className="mt-4 font-medium text-success">Goal reached</p>;
  return (
    <div role="status" className="mt-8 grid justify-items-center gap-3 text-center" onAnimationEnd={() => !seen.includes(goal.id) && setSeen([...seen, goal.id])}>
      <SuccessCheck size={72} />
      <p className="font-medium">You reached {goal.name}</p>
    </div>
  );
}
