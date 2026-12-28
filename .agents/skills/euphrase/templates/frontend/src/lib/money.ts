/**
 * Money is decimal text such as "1250.50". Sums run on whole minor units, so no
 * amount ever becomes 0.30000000000000004. The server computes the total again.
 */
function toUnits(value: string, decimals: number): bigint {
  const [whole = '', part = ''] = value.trim().split('.');
  const digits = `${whole.replace(/[^\d-]/g, '')}${part.replace(/\D/g, '').slice(0, decimals).padEnd(decimals, '0')}`;
  return /\d/.test(digits) ? BigInt(digits) : 0n;
}

function fromUnits(units: bigint, decimals: number): string {
  const text = String(units < 0n ? -units : units).padStart(decimals + 1, '0');
  const sign = units < 0n ? '-' : '';
  return decimals === 0 ? sign + text : `${sign}${text.slice(0, -decimals)}.${text.slice(-decimals)}`;
}

/** Divides and rounds half away from zero, as invoices do. */
const divide = (value: bigint, by: bigint) => (value + (value < 0n ? -by : by) / 2n) / by;

export interface LineAmount {
  quantity: string;
  price: string;
}

/** Quantities keep up to three decimals: 1.250 kg. */
export function lineTotal({ quantity, price }: LineAmount, decimals = 2): string {
  return fromUnits(divide(toUnits(quantity, 3) * toUnits(price, decimals), 1000n), decimals);
}

/** `taxRate` is a percentage: 18 or 7.5. */
export function documentTotals(lines: LineAmount[], taxRate = 0, decimals = 2) {
  const subtotal = lines.reduce((sum, line) => sum + toUnits(lineTotal(line, decimals), decimals), 0n);
  const tax = divide(subtotal * BigInt(Math.round(taxRate * 100)), 10_000n);
  return {
    subtotal: fromUnits(subtotal, decimals),
    tax: fromUnits(tax, decimals),
    total: fromUnits(subtotal + tax, decimals),
  };
}
