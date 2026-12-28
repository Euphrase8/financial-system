import { FileText, LogOut, Moon, ScrollText, ShieldCheck, SlidersHorizontal, UserRound, Wallet } from 'lucide-react';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { initials } from '@/components/ui/Avatar';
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
          <Portrait name={me.name} large />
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

/** Initials in the color of the app. */
export function Portrait({ name, large = false }: { name: string; large?: boolean }) {
  return (
    <span aria-hidden className={cn('grid shrink-0 place-items-center bg-money font-semibold text-white', large ? 'size-14 rounded-xl text-xl' : 'size-10 rounded-lg text-sm')}>
      {initials(name)}
    </span>
  );
}
