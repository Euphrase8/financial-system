import { useId } from 'react';
import { Plot, type PlotProps } from './Plot';
import { linePath } from './scale';

/**
 * Change over time. The first series leads with a light fill; give a comparison
 * the quiet color. Never plot two different units on one chart.
 */
export function TrendChart({ area = 0.08, ...props }: PlotProps & { /** Strength of the fill at its top. */ area?: number }) {
  const { series } = props;
  const fill = useId();
  return (
    <Plot {...props}>
      {({ x, y, active }) => {
        // The lead is drawn last so that it stays on top.
        return series
          .map((line, index) => {
            // A line may end before the axis does, such as a month that is not over.
            const last = line.values.length - 1;
            const path = linePath(line.values.map((value, position) => [x(position), y(value)]));
            const lead = index === 0;
            const dot = active ?? (lead ? last : undefined);
            return (
              <g key={line.name}>
                {lead && (
                  <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={line.color} stopOpacity={area} />
                    <stop offset="1" stopColor={line.color} stopOpacity={area / 4} />
                  </linearGradient>
                )}
                {lead && last > 0 && (
                  <path
                    d={`${path}L${x(last)},${y(0)}L${x(0)},${y(0)}Z`}
                    fill={`url(#${fill})`}
                    className="animate-fade-in"
                  />
                )}
                <path
                  d={path}
                  fill="none"
                  stroke={line.color}
                  strokeWidth={lead ? 2 : 1.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pathLength={1}
                  strokeDasharray={1}
                  className="animate-trace"
                />
                {dot !== undefined && dot <= last && (
                  <circle
                    cx={x(dot)}
                    cy={y(line.values[dot] ?? 0)}
                    r={5}
                    fill={line.color}
                    stroke="var(--canvas)"
                    strokeWidth={2}
                  />
                )}
              </g>
            );
          })
          .reverse();
      }}
    </Plot>
  );
}
