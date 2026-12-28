import { Check } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { BrandScene } from '@/components/motion/BrandScene';
import { CoinScene } from '@/components/motion/CoinScene';
import { Guilloche } from '@/components/motion/Guilloche';
import { cn } from '@/lib/cn';
import { AccessIllustration } from './AccessIllustration';

export type AuthLayout = 'split' | 'card' | 'spotlight' | 'month';

export interface AuthBrand {
  name: string;
  /** Address of the app icon, shown beside the name. */
  mark?: string;
  /** Logo for light backgrounds. The name is set in type when missing. */
  logo?: ReactNode;
  /** Logo for dark panels and photographs. */
  logoOnDark?: ReactNode;
  headline: string;
  line: string;
  /** Up to three true, specific points. */
  points?: string[];
  /** The brand's own photograph. The animated scene is used when missing. */
  image?: string;
  illustration?: ReactNode;
}

interface AuthShellProps {
  layout: AuthLayout;
  brand: AuthBrand;
  /** Changes with each page, which replays the step transition. */
  step: string;
  /** Moves the form to the other side in the card layout. */
  recovery?: boolean;
  /** Language, theme or help controls. */
  tools?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}

function Logo({ brand, onDark = false }: { brand: AuthBrand; onDark?: boolean }) {
  return (
    (onDark ? brand.logoOnDark : brand.logo) ?? (
      <span className="flex items-center gap-3 text-base font-semibold tracking-tight">
        {brand.mark && <img src={brand.mark} alt="" className="size-9 rounded-lg" />}
        {brand.name}
      </span>
    )
  );
}

function Backdrop({ brand }: { brand: AuthBrand }) {
  if (!brand.image) return <BrandScene />;
  return (
    <div aria-hidden className="absolute inset-0 bg-brand">
      <img src={brand.image} alt="" className="size-full object-cover" />
      <div className="absolute inset-0 bg-linear-to-t from-brand via-brand/50 to-brand/40" />
    </div>
  );
}

