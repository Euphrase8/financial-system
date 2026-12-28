import type { ReactNode } from 'react';
import { Breadcrumb, type Crumb } from './Breadcrumb';

interface PageHeaderProps {
  title: string;
  /** The way back, on pages below another page. */
  trail?: Crumb[];
  actions?: ReactNode;
}

/** One line that stays at the top while the page moves. Descriptions are left out on purpose. */
export function PageHeader({ title, trail, actions }: PageHeaderProps) {
  return (
    <header className="sticky top-[env(safe-area-inset-top)] z-20 flex h-14 items-center gap-3 border-b border-line bg-canvas px-4 sm:px-6 print:static">
      <div className="flex min-w-0 flex-1 items-center">
        {trail && <Breadcrumb trail={trail} />}
        <h1 className="min-w-0 truncate text-lg font-semibold">{title}</h1>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2 print:hidden">{actions}</div>}
    </header>
  );
}
