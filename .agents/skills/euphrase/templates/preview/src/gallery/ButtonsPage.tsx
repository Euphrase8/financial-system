import { ArrowLeft, ArrowRight, Check, Copy, Download, Pencil, Plus, RefreshCw, Send, Settings, Trash2, Upload } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/shared/PageHeader';
import { ActionButton } from '@/components/ui/ActionButton';
import { Button } from '@/components/ui/Button';
import { FormField, Input } from '@/components/ui/FormField';
import { IconButton } from '@/components/ui/IconButton';
import { useAction } from '@/components/ui/use-action';

const wait = () => new Promise<void>((resolve) => setTimeout(resolve, 1400));
const fail = () => wait().then(() => Promise.reject(new Error('Preview')));

function Row({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 border-b border-line px-4 py-8 sm:grid-cols-[180px_1fr] sm:px-6">
      <h2 className="text-[13px] font-medium text-muted">{title}</h2>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </section>
  );
}

function FormDemo() {
  const { state, run } = useAction(wait);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run();
  };
  return (
    <form onSubmit={submit} className="flex w-full max-w-md items-end gap-3">
      <div className="flex-1">
        <FormField label="Company name">{(control) => <Input {...control} defaultValue="Example Ltd" />}</FormField>
      </div>
      <Button type="submit" variant="primary" state={state} loadingText="Saving" successText="Saved">
        Save
      </Button>
    </form>
  );
}

function CopyDemo() {
  const [copied, setCopied] = useState(false);
  return (
    <IconButton
      icon={copied ? Check : Copy}
      label={copied ? 'Copied' : 'Copy address'}
      motion="grow"
      onClick={() => {
        void navigator.clipboard.writeText(window.location.href).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1400);
        });
      }}
    />
  );
}

export function ButtonsPage() {
  const [refreshing, setRefreshing] = useState(false);
  return (
    <main className="mx-auto min-h-dvh max-w-screen-lg">
      <PageHeader
        title="Buttons"
        actions={
          <Button asChild variant="ghost">
            <Link to="/">All designs</Link>
          </Button>
        }
      />
      <Row title="Submit a form">
        <FormDemo />
      </Row>
      <Row title="Result on the button">
        <ActionButton variant="primary" icon={Send} iconMotion="forward" action={wait} loadingText="Sending" successText="Sent">
          Send invoice
        </ActionButton>
        <ActionButton icon={Download} iconMotion="down" action={wait} loadingText="Exporting" successText="Exported">
          Export
        </ActionButton>
        <ActionButton variant="destructive" icon={Trash2} iconMotion="tilt" action={wait} loadingText="Deleting" successText="Deleted">
          Delete
        </ActionButton>
      </Row>
      <Row title="When it fails">
        <ActionButton variant="primary" icon={Upload} iconMotion="up" action={fail} loadingText="Uploading" errorText="Not uploaded">
          Upload
        </ActionButton>
      </Row>
      <Row title="Sizes">
        <ActionButton size="sm" action={wait} loadingText="Saving" successText="Saved">
          Small
        </ActionButton>
        <ActionButton action={wait} loadingText="Saving" successText="Saved">
          Default
        </ActionButton>
        <ActionButton size="lg" variant="primary" iconEnd={ArrowRight} iconMotion="forward" action={wait} loadingText="One moment" successText="Ready">
          Continue
        </ActionButton>
      </Row>
      <Row title="Icons">
        <IconButton
          icon={RefreshCw}
          label="Refresh"
          motion="turn"
          loading={refreshing}
          onClick={() => {
            setRefreshing(true);
            void wait().then(() => setRefreshing(false));
          }}
        />
        <CopyDemo />
      </Row>
      <Row title="Hover movement">
        <Button icon={Plus} iconMotion="turn">Add</Button>
        <Button icon={Pencil} iconMotion="tilt">Edit</Button>
        <Button icon={Settings} iconMotion="turn">Settings</Button>
        <Button icon={ArrowLeft} iconMotion="back">Back</Button>
        <Button icon={Check} iconMotion="grow">Approve</Button>
        <Button disabled>Disabled</Button>
      </Row>
    </main>
  );
}
