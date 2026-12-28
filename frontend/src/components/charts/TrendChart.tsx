import { Plot, type PlotProps } from './Plot';
import { linePath } from './scale';

/**
 * Change over time. The first series leads with a light fill; give a comparison
 * the quiet color. Never plot two different units on one chart.
 */
export function TrendChart(props: PlotProps) {
  const { series, labels } = props;
  return (
    <Plot {...props}>
      {({ x, y, active }) => {
        const last = labels.length - 1;
        // The lead is drawn last so that it stays on top.
        return series
          .map((line, index) => {
            const path = linePath(line.values.map((value, position) => [x(position), y(value)]));
            const lead = index === 0;
            const dot = active ?? (lead ? last : undefined);
            return (
              <g key={line.name}>
                {lead && (
                  <path
                    d={`${path}L${x(last)},${y(0)}L${x(0)},${y(0)}Z`}
                    fill={line.color}
                    fillOpacity={0.08}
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
                {dot !== undefined && (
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
