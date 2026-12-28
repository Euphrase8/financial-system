import { useId, useMemo, useRef, type ComponentProps } from 'react';
import { cn } from '@/lib/cn';
import { Input } from './FormField';
import { useCaret } from './use-caret';

interface MoneyInputProps extends Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'type' | 'ref'> {
  /** Plain decimal text such as "1250.50", or "". Text keeps money exact; send it as it is. */
  value: string;
  onChange: (value: string) => void;
  /** Shown in the field. Leave out where a column already names it. */
  currency?: string;
  /** 0 where the currency is used without cents. */
  decimals?: number;
  locale?: string;
}

/** Groups thousands while typing. Accepts pasted amounts with symbols and separators. */
export function MoneyInput({
  value,
  onChange,
  currency,
  decimals = 2,
  locale = 'en-GB',
  className,
  onBlur,
  ...props
}: MoneyInputProps) {
  const input = useRef<HTMLInputElement>(null);
  const currencyId = useId();
  const { whole, point, matters } = useMemo(() => {
    const format = new Intl.NumberFormat(locale);
    const decimal = format.formatToParts(1.5).find(({ type }) => type === 'decimal')?.value ?? '.';
    return { whole: format, point: decimal, matters: new RegExp(`[\\d${decimal}]`) };
  }, [locale]);
  const keep = useCaret(input, matters);

  const parse = (text: string) => {
    const [left = '', ...rest] = text.split(point);
    const digits = left.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    if (rest.length === 0 || decimals === 0) return digits;
    return `${digits || '0'}.${rest.join('').replace(/\D/g, '').slice(0, decimals)}`;
  };
  const show = () => {
    if (!value) return '';
    const [left, cents] = value.split('.');
    const grouped = whole.format(BigInt(left || '0'));
    return cents === undefined ? grouped : `${grouped}${point}${cents}`;
  };

  return (
    <div className="relative">
      {currency && (
        <span
          id={currencyId}
          className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-sm font-medium text-muted sm:left-3.5 sm:text-[13px]"
        >
          {currency}
        </span>
      )}
      <Input
        {...props}
        ref={input}
        inputMode={decimals ? 'decimal' : 'numeric'}
        autoComplete="off"
        aria-describedby={cn(props['aria-describedby'], currency && currencyId) || undefined}
        value={show()}
        onChange={(event) => {
          const { value: text, selectionStart } = event.target;
          keep(text.slice(0, selectionStart ?? text.length));
          onChange(parse(text));
        }}
        onBlur={(event) => {
          const [left, cents] = value.split('.');
          if (cents !== undefined && cents.length < decimals) onChange(`${left}.${cents.padEnd(decimals, '0')}`);
          onBlur?.(event);
        }}
        className={cn('font-medium tabular-nums', currency ? 'pl-15 sm:pl-14' : 'text-right', className)}
      />
    </div>
  );
}
