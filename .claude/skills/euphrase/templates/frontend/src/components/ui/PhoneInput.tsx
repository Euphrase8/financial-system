import { useMemo, useRef, useState } from 'react';
import { Input, type ControlProps } from './FormField';
import { Select } from './Select';
import { useCaret } from './use-caret';

interface Country {
  code: string;
  name: string;
  dial: string;
  /** Shortest and longest number after the country code. */
  digits: [number, number];
}

/** Keep the countries the product serves. The server checks the number again. */
const countries: Country[] = [
  { code: 'TZ', name: 'Tanzania', dial: '255', digits: [9, 9] },
  { code: 'KE', name: 'Kenya', dial: '254', digits: [9, 9] },
  { code: 'UG', name: 'Uganda', dial: '256', digits: [9, 9] },
  { code: 'RW', name: 'Rwanda', dial: '250', digits: [9, 9] },
  { code: 'BI', name: 'Burundi', dial: '257', digits: [8, 8] },
  { code: 'CD', name: 'DR Congo', dial: '243', digits: [9, 9] },
  { code: 'ZM', name: 'Zambia', dial: '260', digits: [9, 9] },
  { code: 'MW', name: 'Malawi', dial: '265', digits: [7, 9] },
  { code: 'MZ', name: 'Mozambique', dial: '258', digits: [8, 9] },
  { code: 'ZA', name: 'South Africa', dial: '27', digits: [9, 9] },
  { code: 'NG', name: 'Nigeria', dial: '234', digits: [8, 10] },
  { code: 'GH', name: 'Ghana', dial: '233', digits: [9, 9] },
  { code: 'EG', name: 'Egypt', dial: '20', digits: [8, 10] },
  { code: 'AE', name: 'United Arab Emirates', dial: '971', digits: [8, 9] },
  { code: 'IN', name: 'India', dial: '91', digits: [10, 10] },
  { code: 'CN', name: 'China', dial: '86', digits: [10, 11] },
  { code: 'GB', name: 'United Kingdom', dial: '44', digits: [9, 10] },
  { code: 'DE', name: 'Germany', dial: '49', digits: [6, 11] },
  { code: 'FR', name: 'France', dial: '33', digits: [9, 9] },
  { code: 'US', name: 'United States', dial: '1', digits: [10, 10] },
  { code: 'CA', name: 'Canada', dial: '1', digits: [10, 10] },
];

const options = countries.map(({ code, name, dial }) => ({ value: code, label: name, hint: `+${dial}` }));
const byDial = [...countries].sort((a, b) => b.dial.length - a.dial.length);
const countryOf = (value: string) => byDial.find(({ dial }) => value.startsWith(`+${dial}`));
const digit = /\d/;

/** Length only. A code sent to the phone is the real proof. */
export function isPhone(value: string): boolean {
  const country = countryOf(value);
  if (!country) return false;
  const length = value.length - country.dial.length - 1;
  return length >= country.digits[0] && length <= country.digits[1];
}

interface PhoneInputProps extends Partial<ControlProps> {
  /** International form: "+255712345678", or "". */
  value: string;
  onChange: (value: string) => void;
  defaultCountry?: string;
  disabled?: boolean;
  'aria-label'?: string;
  onBlur?: () => void;
}

/** Country and number side by side. A pasted international number sets both. */
export function PhoneInput({ value, onChange, defaultCountry = 'TZ', disabled, ...control }: PhoneInputProps) {
  const input = useRef<HTMLInputElement>(null);
  const keep = useCaret(input, digit);
  const [chosen, setChosen] = useState(defaultCountry);
  const country = useMemo(() => {
    const picked = countries.find(({ code }) => code === chosen);
    // Two countries can share a code, so the choice wins while it still fits.
    return (value && picked && !value.startsWith(`+${picked.dial}`) ? countryOf(value) : picked) ?? countries[0];
  }, [chosen, value]);
  const dial = country?.dial ?? '';
  const local = value.slice(dial.length + 1);

  const accept = (text: string) => {
    const plain = text.replace(/[^\d+]/g, '').replace(/^00/, '+');
    const pasted = plain.startsWith('+') ? countryOf(plain) : undefined;
    // People write the leading zero of a local number. The international form has none.
    const rest = (pasted ? plain.slice(1 + pasted.dial.length) : plain.replace('+', '')).replace(/^0+/, '');
    const target = pasted ?? country;
    if (pasted) setChosen(pasted.code);
    const digits = rest.slice(0, target?.digits[1]);
    onChange(digits ? `+${target?.dial}${digits}` : '');
  };

  return (
    <div className="flex gap-2">
      <Select
        aria-label="Country"
        disabled={disabled}
        options={options}
        value={country?.code}
        display={(option) => option.hint ?? ''}
        onChange={(code) => {
          const next = countries.find((one) => one.code === code);
          if (!next) return;
          setChosen(next.code);
          if (local) onChange(`+${next.dial}${local.slice(0, next.digits[1])}`);
        }}
        className="w-26 shrink-0 tabular-nums"
      />
      <Input
        {...control}
        ref={input}
        type="tel"
        autoComplete="tel-national"
        disabled={disabled}
        value={local.replace(/(\d{3})(?=\d)/g, '$1 ')}
        onChange={(event) => {
          const { value: text, selectionStart } = event.target;
          keep(text.slice(0, selectionStart ?? text.length).replace(/^0/, ''));
          accept(text);
        }}
        className="tabular-nums"
      />
    </div>
  );
}
