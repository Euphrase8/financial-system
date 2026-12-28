import { Fingerprint, LoaderCircle, ScanFace } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { moment } from '@/components/motion/SuccessMoment';
import { PinScreen } from '@/components/shared/PinScreen';
import { useAction } from '@/components/ui/use-action';
import type { Known } from '@/lib/quick';

interface WelcomeBackProps {
  person: Pick<Known, 'pin' | 'face'> & { name?: string };
  /** "Face ID or Touch ID", "fingerprint or face". */
  faceName: string;
  openWithPin: (pin: string) => Promise<void>;
  openWithFace: () => Promise<void>;
  stopFace: () => void;
  /** The fingerprint or face is asked for without a tap. */
  askAtOnce: boolean;
  onOpened: () => void;
  onForgotPin: () => Promise<void>;
  onNotMe: () => Promise<void>;
  onPassword: () => void;
}

const link = 'min-h-11 text-sm text-muted transition-colors hover:text-ink disabled:opacity-50';
const text = (cause: unknown) => (cause instanceof Error ? cause.message : 'It did not work. Try again.');

/** Greets the person of this device. The PIN, fingerprint or face opens the app. */
export function WelcomeBack({ person, faceName, openWithPin, openWithFace, stopFace, askAtOnce, onOpened, onForgotPin, onNotMe, onPassword }: WelcomeBackProps) {
  const [message, setMessage] = useState<string>();
  const [leaving, setLeaving] = useState(false);
  const [opened, setOpened] = useState(false);
  const quiet = useRef(false);
  const open = async () => {
    setOpened(true);
    await moment();
    onOpened();
  };
  const face = useAction(
    () => {
      setMessage(undefined);
      return openWithFace();
    },
    {
      holdMs: 0,
      onDone: () => void open(),
      // Some browsers want a tap first. Then the question that nobody asked for fails in silence.
      onError: (cause) => !quiet.current && setMessage(text(cause)),
    },
  );
  const ask = (silent = false) => {
    quiet.current = silent;
    void face.run();
  };

  const latest = useRef({ ask, stopFace });
  useEffect(() => {
    latest.current = { ask, stopFace };
  });
  const first = askAtOnce && person.face;
  useEffect(() => {
    if (!first) return;
    let asked = false;
    const start = () => {
      if (asked || document.visibilityState !== 'visible') return;
      asked = true;
      latest.current.ask(true);
    };
    // The screen is seen before the question of the phone covers it.
    const timer = setTimeout(start, 350);
    document.addEventListener('visibilitychange', start);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', start);
      if (asked) latest.current.stopFace();
    };
  }, [first]);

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
      success={opened ? { title: person.name ? `Welcome back, ${person.name}` : 'Welcome back' } : undefined}
      onTap={person.face ? () => ask() : undefined}
      onPin={
        person.pin
          ? async (pin) => {
              setMessage(undefined);
              await openWithPin(pin);
              await open();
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
                onClick={() => ask()}
                className="grid h-22 w-26 place-items-center rounded-2xl bg-sunken text-ink transition-[background-color,scale] duration-150 hover:bg-field active:scale-95 motion-reduce:active:scale-100 [@media(max-height:720px)]:h-14"
              >
                <Glyph aria-hidden size={44} strokeWidth={1.5} className={busy ? 'animate-spin' : 'animate-ask'} />
              </button>
              <p aria-hidden className="text-sm text-muted">
                Tap anywhere to use {faceName}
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
