import { ArrowLeft, KeyRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api';
import { messageFor, type AuthApi } from './api';
import { CODE_LENGTH, CodeInput } from './CodeInput';
import { Heading, SubmitButton, TextField } from './fields';

const RESEND_SECONDS = 30;

interface VerifyStepProps {
  api: AuthApi;
  challenge: string;
  /** Where the code was sent. Without it, the code comes from an authenticator app. */
  destination?: string;
  onVerified: () => void;
  onBack: () => void;
}

export function VerifyStep({ api, challenge, destination, onVerified, onBack }: VerifyStepProps) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [state, setState] = useState<'idle' | 'checking' | 'accepted'>('idle');
  const [wait, setWait] = useState(RESEND_SECONDS);
  const [recovery, setRecovery] = useState(false);
  const { resendCode } = api;

  useEffect(() => {
    if (wait === 0 || !resendCode) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait, resendCode]);

  useEffect(() => {
    if (state !== 'accepted') return;
    const timer = setTimeout(onVerified, 350);
    return () => clearTimeout(timer);
  }, [state, onVerified]);

  const check = async (value: string) => {
    setState('checking');
    try {
      await api.verifyCode({ challenge, code: value });
      setState('accepted');
    } catch (cause) {
      setError((cause instanceof ApiError && cause.fields.code) || messageFor(cause));
      setCode('');
      setState('idle');
    }
  };

  const change = (value: string) => {
    if (state !== 'idle') return;
    setError(undefined);
    setCode(value);
    if (!recovery && value.length === CODE_LENGTH) void check(value);
  };

  const resend = async () => {
    if (!resendCode) return;
    setWait(RESEND_SECONDS);
    try {
      await resendCode({ challenge });
      toast.success('New code sent');
    } catch (cause) {
      setWait(0);
      setError(messageFor(cause));
    }
  };

  const swap = () => {
    setRecovery(!recovery);
    setCode('');
    setError(undefined);
  };

  return (
    <div className="animate-step">
      <Heading title={recovery ? 'Use a recovery code' : 'Enter your code'}>
        {recovery ? (
          'One of the codes you kept when you turned on two-step sign-in. It works once.'
        ) : destination ? (
          <>
            We sent 6 digits to <span className="font-medium text-ink">{destination}</span>
          </>
        ) : (
          'Open your authenticator app and enter the 6 digits it shows.'
        )}
      </Heading>
      {recovery ? (
        <form
          noValidate
          className="grid gap-6"
          onSubmit={(event) => {
            event.preventDefault();
            if (code.trim()) void check(code.trim());
            else setError('Enter a recovery code');
          }}
        >
          <TextField label="Recovery code" icon={KeyRound} autoComplete="off" autoCapitalize="none" value={code} error={error} onChange={(event) => change(event.target.value)} />
          <SubmitButton loading={state !== 'idle'} loadingText="Checking">
            Continue
          </SubmitButton>
        </form>
      ) : (
        <CodeInput value={code} onChange={change} error={error} accepted={state === 'accepted'} disabled={state !== 'idle'} />
      )}
      <p role="status" className="mt-4 h-5 text-sm text-muted">
        {state === 'checking' && 'Checking code'}
      </p>
      <div className="mt-4 flex items-center justify-between">
        <Button variant="ghost" className="-ml-3.5" onClick={onBack}>
          <ArrowLeft aria-hidden size={16} strokeWidth={1.75} />
          Back
        </Button>
        {resendCode ? (
          <Button variant="ghost" className="-mr-3.5 tabular-nums" disabled={wait > 0} onClick={() => void resend()}>
            {wait > 0 ? `Resend in ${wait}s` : 'Resend code'}
          </Button>
        ) : (
          <Button variant="ghost" className="-mr-3.5" onClick={swap}>
            {recovery ? 'Use the app' : 'Use a recovery code'}
          </Button>
        )}
      </div>
    </div>
  );
}