function Message({ brand }: { brand: AuthBrand }) {
  return (
    <div className="max-w-xl">
      <p className="animate-enter text-4xl leading-[1.1] font-semibold tracking-tight text-balance [animation-delay:80ms] xl:text-5xl">
        {brand.headline}
      </p>
      <p className="mt-5 max-w-md animate-enter text-base leading-7 text-brand-muted [animation-delay:160ms]">
        {brand.line}
      </p>
      {brand.points && (
        <ul className="mt-8 flex animate-enter flex-wrap gap-x-6 gap-y-3 [animation-delay:240ms]">
          {brand.points.map((point) => (
            <li key={point} className="flex items-center gap-2 text-sm font-medium">
              <Check aria-hidden size={16} strokeWidth={2} />
              {point}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** One shell for every auth page. Choose a layout per product and keep it. */
export function AuthShell({ layout, brand, step, recovery = false, tools, footer, children }: AuthShellProps) {
  const content = useRef<HTMLDivElement>(null);
  const previous = useRef(step);

  // Move keyboard and screen reader users to the new page, but not on first load.
  useEffect(() => {
    if (previous.current === step) return;
    previous.current = step;
    if (!content.current?.contains(document.activeElement)) content.current?.querySelector('h1')?.focus();
  }, [step]);

  const form = (
    <div ref={content} className="w-full max-w-[400px]">
      <div key={step} className="animate-step">
        {children}
      </div>
    </div>
  );
  const foot = footer && <footer className="text-xs text-muted">{footer}</footer>;

  if (layout === 'card') {
    return (
      <div className="relative isolate flex min-h-dvh flex-col items-center justify-center gap-5 bg-sunken px-4 pt-16 pb-5 sm:px-6">
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(var(--control)_1px,transparent_1px)] bg-size-[24px_24px] opacity-30"
        />
        {tools && <div className="absolute top-4 right-4">{tools}</div>}
        <div className="grid w-full max-w-[1080px] animate-enter overflow-hidden rounded-3xl border border-line bg-surface shadow-hero md:min-h-[640px] md:grid-cols-2">
          <main
            className={cn(
              'flex flex-col items-center justify-center gap-9 border-line px-6 py-10 sm:px-12',
              recovery ? 'md:border-r' : 'md:order-2 md:border-l',
            )}
          >
            <div className="w-full max-w-[400px]">
              <Logo brand={brand} />
            </div>
            {form}
          </main>
          <aside className="hidden flex-col justify-center gap-10 p-12 md:flex">
            {brand.illustration ?? <AccessIllustration />}
            <div>
              <p className="text-3xl leading-tight font-semibold tracking-tight text-balance">{brand.headline}</p>
              <p className="mt-3 max-w-sm text-[15px] leading-7 text-muted">{brand.line}</p>
            </div>
          </aside>
        </div>
        {foot}
      </div>
    );
  }

  if (layout === 'spotlight') {
    return (
      <div className="relative isolate flex min-h-dvh flex-col items-center bg-canvas px-4 py-8">
        <BrandScene
          tone="quiet"
          className="-z-10 mask-[radial-gradient(60%_55%_at_50%_50%,transparent_35%,black)]"
        />
        <header className="flex w-full max-w-6xl items-center justify-between gap-3">
          <Logo brand={brand} />
          {tools}
        </header>
        <main className="flex w-full flex-1 items-center justify-center py-12">{form}</main>
        {foot}
      </div>
    );
  }

  if (layout === 'month') {
    // The dark panel is flat and fills what the form leaves. Only the form is a rounded sheet lying on it.
    return (
      <div className="relative flex min-h-dvh flex-col bg-brand text-brand-ink lg:flex-row">
        {tools && <div className="absolute top-[max(1.25rem,env(safe-area-inset-top))] right-4 z-20 lg:top-8 lg:right-8">{tools}</div>}
        <aside className="relative isolate flex flex-1 flex-col overflow-hidden px-6 pt-[max(1.5rem,env(safe-area-inset-top))] lg:sticky lg:top-0 lg:order-2 lg:h-dvh lg:px-12 lg:pt-12">
          <Guilloche className="absolute -right-32 -bottom-24 -z-10 size-[560px] lg:-right-1/4 lg:-bottom-1/4 lg:size-[125%]" />
          <div className="-ml-2 lg:hidden">
            <Logo brand={brand} onDark />
          </div>
          <p className="mt-6 max-w-sm animate-enter text-3xl leading-[1.1] font-semibold tracking-tight text-balance lg:hidden [@media(max-height:720px)]:hidden">
            {brand.headline}
          </p>
          <div className="hidden lg:block">
            <Message brand={brand} />
          </div>
          <div className="relative mt-4 min-h-24 flex-1 lg:mt-12">
            {/* Above the sheet on phones, on an open floor on computers. */}
            <CoinScene className="absolute inset-x-0 top-0 bottom-6 lg:bottom-16" />
          </div>
        </aside>
        <main className="relative z-10 -mt-6 flex flex-col rounded-t-3xl bg-surface px-6 pt-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-ink shadow-hero sm:px-12 lg:mt-0 lg:w-[44%] lg:max-w-[640px] lg:rounded-none lg:rounded-r-3xl lg:py-12">
          <div className="mx-auto w-full max-w-[400px] max-lg:hidden">
            <Logo brand={brand} />
          </div>
          <div className="flex flex-1 justify-center lg:items-center lg:py-12">{form}</div>
          {foot}
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-canvas lg:grid lg:grid-cols-2">
      <aside className="relative isolate flex flex-col justify-between overflow-hidden bg-brand p-6 text-brand-ink lg:sticky lg:top-0 lg:h-dvh lg:p-12">
        <div className="absolute inset-0 -z-10">
          <Backdrop brand={brand} />
        </div>
        <Logo brand={brand} onDark />
        <div className="hidden lg:block">
          <Message brand={brand} />
        </div>
      </aside>
      <main className="flex flex-col items-center gap-8 px-5 py-8 sm:px-8 lg:min-h-dvh">
        {tools && <div className="self-end">{tools}</div>}
        <div className="flex w-full flex-1 justify-center pt-6 lg:items-center lg:pt-0">{form}</div>
        {foot}
      </main>
    </div>
  );
}
