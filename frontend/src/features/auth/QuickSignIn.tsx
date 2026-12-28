import { Fingerprint } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { SuccessCheck } from '@/components/motion/SuccessCheck';
import { ActionButton } from '@/components/ui/ActionButton';
import { Button } from '@/components/ui/Button';
import { ApiError } from '@/lib/api';
import { messageFor, type AuthApi } from './api';
import { FormError, Heading } from './fields';

const SUCCESS_MS = 900;

interface SignedInProps {
  title: string;
  /** Just typed, so nobody has to type it again. Empty after a sign-in without one. */
  password: string;
  quick?: AuthApi['quickSignIn'];
  onDone: () => void;
}

/** Announces the result. Where the device can, it then offers its fingerprint or face for the next time. */
export function SignedIn({ title, password, quick, onDone }: SignedInProps) {
  const [offering, setOffering] = useState(false);
  const [error, setError] = useState<string>();
  const latest = useRef({ password, quick, onDone });
  useEffect(() => {
    latest.current = { password, quick, onDone };
  });
  useEffect(() => {
    let gone = false;
    const { password: typed, quick: offer } = latest.current;
    const ready = typed && offer ? offer.ready().catch(() => false) : false;
    const timer = setTimeout(() => {
      void Promise.resolve(ready).then((can) => {
        if (gone) return;
        if (can) setOffering(true);
        else latest.current.onDone();
      });
    }, SUCCESS_MS);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, []);

  if (!offering || !quick) {
    return (
      <div role="status" className="grid animate-step justify-items-center gap-6 text-center">
        <SuccessCheck />
        <p className="text-2xl font-semibold tracking-tight">{title}</p>
      </div>
    );
  }
  return (
    <div className="animate-step">
      <span className="mb-6 grid size-16 place-items-center rounded-2xl bg-accent/10 text-accent">
        <Fingerprint aria-hidden size={32} strokeWidth={1.5} />
      </span>
      <Heading title="Sign in faster next time">Use {quick.name} instead of your password. It never leaves your device.</Heading>
      <div className="grid gap-3">
        <ActionButton
          variant="primary"
          size="lg"
          className="w-full"
          action={() => {
            setError(undefined);
            return quick.turnOn(password);
          }}
          onDone={onDone}
          onError={(cause) => setError(cause instanceof ApiError || !(cause instanceof Error) ? messageFor(cause) : cause.message)}
          loadingText="Waiting for your device"
          successText="Turned on"
        >
          Turn on {quick.name}
        </ActionButton>
        <Button
          variant="ghost"
          size="lg"
          onClick={() => {
            quick.later();
            onDone();
          }}
        >
          Not now
        </Button>
        <FormError>{error}</FormError>
      </div>
    </div>
  );
}
