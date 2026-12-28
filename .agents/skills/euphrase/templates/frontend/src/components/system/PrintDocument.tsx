import type { ReactNode } from 'react';
import type { Fact } from '@/components/record/RecordLayout';

export interface DocumentLine {
  id: string;
  item: string;
  detail?: string;
  quantity: string;
  price: string;
  amount: string;
}

interface PrintDocumentProps {
  /** "Invoice". */
  kind: string;
  number: string;
  logo?: ReactNode;
  from: { name: string; lines: string[] };
  to: { label: string; name: string; lines: string[] };
  /** Dates and references. */
  facts: Fact[];
  lines: DocumentLine[];
  /** Formatted. The last one is the amount that matters. */
  totals: { label: string; value: string }[];
  /** How to pay, terms, thanks. */
  notes?: ReactNode;
  /** Registration and tax numbers, on every page. */
  footer?: string;
}

/**
 * An A4 page on screen and on paper. `window.print()` also saves it as PDF. For files
 * that are sent by email, build the PDF on the server from the same data.
 */
export function PrintDocument({ kind, number, logo, from, to, facts, lines, totals, notes, footer }: PrintDocumentProps) {
  const total = totals.at(-1);
  return (
    <article
      data-print-page
      className="mx-auto flex min-h-[297mm] w-full max-w-[210mm] flex-col border border-line bg-white p-6 text-[13px] leading-5 text-[#18181b] [--line:#e6e6e9] [--muted:#5f5f69] sm:p-[16mm] print:min-h-0 print:max-w-none print:border-0 print:p-0"
    >
      <header className="flex items-start justify-between gap-8">
        <div>
          {logo}
          <p className="mt-3 text-base font-semibold">{from.name}</p>
          {from.lines.map((line) => (
            <p key={line} className="text-muted">
              {line}
            </p>
          ))}
        </div>
        <div className="text-right">
          <h1 className="text-2xl font-semibold tracking-tight">{kind}</h1>
          <p className="mt-1 text-base text-muted tabular-nums">{number}</p>
        </div>
      </header>

      <div className="mt-10 grid gap-8 sm:grid-cols-2 print:grid-cols-2">
        <div>
          <p className="text-xs text-muted">{to.label}</p>
          <p className="mt-1 font-semibold">{to.name}</p>
          {to.lines.map((line) => (
            <p key={line} className="text-muted">
              {line}
            </p>
          ))}
        </div>
        <dl className="content-start sm:justify-self-end sm:text-right print:justify-self-end print:text-right">
          {facts.map(({ label, value }) => (
            <div key={label} className="flex justify-between gap-8">
              <dt className="text-muted">{label}</dt>
              <dd className="tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <table className="mt-10 w-full border-collapse">
        <thead>
          <tr className="border-b border-[#18181b] text-left">
            <th scope="col" className="pb-2 font-medium">
              Item
            </th>
            <th scope="col" className="pb-2 pl-4 text-right font-medium">
              Quantity
            </th>
            <th scope="col" className="pb-2 pl-4 text-right font-medium max-sm:hidden print:table-cell">
              Price
            </th>
            <th scope="col" className="pb-2 pl-4 text-right font-medium">
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.id} className="break-inside-avoid border-b border-line align-top tabular-nums">
              <td className="py-2.5">
                {line.item}
                {line.detail && <span className="block text-muted">{line.detail}</span>}
              </td>
              <td className="py-2.5 pl-4 text-right">{line.quantity}</td>
              <td className="py-2.5 pl-4 text-right max-sm:hidden print:table-cell">{line.price}</td>
              <td className="py-2.5 pl-4 text-right">{line.amount}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="mt-4 ml-auto w-full max-w-72 break-inside-avoid tabular-nums">
        {totals.slice(0, -1).map(({ label, value }) => (
          <div key={label} className="flex justify-between gap-6 py-1 text-muted">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
        {total && (
          <div className="mt-1 flex justify-between gap-6 border-t border-[#18181b] pt-2.5 text-lg font-semibold">
            <dt>{total.label}</dt>
            <dd>{total.value}</dd>
          </div>
        )}
      </dl>

      {notes && <div className="mt-12 max-w-md break-inside-avoid text-muted">{notes}</div>}
      {footer && <footer className="mt-auto border-t border-line pt-3 text-xs text-muted print:mt-12">{footer}</footer>}
    </article>
  );
}
