/** Set from PROJECT_PROFILE.md. Never hardcode these values in components. */
export interface LocaleSettings {
  locale: string;
  currency: string;
  timeZone: string;
}

export type Formatters = ReturnType<typeof createFormatters>;

export function createFormatters({ locale, currency, timeZone }: LocaleSettings) {
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency });
  const compactMoney = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    notation: 'compact',
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  });
  const number = new Intl.NumberFormat(locale);
  const compact = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 });
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
  const change = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 1,
    signDisplay: 'exceptZero',
  });
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone });
  const dateTime = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  });
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' });
  return {
    money: (value: number) => money.format(value),
    /** For figures and tooltips on charts. Tables keep the exact amount. */
    compactMoney: (value: number) => compactMoney.format(value),
    number: (value: number) => number.format(value),
    compact: (value: number) => compact.format(value),
    percent: (value: number) => percent.format(value),
    /** Always signed, so the direction never depends on color. */
    change: (value: number) => change.format(value),
    date: (iso: string) => date.format(new Date(iso)),
    dateTime: (iso: string) => dateTime.format(new Date(iso)),
    /** "5 min ago", then a date after a week. Show the exact time in `title`. */
    ago: (iso: string, now = Date.now()) => {
      const minutes = Math.round((new Date(iso).getTime() - now) / 60_000);
      if (Math.abs(minutes) < 60) return relative.format(minutes, 'minute');
      if (Math.abs(minutes) < 60 * 24) return relative.format(Math.round(minutes / 60), 'hour');
      if (Math.abs(minutes) < 60 * 24 * 7) return relative.format(Math.round(minutes / 1440), 'day');
      return date.format(new Date(iso));
    },
  };
}
