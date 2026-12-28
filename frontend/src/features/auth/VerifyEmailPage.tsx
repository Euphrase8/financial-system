import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { SuccessCheck } from '@/components/motion/SuccessCheck';
import { messageFor, type AuthApi } from './api';
import { FormError, Heading, SubmitButton } from './fields';

const link = 'text-sm font-medium text-accent hover:text-accent-hover';

/** A press confirms, because mail programs open links by themselves to check them. */
export function VerifyEmailPage({ submit }: { submit: NonNullable<AuthApi['verifyEmail']> }) {
  const { hash } = useLocation();
  const [token] = useState(() => new URLSearchParams(hash.slice(1)).get('token'));
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState<string>();

  if (state === 'done') {
    return (
      <div className="animate-step">
        <SuccessCheck size={56} className="mb-6" />
        <div role="status">
          <Heading title="Email confirmed">You can close this page or go on.</Heading>
        </div>
        <Link to="/" className={link}>
          Open the app
        </Link>
      </div>
    );
  }
  if (!token) return <Heading title="This link doesn't work">It may be incomplete. Ask for a new one in Settings.</Heading>;

  const send = async () => {
    setState('sending');
    setError(undefined);
    try {
      await submit({ token });
      setState('done');
    } catch (cause) {
      setError(messageFor(cause));
      setState('idle');
    }
  };
  return (
    <>
      <Heading title="Confirm your email" />
      <form
        className="grid gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <FormError>{error}</FormError>
        <SubmitButton loading={state === 'sending'} loadingText="Confirming">
          Confirm
        </SubmitButton>
      </form>
    </>
  );
}
