import type { ReactNode } from 'react';
import { BackLink, Breadcrumb, type Crumb } from './Breadcrumb';

const home: Crumb = { label: 'Home', to: '/' };

interface PageHeaderProps {
  title: string;
  /** The way back, on pages below another page. */
  trail?: Crumb[];
  /** The way back on phones, Home unless told otherwise. The pages of the bar have none. The sidebar of computers has it. */
  back?: Crumb | null;
  actions?: ReactNode;
}

/** One line that stays at the top while the page moves. Descriptions are left out on purpose. */
export function PageHeader({ title, trail, back = home, actions }: PageHeaderProps) {
  return (
    <header className="sticky top-[env(safe-area-inset-top)] z-20 flex h-14 items-center gap-3 border-b border-line bg-canvas px-4 sm:px-6 print:static">
      <div className="flex min-w-0 flex-1 items-center">
        {trail ? <Breadcrumb trail={trail} /> : back && <BackLink {...back} className="lg:hidden" />}
        <h1 className="min-w-0 truncate text-lg font-semibold">{title}</h1>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2 max-sm:-mr-2.5 max-sm:gap-0 print:hidden">{actions}</div>}
    </header>
  );
}
