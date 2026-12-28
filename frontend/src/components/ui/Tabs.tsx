import * as Radix from '@radix-ui/react-tabs';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface Tab {
  id: string;
  label: string;
  count?: number;
  content: ReactNode;
}

interface TabsProps {
  /** Names the group for assistive technology. */
  label: string;
  tabs: Tab[];
  value: string;
  /** Keep the value in the address, so links and Back return to the same tab. */
  onChange: (value: string) => void;
  className?: string;
  contentClassName?: string;
}

/** Two to six views of one subject. The line slides to the open tab. */
export function Tabs({ label, tabs, value, onChange, className, contentClassName }: TabsProps) {
  const list = useRef<HTMLDivElement>(null);
  const [line, setLine] = useState<{ left: number; width: number }>();

  useLayoutEffect(() => {
    const box = list.current;
    if (!box) return;
    const measure = () => {
      const tab = box.querySelector<HTMLElement>('[data-state=active]');
      if (tab) setLine({ left: tab.offsetLeft, width: tab.offsetWidth });
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    for (const tab of box.querySelectorAll('[role=tab]')) observer.observe(tab);
    return () => observer.disconnect();
  }, [value, tabs.length]);

  return (
    <Radix.Root value={value} onValueChange={onChange}>
      <div className={cn('border-b border-line', className)}>
        <div className="scroll-x">
          <Radix.List ref={list} aria-label={label} className="relative flex w-max gap-6">
            {tabs.map((tab) => (
              <Radix.Trigger
                key={tab.id}
                value={tab.id}
                className="h-11 whitespace-nowrap text-muted transition-colors hover:text-ink focus-visible:-outline-offset-2 data-[state=active]:font-medium data-[state=active]:text-ink"
              >
                {tab.label}
                {tab.count !== undefined && (
                  <span className="ml-1.5 font-normal text-muted tabular-nums">{tab.count}</span>
                )}
              </Radix.Trigger>
            ))}
            <span
              aria-hidden
              style={line && { width: line.width, translate: `${line.left}px` }}
              className="absolute bottom-0 left-0 h-0.5 bg-accent transition-[translate,width] duration-300 ease-out-expo"
            />
          </Radix.List>
        </div>
      </div>
      {tabs.map((tab) => (
        <Radix.Content key={tab.id} value={tab.id} className={cn('animate-fade-in outline-offset-4', contentClassName)}>
          {tab.content}
        </Radix.Content>
      ))}
    </Radix.Root>
  );
}
