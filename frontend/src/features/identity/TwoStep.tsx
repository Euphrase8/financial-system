import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { encode } from 'uqr';
import { StatusText } from '@/components/shared/StatusText';
import { ActionButton } from '@/components/ui/ActionButton';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { toast } from '@/components/ui/toast';
import { CODE_LENGTH, CodeInput } from '@/features/auth/CodeInput';
import { messageFor } from '@/features/auth/api';
import { ApiError } from '@/lib/api';
import { identityApi, type TwoStepStart } from './api';
import { PasswordDialog, PasswordStep } from './PasswordDialog';
import { meQuery, useMe } from './queries';

/** Black on white in both themes, because cameras expect it. */
function QrCode({ text }: { text: string }) {
  const { size, data } = encode(text, { border: 3 });
  const path = data.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ''))).join('');
  return (
    <svg role="img" aria-label="Code to scan with the authenticator app" viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" className="mx-auto size-48 rounded-lg">
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}

export function TwoStep() {
  const me = useMe();
  const client = useQueryClient();
  const [open, setOpen] = useState<'on' | 'off'>();
  const close = () => {
    setOpen(undefined);
    void client.invalidateQueries({ queryKey: meQuery.queryKey });
    void client.invalidateQueries({ queryKey: ['devices'] });
  };
  return (
    <>
      <p className="mb-4 leading-6 text-muted">
        <StatusText status={me.two_step ? 'on' : 'off'} tone={me.two_step ? 'success' : 'neutral'} />. After the password, sign-in asks for a code from an authenticator app on your phone.
      </p>
      <Button onClick={() => setOpen(me.two_step ? 'off' : 'on')}>{me.two_step ? 'Turn off' : 'Turn on'}</Button>
      <Dialog open={open === 'on'} onOpenChange={(next) => !next && close()} title="Two-step sign-in">
        <TurnOn onDone={close} />
      </Dialog>
      <PasswordDialog
        open={open === 'off'}
        onOpenChange={(next) => !next && setOpen(undefined)}
        title="Turn off two-step sign-in?"
        confirmText="Turn off"
        onConfirm={async (password) => {
          await identityApi.stopTwoStep(password);
          close();
          toast.success('Two-step sign-in is off');
        }}
      >
        Your password alone will open the account. The recovery codes stop working.
      </PasswordDialog>
    </>
  );
}

function TurnOn({ onDone }: { onDone: () => void }) {
  const [start, setStart] = useState<TwoStepStart>();
  const [codes, setCodes] = useState<string[]>();
  if (codes) return <RecoveryCodes codes={codes} onDone={onDone} />;
  if (start) return <Scan start={start} onCodes={setCodes} />;
  return (
    <PasswordStep confirmText="Continue" onConfirm={async (password) => setStart(await identityApi.startTwoStep(password))}>
      You need an authenticator app, such as Google Authenticator, Microsoft Authenticator or Aegis. Your other devices are signed out.
    </PasswordStep>
  );
}

function Scan({ start, onCodes }: { start: TwoStepStart; onCodes: (codes: string[]) => void }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [checking, setChecking] = useState(false);
  const change = async (value: string) => {
    setError(undefined);
    setCode(value);
    if (value.length < CODE_LENGTH) return;
    setChecking(true);
    try {
      onCodes(await identityApi.confirmTwoStep(value));
    } catch (cause) {
      setError((cause instanceof ApiError && cause.fields.code) || messageFor(cause));
      setCode('');
      setChecking(false);
    }
  };
  return (
    <div className="grid gap-4">
      <p className="leading-6 text-muted">Scan this with the app, then enter the code it shows.</p>
      <QrCode text={start.link} />
      <p className="text-center">
        <a href={start.link} className="font-medium text-accent hover:text-accent-hover">
          The app is on this phone
        </a>
      </p>
      <details className="text-[13px] text-muted">
        <summary className="cursor-pointer">Type the key by hand</summary>
        <p className="mt-2 font-mono break-all text-ink select-all">{start.secret.replace(/(.{4})/g, '$1 ').trim()}</p>
      </details>
      <CodeInput value={code} onChange={(value) => void change(value)} error={error} disabled={checking} />
    </div>
  );
}

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  return (
    <div className="grid gap-4">
      <p role="status" className="leading-6 text-muted">
        Two-step sign-in is on. Without your phone, one of these codes lets you in. Each works once. Keep them somewhere safe, because they are shown only now.
      </p>
      <ul className="grid grid-cols-1 gap-x-6 gap-y-2 rounded-lg bg-sunken p-4 font-mono select-all min-[360px]:grid-cols-2">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="flex justify-end gap-2">
        <ActionButton action={() => navigator.clipboard.writeText(codes.join('\n'))} successText="Copied" loadingText="Copying">
          Copy
        </ActionButton>
        <Button variant="primary" onClick={onDone}>
          I have kept them
        </Button>
      </div>
    </div>
  );
}
