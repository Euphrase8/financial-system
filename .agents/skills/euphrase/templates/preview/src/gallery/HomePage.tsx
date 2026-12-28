import { ArrowRight } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { SuccessCheck } from '@/components/motion/SuccessCheck';
import { ActionButton } from '@/components/ui/ActionButton';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { toast } from '@/components/ui/toast';
import { designs } from './designs';

const wait = () => new Promise<void>((resolve) => setTimeout(resolve, 1200));
const fail = () => wait().then(() => Promise.reject(new Error('Preview')));

/** The real page at a quarter of its size. It loads when it comes near the screen. */
function LiveView({ to, name }: { to: string; name: string }) {
  return (
    <div className="relative aspect-[16/10] overflow-hidden rounded-lg border border-line bg-sunken transition-colors duration-200 group-hover:border-control">
      <iframe
        src={to}
        title={name}
        aria-hidden
        inert
        tabIndex={-1}
        loading="lazy"
        className="pointer-events-none absolute top-0 left-0 size-[400%] origin-top-left scale-25"
      />
    </div>
  );
}

function Feedback({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid content-between gap-6 border-b border-line py-6 sm:border-r sm:px-6 sm:first:pl-0 sm:last:border-r-0">
      <h3 className="text-[13px] font-medium text-muted">{title}</h3>
      <div className="flex min-h-11 flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

/** What every action answers with. These work here, because a small picture cannot show them. */
function FeedbackRow() {
  const [run, setRun] = useState(0);
  const [asking, setAsking] = useState(false);
  return (
    <section id="feedback" aria-label="Feedback" className="grid border-t border-line sm:grid-cols-2 lg:grid-cols-4">
      <Feedback title="Buttons">
        <ActionButton variant="primary" action={wait} loadingText="Saving" successText="Saved">
          Save
        </ActionButton>
        <ActionButton action={fail} loadingText="Sending" errorText="Try again">
          Fail
        </ActionButton>
      </Feedback>
      <Feedback title="Toasts">
        <Button onClick={() => toast.success('Changes saved')}>Success</Button>
        <Button onClick={() => toast.error('Upload failed', { description: 'The file is larger than 10 MB.' })}>Error</Button>
      </Feedback>
      <Feedback title="Success">
        <SuccessCheck key={run} size={44} />
        <Button variant="ghost" onClick={() => setRun(run + 1)}>
          Play again
        </Button>
      </Feedback>
      <Feedback title="Dialog">
        <Button variant="danger" onClick={() => setAsking(true)}>
          Delete
        </Button>
      </Feedback>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title="Delete order 1042?"
        confirmText="Delete"
        loadingText="Deleting"
        successText="Deleted"
        onConfirm={wait}
      >
        The customer keeps the invoice. This is a preview, so nothing is removed.
      </ConfirmDialog>
    </section>
  );
}

/** Every design on one page, live. */
export function HomePage({ tools }: { tools?: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-24 sm:px-8">
      <header className="flex items-center justify-between gap-4 py-8">
        <h1 className="text-2xl font-semibold tracking-tight">Euphrase designs</h1>
        {tools}
      </header>
      <nav aria-label="Groups" className="sticky top-0 z-10 -mx-4 bg-canvas px-4 sm:-mx-8 sm:px-8">
        <ul className="scroll-x flex gap-6 text-sm">
          {designs.map(({ id, name }) => (
            <li key={id} className="shrink-0">
              <a href={`#${id}`} className="inline-flex h-11 items-center text-muted transition-colors hover:text-ink">
                {name}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <FeedbackRow />
      {designs.map(({ id, name, items }) => (
        <section key={id} id={id} aria-labelledby={`${id}-title`} className="scroll-mt-11 pt-14">
          <h2 id={`${id}-title`} className="text-lg font-semibold">
            {name}
          </h2>
          <ul className="mt-5 grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((design) => (
              <li key={design.to}>
                <Link to={design.to} className="group block rounded-lg">
                  <LiveView to={design.to} name={design.name} />
                  <span className="mt-3 flex items-center justify-between gap-3 font-medium">
                    {design.name}
                    <ArrowRight
                      aria-hidden
                      size={16}
                      strokeWidth={1.75}
                      className="text-muted transition-[translate,color] duration-200 group-hover:translate-x-0.5 group-hover:text-accent"
                    />
                  </span>
                  <span className="mt-0.5 block text-[13px] text-muted">{design.fits}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <footer className="mt-20 border-t border-line pt-6 text-[13px] text-muted">Sample data only. Nothing is sent or stored.</footer>
    </main>
  );
}
