import { Fingerprint, ScanFace } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { moment, SuccessMoment } from '@/components/motion/SuccessMoment';
import { SuccessCheck } from '@/components/motion/SuccessCheck';
import { ActionButton } from '@/components/ui/ActionButton';
import { Button } from '@/components/ui/Button';
import { ApiError } from '@/lib/api';
import type { Offer } from '@/lib/quick';
import { messageFor, type AuthApi } from './api';
import { FormError, Heading } from './fields';
import { PinSetup } from './PinSetup';

const SUCCESS_MS = 900;
const text = (cause: unknown) => (cause instanceof ApiError || !(cause instanceof Error) ? messageFor(cause) : cause.message);

interface SignedInProps {
  title: string;
  /** Just typed, so nobody has to type it again. */
  password: string;
  quick?: AuthApi['quick'];
  onDone: () => void;
}

/** Announces the result. Then a phone gets a PIN, and a device with a fingerprint or face reader may use that. */
export function SignedIn({ title, password, quick, onDone }: SignedInProps) {
  const [offer, setOffer] = useState<Offer>();
  const [error, setError] = useState<string>();
  const [turnedOn, setTurnedOn] = useState(false);
  const latest = useRef({ quick, onDone });
  useEffect(() => {
    latest.current = { quick, onDone };
  });
  useEffect(() => {
    let gone = false;
    const asked = latest.current.quick?.offer().catch(() => undefined);
    const timer = setTimeout(() => {
      void Promise.resolve(asked).then((found) => {
        if (gone) return;
        if (found && (found.pin || found.face)) setOffer(found);
        else latest.current.onDone();
      });
    }, SUCCESS_MS);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, []);

  const success = (
    <div role="status" className="grid animate-step justify-items-center gap-6 text-center">
      <SuccessCheck />
      <p className="text-2xl font-semibold tracking-tight">{title}</p>
    </div>
  );
  if (!offer || !quick) return success;

  const afterPin = () => (offer.face ? setOffer({ ...offer, pin: false }) : onDone());
  if (offer.pin) {
    return (
      <>
        {success}
        <PinSetup
          onPin={async (pin) => {
            await quick.setPin(offer.person, password, pin).catch((cause: unknown) => {
              throw new Error((cause instanceof ApiError && cause.fields.pin) || text(cause));
            });
          }}
          onDone={afterPin}
          skipText="Not now"
          onSkip={() => {
            quick.later('pin');
            afterPin();
          }}
        />
      </>
    );
  }

  const Glyph = quick.faceName.startsWith('Face') ? ScanFace : Fingerprint;
  return (
    <div className="relative animate-step">
      {turnedOn && <SuccessMoment title="All set">{`Next time, open the app with ${quick.faceName}`}</SuccessMoment>}
      <span className="mb-6 grid size-16 place-items-center rounded-2xl bg-accent/10 text-accent">
        <Glyph aria-hidden size={32} strokeWidth={1.5} />
      </span>
      <Heading title="Open it even faster">Use {quick.faceName} the next time. It never leaves your device.</Heading>
      <div className="grid gap-3">
        <ActionButton
          variant="primary"
          size="lg"
          className="w-full"
          action={() => {
            setError(undefined);
            return quick.turnOnFace(offer.person, password);
          }}
          holdMs={0}
          onDone={() => {
            setTurnedOn(true);
            void moment().then(onDone);
          }}
          onError={(cause) => setError(text(cause))}
          loadingText="Waiting for your device"
          successText="Turned on"
        >
          Turn on {quick.faceName}
        </ActionButton>
        <Button
          variant="ghost"
          size="lg"
          onClick={() => {
            quick.later('face');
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
