import type { ReactNode } from 'react';

/** Title and actions only. Descriptions are left out on purpose. */
export function PageHeader({ title, actions }: { title: string; actions?: ReactNode }) {
  return (
    <header className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-2 sm:px-6">
      <h1 className="min-w-0 truncate text-lg font-semibold">{title}</h1>
      {actions && <div className="flex items-center gap-2 print:hidden">{actions}</div>}
    </header>
  );
}
