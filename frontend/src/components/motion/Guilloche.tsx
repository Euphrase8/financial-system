import { cn } from '@/lib/cn';

const STEPS = 240;

/** One closed wave around a circle. Many of them, each turned a little, weave the net seen on banknotes. */
function wave(radius: number, depth: number, petals: number, phase: number): string {
  const points = Array.from({ length: STEPS }, (_, step) => {
    const angle = (step / STEPS) * Math.PI * 2;
    const reach = radius + depth * Math.sin(petals * angle + phase);
    return `${(reach * Math.cos(angle)).toFixed(1)} ${(reach * Math.sin(angle)).toFixed(1)}`;
  });
  return `M${points.join('L')}Z`;
}

const weave = (count: number, radius: number, depth: number, petals: number) =>
  Array.from({ length: count }, (_, index) => wave(radius, depth, petals, (index / count) * Math.PI * 2));

const outer = weave(12, 330, 64, 10);
const inner = weave(10, 190, 52, 8);

/** Banknote line work that turns slowly behind the content. Colors come from tokens. */
export function Guilloche({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="-400 -400 800 800" fill="none" className={cn('pointer-events-none', className)}>
      <g className="animate-turn stroke-brand-glow/20">
        {outer.map((d) => (
          <path key={d} d={d} />
        ))}
        <path d={outer[0]} pathLength={1} strokeDasharray="0.08 1.2" strokeWidth={2} strokeLinecap="round" className="animate-flow stroke-brand-glow motion-reduce:hidden" />
      </g>
      <g className="animate-turn stroke-coin/20 [animation-direction:reverse]">
        {inner.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}
