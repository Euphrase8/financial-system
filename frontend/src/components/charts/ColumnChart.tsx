import { Plot, type PlotProps } from './Plot';
import { barPath } from './scale';

const GAP = 2;

/** Amounts per period, side by side for up to three series. */
export function ColumnChart(props: PlotProps) {
  const { series, labels } = props;
  return (
    <Plot {...props} banded>
      {({ x, y, band, active }) => {
        const gaps = GAP * (series.length - 1);
        const width = Math.max(2, Math.min(24, (band * 0.6 - gaps) / series.length));
        const group = width * series.length + gaps;
        return labels.map((text, position) => (
          <g
            key={text}
            opacity={active === undefined || active === position ? 1 : 0.4}
            className="transition-opacity duration-150"
          >
            {series.map(({ name, color, values }, index) => (
              <path
                key={name}
                d={barPath(x(position) - group / 2 + index * (width + GAP), width, y(0), y(values[position] ?? 0))}
                fill={color}
                className="animate-rise"
                style={{ transformOrigin: `0 ${y(0)}px`, animationDelay: `${Math.min(position * 20, 240)}ms` }}
              />
            ))}
          </g>
        ));
      }}
    </Plot>
  );
}
