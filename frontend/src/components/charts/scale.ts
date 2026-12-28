/** Clean, evenly spaced axis values that cover the data and always include zero. */
export function ticksFor(values: number[], target = 4): number[] {
  const top = Math.max(0, ...values);
  const bottom = Math.min(0, ...values);
  const span = top - bottom || 1;
  const size = 10 ** Math.floor(Math.log10(span / target));
  const step = size * ([1, 2, 2.5, 5, 10].find((nice) => nice * size * target >= span) ?? 10);
  const first = Math.floor(bottom / step);
  const last = Math.max(Math.ceil(top / step), first + 1);
  return Array.from({ length: last - first + 1 }, (_, index) => (first + index) * step);
}

/** A smooth line through every point that never rises above or dips below the data. */
export function linePath(points: [number, number][]): string {
  const slopes = points.slice(1).map(([x, y], index) => {
    const [px, py] = points[index] ?? [x, y];
    return x === px ? 0 : (y - py) / (x - px);
  });
  const tangents = points.map((_, index) => {
    const before = slopes[index - 1] ?? slopes[index] ?? 0;
    const after = slopes[index] ?? before;
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  const n = (value: number) => value.toFixed(2);
  return points
    .map(([x, y], index) => {
      const previous = points[index - 1];
      if (!previous) return `M${n(x)},${n(y)}`;
      const [px, py] = previous;
      const third = (x - px) / 3;
      const leave = py + (tangents[index - 1] ?? 0) * third;
      const arrive = y - (tangents[index] ?? 0) * third;
      return `C${n(px + third)},${n(leave)} ${n(x - third)},${n(arrive)} ${n(x)},${n(y)}`;
    })
    .join('');
}

/** A bar from the baseline with a rounded data end. Works for negative values. */
export function barPath(x: number, width: number, base: number, end: number): string {
  const radius = Math.min(4, width / 2, Math.abs(base - end));
  const toward = end < base ? radius : -radius;
  return `M${x},${base}V${end + toward}Q${x},${end} ${x + radius},${end}H${x + width - radius}Q${x + width},${end} ${x + width},${end + toward}V${base}Z`;
}
