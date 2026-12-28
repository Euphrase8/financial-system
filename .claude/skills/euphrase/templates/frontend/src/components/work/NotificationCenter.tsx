import * as Radix from '@radix-ui/react-popover';
import { Bell } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import type { Formatters } from '@/lib/format';

export interface Notification {
  id: string;
  /** What happened, with the record named: "Invoice 1042 is overdue". */
  title: string;
  at: string;
  read: boolean;
  /** The page where something can be done about it. */
  to: string;
}

interface NotificationCenterProps {
  /** Newest first. */
  items: Notification[];
  onRead: (ids: string[]) => void;
  format: Formatters;
  /** Where people choose what they are told about. */
  settingsTo?: string;
}

/** The bell. Only things this person should act on or asked to know. */
export function NotificationCenter({ items, onRead, format, settingsTo }: NotificationCenterProps) {
  const [open, setOpen] = useState(false);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const unread = items.filter(({ read }) => !read);
  const shown = onlyUnread ? unread : items;
  const label = unread.length ? `Notifications, ${unread.length} unread` : 'Notifications';

  return (
    <Radix.Root open={open} onOpenChange={setOpen}>
      <Radix.Trigger asChild>
        <button
          type="button"
          aria-label={label}
          title={label}
          className="group/control relative inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-md px-2 text-muted transition-colors hover:bg-sunken hover:text-ink data-[state=open]:bg-sunken data-[state=open]:text-ink sm:h-8 sm:min-w-8"
        >
          <Bell
            aria-hidden
            size={16}
            strokeWidth={1.75}
            className="origin-top transition-transform duration-200 group-hover/control:-rotate-12 motion-reduce:transition-none"
          />
          {unread.length > 0 && (
            <span key={unread.length} className="animate-pop-in text-xs font-semibold text-accent tabular-nums">
              {unread.length > 99 ? '99+' : unread.length}
            </span>
          )}
        </button>
      </Radix.Trigger>
      <Radix.Portal>
        <Radix.Content
          align="end"
          sideOffset={6}
          collisionPadding={8}
          aria-label="Notifications"
          data-phone-sheet
          className="z-[60] flex origin-(--radix-popover-content-transform-origin) flex-col overflow-hidden rounded-xl border border-line bg-surface text-sm text-ink shadow-float outline-none data-[state=closed]:animate-pop-out data-[state=open]:animate-pop-in max-sm:max-h-[calc(100dvh-24px)] sm:max-h-[min(560px,var(--radix-popover-content-available-height))] sm:w-96"
        >
          <header className="flex h-12 shrink-0 items-center justify-between gap-4 border-b border-line pr-2 pl-4">
            <div role="group" aria-label="Show" className="flex h-full gap-5">
              {[false, true].map((value) => (
                <button
                  key={String(value)}
                  type="button"
                  aria-pressed={onlyUnread === value}
                  onClick={() => setOnlyUnread(value)}
                  className="border-b-2 border-transparent text-[13px] text-muted transition-colors hover:text-ink aria-pressed:border-accent aria-pressed:font-medium aria-pressed:text-ink"
                >
                  {value ? 'Unread' : 'All'}
                </button>
              ))}
            </div>
            <Button size="sm" variant="ghost" disabled={unread.length === 0} onClick={() => onRead(unread.map(({ id }) => id))}>
              Mark all read
            </Button>
          </header>
          <ul className="scroll-y min-h-0 flex-1">
            {shown.map((item) => (
              <li key={item.id}>
                <Link
                  to={item.to}
                  onClick={() => {
                    if (!item.read) onRead([item.id]);
                    setOpen(false);
                  }}
                  className="flex items-start gap-3 border-b border-line px-4 py-3 transition-colors hover:bg-sunken focus-visible:-outline-offset-2"
                >
                  <span
                    aria-hidden
                    className={cn('mt-2 size-1.5 shrink-0 rounded-full bg-accent transition-transform duration-200', item.read && 'scale-0')}
                  />
                  <span className="min-w-0 flex-1">
                    <span className={cn('block leading-5', !item.read && 'font-medium')}>{item.title}</span>
                    <time dateTime={item.at} title={format.dateTime(item.at)} className="text-xs text-muted">
                      {format.ago(item.at)}
                    </time>
                    {!item.read && <span className="sr-only">, unread</span>}
                  </span>
                </Link>
              </li>
            ))}
            {shown.length === 0 && (
              <li className="px-4 py-14 text-center text-muted">{onlyUnread ? 'You have read everything' : 'No notifications yet'}</li>
            )}
          </ul>
          {settingsTo && (
            <footer className="shrink-0 border-t border-line p-2">
              <Button asChild size="sm" variant="ghost">
                <Link to={settingsTo} onClick={() => setOpen(false)}>
                  Choose notifications
                </Link>
              </Button>
            </footer>
          )}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
