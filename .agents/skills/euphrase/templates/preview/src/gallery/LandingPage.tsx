import { ArrowRight, RotateCcw } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BrandScene } from '@/components/motion/BrandScene';
import { Reveal } from '@/components/motion/Reveal';
import { ScrollImage } from '@/components/motion/ScrollImage';
import { ScrollSteps } from '@/components/motion/ScrollSteps';
import { SuccessCheck } from '@/components/motion/SuccessCheck';
import { Button } from '@/components/ui/Button';
import { toast } from '@/components/ui/toast';
import { layouts } from './designs';
import { sidebars } from './WorkspaceDemo';

const work = [
  ...sidebars.map(({ id, name, fits }) => ({ to: `/app/${id}`, name: `${name} sidebar`, line: fits })),
  { to: '/app/classic', name: 'Analytics home', line: 'Trends, comparisons and what to do next' },
  { to: '/table', name: 'Table', line: 'Filters, columns, saved views, import, export' },
  { to: '/buttons', name: 'Buttons', line: 'Press, wait, done or try again' },
  { to: '/inputs', name: 'Inputs', line: 'Text, money, phones, files, dates and search' },
  { to: '/inputs', name: 'Button colors', line: 'Seven colors, three styles, three corners' },
  { to: '/states', name: 'States', line: 'Loading, empty, failed and working' },
  { to: '/app/classic/finance/invoices/1042', name: 'Record page', line: 'Details, activity, comments and files' },
  { to: '/app/classic/finance/invoices/new', name: 'Line items', line: 'Invoices with exact totals' },
  { to: '/app/classic/people/new-employee', name: 'Step by step', line: 'Long forms that lose nothing' },
  { to: '/app/classic/settings/roles', name: 'Administration', line: 'Roles, users, organization and audit log' },
  { to: '/app/classic/work/approvals', name: 'Approvals', line: 'Decide one after another' },
  { to: '/app/classic/work/tasks', name: 'Board', line: 'Stages you drag work through' },
  { to: '/app/classic/work/calendar', name: 'Calendar', line: 'Month, week and list' },
  { to: '/app/classic/finance/invoices/1042/print', name: 'Print and PDF', line: 'A clean A4 page from any theme' },
  { to: '/system/not-found', name: 'System pages', line: 'Not found, no access, offline and more' },
];

const wrap = 'mx-auto w-full max-w-6xl px-5 sm:px-8';

function Stage({ children }: { children: ReactNode }) {
  return (
    <div className="grid size-full place-items-center rounded-2xl border border-line bg-sunken p-6">{children}</div>
  );
}

function SuccessDemo() {
  const [run, setRun] = useState(0);
  return (
    <Stage>
      <div className="grid justify-items-center gap-8">
        <SuccessCheck key={run} size={112} />
        <Button onClick={() => setRun(run + 1)}>
          <RotateCcw aria-hidden size={16} strokeWidth={1.75} />
          Play again
        </Button>
      </div>
    </Stage>
  );
}

function ToastDemo() {
  return (
    <Stage>
      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={() => toast.success('Changes saved')}>Success</Button>
        <Button onClick={() => toast.error('Upload failed', { description: 'The file is larger than 10 MB.' })}>
          Error
        </Button>
        <Button
          onClick={() =>
            toast('Record archived', { action: { label: 'Undo', onClick: () => toast.success('Record restored') } })
          }
        >
          With undo
        </Button>
      </div>
    </Stage>
  );
}

const steps = [
  {
    title: 'A result you can feel',
    body: 'The ring closes, the tick lands, and the next screen is already on its way. Under a second in total.',
    visual: <SuccessDemo />,
  },
  {
    title: 'Toasts that know their place',
    body: 'Short, stacked and swipeable. They confirm what happened somewhere else, then leave.',
    visual: <ToastDemo />,
  },
  {
    title: 'A scene, not a stock photo',
    body: 'Drawn in code from the brand color, so it is sharp on every screen and never belongs to anyone else.',
    visual: (
      <div className="relative size-full overflow-hidden rounded-2xl">
        <BrandScene />
      </div>
    ),
  },
];

