import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BrandMark } from '@/components/shared/BrandMark';
import { ActionButton } from '@/components/ui/ActionButton';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { SystemScene, type SystemKind } from './SystemScene';

const text: Record<SystemKind, { title: string; body: string }> = {
  'not-found': { title: 'This page does not exist', body: 'The link may be old, or the record was deleted.' },
  'no-access': { title: 'You cannot open this page', body: 'Your role does not include it. Ask for access, or go back to your work.' },
  offline: { title: 'You are offline', body: 'The page opens by itself when the connection returns.' },
  error: { title: 'Something broke on our side', body: 'Your saved work is safe. Try again in a moment.' },
  maintenance: { title: 'Back shortly', body: 'The system is being updated. Your saved work is safe.' },
};

interface SystemPageProps {
  kind: SystemKind;
  /** Fills the space inside the application frame, or the whole window without one. */
  inside?: boolean;
  title?: string;
  body?: ReactNode;
  homeTo?: string;
  /** Offline, this also runs by itself when the connection returns. Without it the page reloads. */
  onRetry?: () => void;
  /** Maintenance: asked every 30 seconds. The page opens by itself on a yes. */
  isReady?: () => Promise<boolean>;
  /** Sends the request to whoever manages access. */
  onAskAccess?: () => Promise<unknown>;
  /** Give this to support. It finds the exact failure in the logs. */
  reference?: string;
}

/** One drawing, one sentence, one way forward. */
export function SystemPage({ kind, inside = false, title, body, homeTo = '/', onRetry, isReady, onAskAccess, reference }: SystemPageProps) {
  const open = useEffectEvent(() => (onRetry ? onRetry() : window.location.reload()));
  const check = useEffectEvent(async () => {
    // A failed check means not ready yet.
    if (await isReady?.().catch(() => false)) open();
  });
  useEffect(() => {
    if (kind === 'offline') {
      const back = () => open();
      window.addEventListener('online', back);
      return () => window.removeEventListener('online', back);
    }
    if (kind === 'maintenance') {
      const timer = setInterval(() => void check(), 30_000);
      return () => clearInterval(timer);
    }
  }, [kind]);

  const Container = inside ? 'section' : 'main';
  return (
    <Container
      className={cn(
        'mx-auto grid max-w-5xl content-center items-center gap-x-16 gap-y-8 px-6 py-12 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]',
        inside ? 'min-h-[70dvh]' : 'min-h-dvh',
      )}
    >
      <SystemScene kind={kind} className="mx-auto w-full max-w-72 md:order-last md:max-w-md" />
      <div className="max-md:text-center">
        {!inside && <BrandMark className="mb-6 size-10" />}
        <h1 className="animate-enter text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
          {title ?? text[kind].title}
        </h1>
        <p className="mt-4 animate-enter text-base leading-7 text-muted [animation-delay:80ms] md:max-w-sm">
          {body ?? text[kind].body}
        </p>
        <div className="mt-8 flex animate-enter flex-wrap gap-2 [animation-delay:160ms] max-md:justify-center">
          {kind === 'no-access' && onAskAccess && (
            <ActionButton variant="primary" action={onAskAccess} holdMs={60_000} loadingText="Asking" successText="Request sent">
              Ask for access
            </ActionButton>
          )}
          {onRetry && (
            <Button variant="primary" onClick={onRetry}>
              Try again
            </Button>
          )}
          {(kind === 'not-found' || kind === 'no-access' || kind === 'error') && (
            <Button asChild variant={kind === 'not-found' ? 'primary' : 'secondary'}>
              <Link to={homeTo}>Go to the home page</Link>
            </Button>
          )}
        </div>
        {reference && (
          <p className="mt-6 text-[13px] text-muted">
            Reference <span className="font-mono text-ink select-all">{reference}</span>
          </p>
        )}
      </div>
    </Container>
  );
}

export function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}

/** A line at the top while the connection is lost. The open page stays readable. Render once, above the frame. */
export function ConnectionBar() {
  const online = useOnline();
  const [returned, setReturned] = useState(false);
  const [wasOffline, setWasOffline] = useState(false);
  if (!online && !wasOffline) setWasOffline(true);
  if (online && wasOffline) {
    setWasOffline(false);
    setReturned(true);
  }
  useEffect(() => {
    if (!returned) return;
    const timer = setTimeout(() => setReturned(false), 2500);
    return () => clearTimeout(timer);
  }, [returned]);

  const shown = !online || returned;
  return (
    <div
      role="status"
      className={cn(
        'grid transition-[grid-template-rows] duration-300 ease-out-expo print:hidden',
        shown ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
      )}
    >
      <div className="overflow-hidden">
        {shown && (
          <p className={cn('px-4 py-2 text-center text-[13px] font-medium text-status-ink', online ? 'bg-success' : 'bg-neutral')}>
            {online ? 'Connected again' : 'No connection'}
          </p>
        )}
      </div>
    </div>
  );
}
