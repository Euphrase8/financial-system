import { linePath } from './scale';

const POINTS = 12;

/** Averages long series down, because daily noise hides the shape at this size. */
function calm(values: number[]): number[] {
  if (values.length <= POINTS) return values;
  return Array.from({ length: POINTS }, (_, index) => {
    const part = values.slice(
      Math.floor((index * values.length) / POINTS),
      Math.floor(((index + 1) * values.length) / POINTS),
    );
    return part.reduce((sum, value) => sum + value, 0) / part.length;
  });
}

/** Shape of the trend beside a figure. The figure carries the value, so this is decorative. */
export function Sparkline({ values: raw }: { values: number[] }) {
  const values = calm(raw);
  const [width, height, inset] = [96, 32, 4];
  const low = Math.min(...values);
  const span = Math.max(...values) - low || 1;
  const points = values.map((value, index): [number, number] => [
    inset + (index / Math.max(1, values.length - 1)) * (width - inset * 2),
    height - inset - ((value - low) / span) * (height - inset * 2),
  ]);
  const end = points.at(-1);
  if (!end) return null;
  return (
    <svg aria-hidden width={width} height={height} className="shrink-0">
      <path
        d={linePath(points)}
        fill="none"
        stroke="var(--chart-quiet)"
        strokeWidth={1.5}
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray={1}
        className="animate-trace"
      />
      <circle cx={end[0]} cy={end[1]} r={3} fill="var(--chart-1)" />
    </svg>
  );
}
