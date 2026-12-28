import { FileText, LogOut, Moon, ScrollText, ShieldCheck, SlidersHorizontal, UserRound, Wallet } from 'lucide-react';
import { useId } from 'react';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Row, RowList } from '@/components/ui/RowList';
import { Switch } from '@/components/ui/Switch';
import { toast } from '@/components/ui/toast';
import { messageFor } from '@/features/auth/api';
import { useMe } from '@/features/identity/queries';
import { useLeave } from '@/features/identity/useLeave';
import { cn } from '@/lib/cn';
import { setTheme, useTheme } from '@/lib/theme';

export function ProfileSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const me = useMe();
  const theme = useTheme();
  const { leave, question } = useLeave();
  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  return (
    <>
      <BottomSheet open={open} onOpenChange={onOpenChange} title="Profile" hideTitle>
        <div className="mb-3 flex items-center gap-3 px-1">
          <Portrait large />
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold tracking-tight">{me.name}</p>
            <p className="truncate text-[13px] text-muted">{me.email}</p>
          </div>
        </div>
        <div className="grid gap-2.5">
          <RowList>
            <Row icon={SlidersHorizontal} label="My money" detail="Name, daily limit, emergency money" to="/settings?view=money" />
            <Row icon={ShieldCheck} label="Security" detail="PIN, fingerprint or face, password" to="/settings?view=security" />
            <Row icon={UserRound} label="Account" detail="Theme, export, delete" to="/settings?view=account" />
          </RowList>
          <RowList>
            <Row icon={Wallet} label="Accounts" to="/accounts" />
            <Row icon={FileText} label="Statements" to="/statements" />
            <Row icon={Moon} label="Dark mode" end={<Switch aria-label="Dark mode" checked={dark} onChange={(on) => setTheme(on ? 'dark' : 'light')} />} />
          </RowList>
          <RowList>
            <Row icon={ScrollText} label="Privacy notice" to="/privacy" />
            <Row icon={ScrollText} label="Terms of use" to="/terms" />
            <Row
              icon={LogOut}
              tone="text-danger"
              label="Sign out"
              onClick={() => {
                onOpenChange(false);
                void leave().catch((error: unknown) => toast.error(messageFor(error)));
              }}
            />
          </RowList>
        </div>
      </BottomSheet>
      {question}
    </>
  );
}

/** A drawn person in a round frame. The name always stands beside it or on its button. */
export function Portrait({ large = false }: { large?: boolean }) {
  const clip = useId();
  return (
    <svg aria-hidden viewBox="0 0 40 40" className={cn('shrink-0 rounded-full', large ? 'size-16' : 'size-10')}>
      <clipPath id={clip}>
        <circle cx="20" cy="20" r="20" />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect width="40" height="40" fill="var(--money)" />
        <circle cx="31" cy="8" r="15" fill="#fff" opacity="0.1" />
        <path d="M5.5 42c0-9.2 6.2-14.6 14.5-14.6S34.5 32.8 34.5 42z" fill="#a9e8c1" />
        <circle cx="20" cy="16.2" r="7.4" fill="#fff" />
      </g>
    </svg>
  );
}
