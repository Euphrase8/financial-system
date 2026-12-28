import { NavLink, Outlet } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { PageHeader } from './PageHeader';

export interface SettingsSection {
  to: string;
  label: string;
}

/** One sidebar entry, inner navigation, thin divider, nested route content. */
export function SettingsLayout({ title, sections }: { title: string; sections: SettingsSection[] }) {
  return (
    <div className="flex min-h-full flex-col">
      <PageHeader title={title} />
      <div className="flex flex-1 flex-col md:min-h-[calc(100dvh-60px)] md:flex-row">
        <nav
          aria-label={title}
          className="flex gap-1 max-md:scroll-x border-b border-line px-4 py-2 md:w-56 md:shrink-0 md:flex-col md:border-r md:border-b-0 md:px-3 md:py-4"
        >
          {sections.map((section) => (
            <NavLink
              key={section.to}
              to={section.to}
              className={({ isActive }) =>
                cn(
                  'flex h-11 shrink-0 items-center rounded-md px-3 text-muted transition-colors hover:text-ink md:h-9',
                  isActive && 'bg-sunken font-medium text-ink',
                )
              }
            >
              {section.label}
            </NavLink>
          ))}
        </nav>
        <div className="min-w-0 flex-1 p-4 sm:p-6">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
