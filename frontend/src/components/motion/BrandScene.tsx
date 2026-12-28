import { cn } from '@/lib/cn';

const LINES = 26;

function curve(index: number): string {
  const t = index / (LINES - 1);
  const start = 120 + t * 1010;
  const lift = 250 * Math.sin(t * Math.PI);
  return [
    `M-40 ${(start + 60).toFixed(0)}`,
    `C 180 ${(start - lift).toFixed(0)}, 330 ${(start + lift * 0.7).toFixed(0)}, 480 ${(start - 60).toFixed(0)}`,
    `S 720 ${(start - lift * 0.9 - 120).toFixed(0)}, 860 ${(start - 190).toFixed(0)}`,
  ].join(' ');
}

const curves = Array.from({ length: LINES }, (_, index) => curve(index));
const signals = [3, 8, 12, 17, 22];

interface BrandSceneProps {
  /** `dark` fills a brand panel. `quiet` sits behind content on the page background. */
  tone?: 'dark' | 'quiet';
  className?: string;
}

/** Original line landscape with light travelling through it. Colors come from tokens. */
export function BrandScene({ tone = 'dark', className }: BrandSceneProps) {
  const dark = tone === 'dark';
  return (
    <div
      aria-hidden
      className={cn('pointer-events-none absolute inset-0 overflow-hidden', dark && 'bg-brand', className)}
    >
      {dark && (
        <div className="absolute -right-1/4 -bottom-1/3 size-[110%] animate-drift bg-[radial-gradient(closest-side,var(--brand-glow),transparent)] opacity-35" />
      )}
      <svg
        viewBox="0 0 800 1000"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        className="absolute inset-0 size-full"
      >
        <g className={dark ? 'stroke-brand-ink/15' : 'stroke-ink/10'}>
          {curves.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        <g className={dark ? 'stroke-brand-ink' : 'stroke-accent'} strokeWidth={1.5} strokeLinecap="round">
          {signals.map((line, index) => (
            <path
              key={line}
              d={curves[line]}
              pathLength={1}
              strokeDasharray="0.12 1.2"
              style={{ animationDelay: `${index * -3.1}s`, animationDuration: `${12 + index * 2}s` }}
              className="animate-flow opacity-70 motion-reduce:hidden"
            />
          ))}
        </g>
      </svg>
      {dark && <div className="absolute inset-0 bg-linear-to-tr from-brand/85 to-transparent to-60%" />}
    </div>
  );
}
