import { Fingerprint, LoaderCircle, ScanFace } from 'lucide-react';
import { useState } from 'react';
import { PinScreen } from '@/components/shared/PinScreen';
import { useAction } from '@/components/ui/use-action';
import type { Known } from '@/lib/quick';

interface WelcomeBackProps {
  person: Pick<Known, 'pin' | 'face'> & { name?: string };
  /** "Face ID or Touch ID", "fingerprint or face". */
  faceName: string;
  openWithPin: (pin: string) => Promise<void>;
  openWithFace: () => Promise<void>;
  onOpened: () => void;
  onForgotPin: () => Promise<void>;
  onNotMe: () => Promise<void>;
  onPassword: () => void;
}

const link = 'min-h-11 text-sm text-muted transition-colors hover:text-ink disabled:opacity-50';
const text = (cause: unknown) => (cause instanceof Error ? cause.message : 'It did not work. Try again.');

/** Greets the person of this device. The PIN, fingerprint or face opens the app. */
export function WelcomeBack({ person, faceName, openWithPin, openWithFace, onOpened, onForgotPin, onNotMe, onPassword }: WelcomeBackProps) {
  const [message, setMessage] = useState<string>();
  const [leaving, setLeaving] = useState(false);
  const face = useAction(
    () => {
      setMessage(undefined);
      return openWithFace();
    },
    { holdMs: 0, onDone: onOpened, onError: (cause) => setMessage(text(cause)) },
  );
  const leave = (work: () => Promise<void>) => {
    setLeaving(true);
    setMessage(undefined);
    void work()
      .catch((cause: unknown) => setMessage(text(cause)))
      .finally(() => setLeaving(false));
  };
  const busy = face.state === 'loading';
  const Glyph = busy ? LoaderCircle : faceName.startsWith('Face') ? ScanFace : Fingerprint;

  return (
    <PinScreen
      title={person.pin ? 'Enter your PIN' : 'Welcome back'}
      message={message}
      onPin={
        person.pin
          ? async (pin) => {
              setMessage(undefined);
              await openWithPin(pin);
              onOpened();
            }
          : undefined
      }
      extra={
        <>
          {person.face && (
            <div className="order-last mt-2 grid justify-items-center gap-2 [@media(max-height:720px)]:mt-0">
              <button
                type="button"
                aria-label={`Use ${faceName}`}
                aria-busy={busy || undefined}
                onClick={() => void face.run()}
                className="grid h-22 w-26 place-items-center rounded-2xl bg-sunken text-ink transition-[background-color,scale] duration-150 hover:bg-field active:scale-95 motion-reduce:active:scale-100 [@media(max-height:720px)]:h-14"
              >
                <Glyph aria-hidden size={44} strokeWidth={1.5} className={busy ? 'animate-spin' : undefined} />
              </button>
              <p aria-hidden className="text-sm text-muted">
                Tap to use {faceName}
              </p>
            </div>
          )}
          <div className="flex w-full max-w-xs items-center justify-between gap-4">
            {person.pin ? (
              <button type="button" className={link} disabled={leaving} onClick={() => leave(onForgotPin)}>
                Forgot PIN?
              </button>
            ) : (
              <button type="button" className={link} onClick={onPassword}>
                Use password
              </button>
            )}
            <button type="button" className={link} disabled={leaving} onClick={() => leave(onNotMe)}>
              Not {person.name ?? 'you'}?
            </button>
          </div>
        </>
      }
    >
      {person.pin ? (
        <p>
          Welcome back{person.name && <>, <strong className="font-semibold">{person.name}</strong></>}
        </p>
      ) : (
        person.name && <p className="text-lg font-semibold">{person.name}</p>
      )}
    </PinScreen>
  );
}
