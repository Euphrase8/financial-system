import * as Radix from '@radix-ui/react-dialog';
import { Menu as MenuIcon, PanelLeftClose, PanelLeftOpen, Search, X } from 'lucide-react';
import { useCallback, useState, type ReactNode } from 'react';
import { IconButton } from '@/components/ui/IconButton';
import { cn } from '@/lib/cn';
import { AreaList } from './AreaList';
import type { NavArea } from './navigation';
import { FinderButton, PageFinder } from './PageFinder';
import { RailSidebar } from './RailSidebar';

export type SidebarStyle = 'classic' | 'rail' | 'floating';

interface AppShellProps {
  sidebar: SidebarStyle;
  areas: NavArea[];
  /** Full logo or product name. */
  logo: ReactNode;
  /** Square mark for narrow places. */
  mark: ReactNode;
  /** Account, theme or language. */
  footer?: ReactNode;
  /** Notifications on a phone. On larger screens they belong in the footer. */
  tools?: ReactNode;
  children: ReactNode;
}

const COLLAPSED = 'sidebar:collapsed';

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSED) === 'true';
  } catch {
    return false;
  }
}

/** The application frame. Every style reads the same `areas` and shares one phone drawer. */
export function AppShell({ sidebar, areas, logo, mark, footer, tools, children }: AppShellProps) {
  const [drawer, setDrawer] = useState(false);
  const [finding, setFinding] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const onFind = useCallback((open: boolean) => setFinding(open), []);
  const find = () => setFinding(true);

  const toggle = () => {
    setCollapsed(!collapsed);
    try {
      localStorage.setItem(COLLAPSED, String(!collapsed));
    } catch {
      // Storage can be blocked. The choice then lasts for this visit.
    }
  };

  return (
    <div className="min-h-dvh bg-canvas lg:flex print:block">
      <a
        href="#content"
        className="fixed top-2 left-2 z-50 -translate-y-16 rounded-md bg-accent px-4 py-2 text-accent-ink focus:translate-y-0"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-20 flex h-14 items-center gap-1 border-b border-line bg-canvas px-2 lg:hidden print:hidden">
        <IconButton icon={MenuIcon} label="Open menu" onClick={() => setDrawer(true)} className="sm:size-11" />
        <div className="min-w-0 flex-1">{logo}</div>
        {tools}
        <IconButton icon={Search} label="Find a page" onClick={find} className="sm:size-11" />
      </header>

      {sidebar === 'classic' && (
        <aside
          className={cn(
            'sticky top-0 hidden h-dvh shrink-0 flex-col overflow-hidden border-r border-line transition-[width] duration-250 ease-out-expo lg:flex print:hidden',
            collapsed ? 'w-[67px]' : 'w-60',
          )}
        >
          <div className={cn('flex h-14 shrink-0 items-center', collapsed ? 'justify-center' : 'justify-between pr-3 pl-6')}>
            {!collapsed && logo}
            <IconButton
              icon={collapsed ? PanelLeftOpen : PanelLeftClose}
              label={collapsed ? 'Expand menu' : 'Collapse menu'}
              onClick={toggle}
            />
          </div>
          <div className="px-3 pb-3">
            <FinderButton onClick={find} collapsed={collapsed} />
          </div>
          <nav aria-label="Main" className="scroll-y min-h-0 flex-1 px-3 pb-3">
            <AreaList areas={areas} collapsed={collapsed} />
          </nav>
          {footer && !collapsed && <div className="border-t border-line p-3">{footer}</div>}
        </aside>
      )}

      {sidebar === 'rail' && (
        <aside className="sticky top-0 hidden h-dvh shrink-0 lg:flex print:hidden">
          <RailSidebar areas={areas} mark={mark} finder={<FinderButton onClick={find} />} footer={footer} />
        </aside>
      )}

      {sidebar === 'floating' && (
        <aside className="sticky top-3 m-3 mr-0 hidden h-[calc(100dvh-1.5rem)] w-60 shrink-0 flex-col rounded-2xl bg-brand text-brand-ink lg:flex print:hidden">
          <div className="flex h-16 shrink-0 items-center px-6">{logo}</div>
          <div className="px-3 pb-3">
            <FinderButton onClick={find} tone="brand" />
          </div>
          <nav aria-label="Main" className="scroll-y min-h-0 flex-1 px-3 pb-3">
            <AreaList areas={areas} tone="brand" />
          </nav>
          {footer && <div className="p-3 [--ink:var(--brand-ink)] [--muted:var(--brand-muted)] [--sunken:rgb(255_255_255/0.08)]">{footer}</div>}
        </aside>
      )}

      <main id="content" tabIndex={-1} className="min-w-0 flex-1 outline-none">
        {children}
      </main>

      <Radix.Root open={drawer} onOpenChange={setDrawer}>
        <Radix.Portal>
          <Radix.Overlay className="fixed inset-0 z-40 bg-brand/40 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in lg:hidden" />
          <Radix.Content
            aria-describedby={undefined}
            className="fixed inset-y-0 left-0 z-50 flex w-[min(320px,85vw)] flex-col bg-surface text-sm text-ink shadow-float outline-none data-[state=closed]:animate-slide-out data-[state=open]:animate-slide-in lg:hidden"
          >
            <Radix.Title className="sr-only">Menu</Radix.Title>
            <div className="flex h-14 shrink-0 items-center justify-between pr-2 pl-6">
              {logo}
              <Radix.Close asChild>
                <IconButton icon={X} label="Close menu" motion="turn" className="sm:size-11" />
              </Radix.Close>
            </div>
            <nav aria-label="Main" className="scroll-y min-h-0 flex-1 px-3 py-2">
              <AreaList areas={areas} onNavigate={() => setDrawer(false)} />
            </nav>
            {footer && <div className="border-t border-line p-3">{footer}</div>}
          </Radix.Content>
        </Radix.Portal>
      </Radix.Root>

      <PageFinder areas={areas} open={finding} onOpenChange={onFind} />
    </div>
  );
}