/** A marketing page: one idea per screen, motion that explains, then the product. */
export function LandingPage() {
  return (
    <main>
      <section className="relative isolate flex min-h-dvh flex-col bg-brand text-brand-ink">
        <BrandScene className="-z-10" />
        <div className={`${wrap} flex items-center justify-between py-6`}>
          <span className="text-lg font-semibold tracking-tight">Euphrase</span>
          <Link to="/" className="text-sm text-brand-muted transition-colors hover:text-brand-ink">
            All designs
          </Link>
        </div>
        <div className={`${wrap} flex flex-1 flex-col justify-end pb-16 sm:pb-24`}>
          <h1 className="max-w-4xl animate-enter text-5xl leading-[1.02] font-semibold tracking-tighter text-balance sm:text-7xl lg:text-8xl">
            The first screen sets the price.
          </h1>
          <p className="mt-6 max-w-lg animate-enter text-lg leading-8 text-brand-muted [animation-delay:100ms]">
            Sign-in designs, motion and feedback, ready to carry any brand.
          </p>
          <div className="mt-10 animate-enter [animation-delay:180ms]">
            <a
              href="#designs"
              className="inline-flex h-12 items-center gap-2 rounded-lg bg-brand-ink px-5 text-[15px] font-medium text-brand transition-opacity hover:opacity-90 focus-visible:outline-brand-ink"
            >
              See the designs
              <ArrowRight aria-hidden size={18} strokeWidth={1.75} />
            </a>
          </div>
        </div>
      </section>

      <section id="designs" className={`${wrap} py-24 sm:py-36`}>
        <Reveal>
          <h2 className="max-w-2xl text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
            Four ways in. One set of forms.
          </h2>
        </Reveal>
        <ul className="mt-14 border-t border-line">
          {layouts.map(({ id, name, fits }, index) => (
            <li key={id}>
              <Reveal index={index}>
                <Link
                  to={`/auth/${id}/sign-in`}
                  className="group grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 border-b border-line py-7 sm:grid-cols-[1fr_1fr_auto]"
                >
                  <span className="text-2xl font-semibold tracking-tight transition-colors group-hover:text-accent sm:text-3xl">
                    {name}
                  </span>
                  <span className="row-start-2 text-base text-muted sm:row-start-auto">{fits}</span>
                  <ArrowRight
                    aria-hidden
                    size={24}
                    strokeWidth={1.5}
                    className="text-muted transition-[translate,color] duration-200 group-hover:translate-x-1 group-hover:text-accent"
                  />
                </Link>
              </Reveal>
            </li>
          ))}
        </ul>
      </section>

      <div className="px-3 sm:px-6">
        <ScrollImage className="relative isolate grid h-[70vh] place-items-center bg-brand p-8 text-brand-ink">
          <BrandScene className="-z-10" />
          <p className="max-w-4xl text-center text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-6xl">
            Motion should explain, confirm or guide.
          </p>
        </ScrollImage>
      </div>

      <section className={`${wrap} py-24 sm:py-36`}>
        <ScrollSteps steps={steps} />
      </section>

      <section className={`${wrap} pb-24 sm:pb-36`}>
        <Reveal>
          <h2 className="max-w-2xl text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
            Then the work begins.
          </h2>
        </Reveal>
        <ul className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-6">
          {work.map(({ to, name, line }, index) => (
            <li key={name} className={index < work.length - (work.length % 3) ? 'bg-canvas sm:col-span-2' : 'bg-canvas sm:col-span-3'}>
              <Reveal index={index}>
                <Link to={to} className="group flex min-h-56 flex-col justify-between p-7 transition-colors hover:bg-sunken">
                  <ArrowRight
                    aria-hidden
                    size={24}
                    strokeWidth={1.5}
                    className="self-end text-muted transition-[translate,color] duration-200 group-hover:translate-x-1 group-hover:text-accent"
                  />
                  <span>
                    <span className="block text-2xl font-semibold tracking-tight">{name}</span>
                    <span className="mt-2 block text-base text-muted">{line}</span>
                  </span>
                </Link>
              </Reveal>
            </li>
          ))}
        </ul>
      </section>

      <footer className={`${wrap} border-t border-line py-10 text-sm text-muted`}>Design preview. No data is sent or stored.</footer>
    </main>
  );
}
