import { Download, EllipsisVertical, Share, SquarePlus, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { CoinScene } from '@/components/motion/CoinScene';
import { Guilloche } from '@/components/motion/Guilloche';
import { BrandMark } from '@/components/shared/BrandMark';
import { ThemeMenu } from '@/components/shared/ThemeMenu';
import { SuccessCheck } from '@/components/motion/SuccessCheck';
import { Button } from '@/components/ui/Button';
import { toast } from '@/components/ui/toast';
import { brand, productName } from '@/app/product';
import { deviceFor, isInAppBrowser, isStandalone, useInstall, type Device } from './install';

const SKIPPED = 'install:skipped';

function readSkipped(): boolean {
  try {
    return sessionStorage.getItem(SKIPPED) === 'true';
  } catch {
    return false;
  }
}

interface Step {
  icon: LucideIcon;
  text: string;
}

const steps: Record<Exclude<Device, 'desktop'>, Step[]> = {
  ios: [
    { icon: Share, text: 'Tap Share. In some versions it is inside the menu with three dots.' },
    { icon: SquarePlus, text: 'Scroll down and tap Add to Home Screen.' },
    { icon: Download, text: 'Tap Add, then open the app from your home screen.' },
  ],
  android: [
    { icon: EllipsisVertical, text: 'Open the browser menu.' },
    { icon: SquarePlus, text: 'Tap Install app or Add to Home screen.' },
    { icon: Download, text: 'Confirm, then open the app from your home screen.' },
  ],
};

function Steps({ items }: { items: Step[] }) {
  return (
    <ol className="grid gap-6">
      {items.map(({ icon: Icon, text }, index) => (
        <li
          key={text}
          className="flex animate-enter items-center gap-4 text-[15px] leading-6"
          style={{ animationDelay: `${160 + index * 70}ms` }}
        >
          <Icon aria-hidden size={24} strokeWidth={1.75} className="shrink-0 text-accent" />
          {text}
        </li>
      ))}
    </ol>
  );
}

/**
 * Phones see this before anything else until the app is on the home screen. No browser lets a
 * website install itself without a tap, so this asks for the fewest taps each phone allows.
 */
export function InstallGate({ children }: { children: ReactNode }) {
  const { canPrompt, isInstalled, install } = useInstall();
  const [skipped, setSkipped] = useState(readSkipped);
  const [busy, setBusy] = useState(false);
  const device = deviceFor(navigator.userAgent, navigator.maxTouchPoints);

  if (device === 'desktop' || skipped || isStandalone()) return children;

  const skip = () => {
    setSkipped(true);
    try {
      sessionStorage.setItem(SKIPPED, 'true');
    } catch {
      // Storage can be blocked. The choice then lasts until the page reloads.
    }
  };
  const start = async () => {
    setBusy(true);
    try {
      if (!(await install())) toast.info('Not installed yet');
    } catch {
      toast.error('The phone did not open the install window. Use the steps instead.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative isolate flex min-h-dvh flex-col bg-brand text-brand-ink">
      <header className="relative isolate flex flex-1 flex-col overflow-hidden px-6 pt-[max(2rem,env(safe-area-inset-top))]">
        <Guilloche className="absolute -right-32 -bottom-24 -z-10 size-[560px]" />
        <div className="-mr-3 flex items-center justify-between">
          <BrandMark draw onDark className="size-14" />
          <ThemeMenu onDark />
        </div>
        <h1 className="mt-4 max-w-sm animate-enter text-4xl leading-[1.1] font-semibold tracking-tight text-balance [animation-delay:80ms]">
          {brand.headline}
        </h1>
        <div className="relative mt-8 min-h-24 flex-1">
          <CoinScene className="absolute inset-x-0 top-0 bottom-4" />
        </div>
      </header>
      <main className="relative -mt-4 animate-enter rounded-t-3xl bg-surface px-6 pt-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-ink shadow-hero">
        <div className="mx-auto grid max-w-md gap-8">
          {isInstalled ? (
            <div role="status" className="grid justify-items-center gap-4 py-4 text-center">
              <SuccessCheck />
              <p className="text-xl font-semibold">Installed</p>
              <p className="text-[15px] text-muted">Open {productName} from your home screen.</p>
            </div>
          ) : isInAppBrowser(navigator.userAgent) ? (
            <div className="grid gap-2">
              <h2 className="text-xl font-semibold">Open in your browser first</h2>
              <p className="text-[15px] leading-6 text-muted">
                This link opened inside another app. Use its menu to open the page in {device === 'ios' ? 'Safari' : 'Chrome'},
                then install.
              </p>
            </div>
          ) : canPrompt ? (
            <>
              <h2 className="text-xl font-semibold">Install the app</h2>
              <Button variant="primary" size="lg" icon={Download} loading={busy} loadingText="Installing" onClick={() => void start()} className="w-full">
                Install on this phone
              </Button>
            </>
          ) : (
            <>
              <h2 className="text-xl font-semibold">Add it to your home screen</h2>
              <Steps items={steps[device]} />
            </>
          )}
          {!isInstalled && (
            <Button size="lg" onClick={skip} className="w-full">
              Use the browser this time
            </Button>
          )}
        </div>
      </main>
    </div>
  );
}
