import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { ticksFor } from './scale';

export interface ChartSeries {
  name: string;
  /** A chart token such as `var(--chart-1)`. A series keeps its color when others are filtered out. */
  color: string;
  values: number[];
}

export interface Geometry {
  x: (index: number) => number;
  y: (value: number) => number;
  /** Width available to each position. */
  band: number;
  active?: number;
}

export interface PlotProps {
  /** What the chart shows, for screen readers. */
  label: string;
  /** One per position, oldest first. */
  labels: string[];
  series: ChartSeries[];
  format: (value: number) => string;
  formatAxis?: (value: number) => string;
  height?: number;
}

const TOP = 8;
const FOOT = 28;

/** Axes, grid, crosshair and tooltip shared by every chart with positions along the bottom. */
export function Plot({
  label,
  labels,
  series,
  format,
  formatAxis = format,
  height = 240,
  banded = false,
  children,
}: PlotProps & { banded?: boolean; children: (geometry: Geometry) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState<number>();
  const count = labels.length;
  /** The last position that has a value, and the last one of the leading series. */
  const end = Math.min(count, Math.max(0, ...series.map(({ values }) => values.length)) || count) - 1;
  const rest = Math.min(end, (series[0]?.values.length || count) - 1);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setWidth(element.clientWidth || 640);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const ticks = ticksFor(series.flatMap(({ values }) => values));
  const names = ticks.map(formatAxis);
  const left = Math.max(...names.map((name) => name.length)) * 6.6 + 12;
  const low = ticks[0] ?? 0;
  const high = ticks.at(-1) ?? 1;
  const inner = Math.max(1, width - left - (banded ? 0 : 6));
  const band = banded ? inner / Math.max(1, count) : inner / Math.max(1, count - 1);
  const geometry: Geometry = {
    x: (index) => left + (banded ? (index + 0.5) * band : index * band),
    y: (value) => TOP + ((high - value) / (high - low)) * (height - TOP - FOOT),
    band,
    active,
  };

  // Half as wide again, because the first and last labels shift inward to stay inside.
  const longest = Math.max(0, ...labels.map((text) => text.length)) * 10 + 24;
  const every = Math.max(1, Math.ceil(longest / band));

  const point = (event: PointerEvent) => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    const offset = (event.clientX - box.left - left) / band;
    const index = banded ? Math.floor(offset) : Math.round(offset);
    setActive(Math.min(end, Math.max(0, index)));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const at = active ?? rest;
    const next = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: end }[event.key];
    if (event.key === 'Escape') setActive(undefined);
    if (next === undefined) return;
    event.preventDefault();
    setActive(Math.min(end, Math.max(0, next)));
  };

  if (count === 0) return null;
  const shown = active === undefined ? rest : Math.min(active, end);
  /** A line may end before another one does. */
  const known = series.filter(({ values }) => values.length === 0 || shown < values.length);
  const summary = known.map(({ name, values }) => `${name} ${format(values[shown] ?? 0)}`).join(', ');
  const at = geometry.x(shown);

  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={end + 1}
      aria-valuenow={shown + 1}
      aria-valuetext={`${labels[shown]}: ${summary}`}
      onPointerMove={point}
      onPointerDown={point}
      // A finger that lifts leaves the figure to be read. A tap elsewhere or a swipe puts it away.
      onPointerLeave={(event) => event.pointerType !== 'touch' && setActive(undefined)}
      onPointerCancel={() => setActive(undefined)}
      onFocus={(event) => event.currentTarget.matches(':focus-visible') && setActive(rest)}
      onBlur={() => setActive(undefined)}
      onKeyDown={onKeyDown}
      className="relative touch-pan-y rounded-sm select-none"
      style={{ height }}
    >
      <svg aria-hidden width={width} height={height} className="absolute inset-0 block overflow-visible">
        {ticks.map((tick, index) => (
          <g key={tick}>
            <line x1={left} x2={width} y1={geometry.y(tick)} y2={geometry.y(tick)} stroke="var(--line)" />
            <text x={0} y={geometry.y(tick)} dy="0.32em" className="fill-muted text-xs tabular-nums">
              {names[index]}
            </text>
          </g>
        ))}
        {labels.map((text, index) => {
          if ((count - 1 - index) % every !== 0) return null;
          const x = geometry.x(index);
          const half = text.length * 3.3;
          const anchor = x + half > width ? 'end' : x - half < left ? 'start' : 'middle';
          return (
            <text
              key={text}
              x={anchor === 'end' ? width : anchor === 'start' ? left : x}
              y={height - 4}
              textAnchor={anchor}
              className="fill-muted text-xs tabular-nums"
            >
              {text}
            </text>
          );
        })}
        {active !== undefined && !banded && (
          <line x1={at} x2={at} y1={TOP} y2={height - FOOT} stroke="var(--control)" />
        )}
        <g key={`${labels[0]}-${count}`}>{children(geometry)}</g>
      </svg>
      {active !== undefined && (
        <div
          aria-hidden
          className="pointer-events-none absolute top-0 left-0 z-10 transition-transform duration-100 ease-out"
          style={{ transform: `translate(${at}px, 4px)` }}
        >
          <div
            className="absolute top-0 min-w-36 animate-fade-in rounded-md border border-line bg-surface px-3 py-2 text-xs whitespace-nowrap shadow-float"
            style={at > width / 2 ? { right: 12 } : { left: 12 }}
          >
            <p className="text-muted">{labels[shown]}</p>
            {known.map(({ name, color, values }) => (
              <p key={name} className="mt-1 flex items-center gap-2">
                <span className="h-0.5 w-3 rounded-full" style={{ background: color }} />
                <span className="font-semibold tabular-nums">{format(values[shown] ?? 0)}</span>
                <span className="text-muted">{name}</span>
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
