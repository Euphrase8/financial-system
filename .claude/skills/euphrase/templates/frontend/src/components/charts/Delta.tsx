import { cn } from '@/lib/cn';

interface DeltaProps {
  value: number;
  previous: number;
  format: (change: number) => string;
  /** Costs, returns and overdue amounts get better when they fall. */
  downIsGood?: boolean;
}

/** Signed change against the period before. Color only repeats what the sign says. */
export function Delta({ value, previous, format, downIsGood = false }: DeltaProps) {
  if (previous === 0) return <span className="text-[13px] text-muted">No earlier data</span>;
  const change = (value - previous) / Math.abs(previous);
  const text = format(change);
  const flat = text === format(0);
  const good = change > 0 !== downIsGood;
  return (
    <span className={cn('text-[13px] font-medium tabular-nums', flat ? 'text-muted' : good ? 'text-success' : 'text-danger')}>
      {text}
    </span>
  );
}
