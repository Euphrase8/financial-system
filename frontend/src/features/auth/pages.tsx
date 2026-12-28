import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Fingerprint, Mail, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { SuccessCheck } from '@/components/motion/SuccessCheck';
import { ActionButton } from '@/components/ui/ActionButton';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api';
import { messageFor, newPassword, type AuthApi } from './api';
import { FormError, Heading, PasswordField, SubmitButton, TextField } from './fields';
import { VerifyStep } from './VerifyStep';

const SUCCESS_MS = 900;

const email = z.string().trim().pipe(z.email('Enter a valid email'));

const link = 'font-medium text-accent hover:text-accent-hover';

function BackToSignIn() {
  return (
    <Link to="../sign-in" className={`mt-8 inline-flex items-center gap-2 text-sm ${link}`}>
      <ArrowLeft aria-hidden size={16} strokeWidth={1.75} />
      Back to sign in
    </Link>
  );
}

/** Announces a result, then continues once the animation has been seen. */
function Success({ title, onDone }: { title: string; onDone: () => void }) {
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const timer = setTimeout(() => done.current(), SUCCESS_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div role="status" className="grid animate-step justify-items-center gap-6 text-center">
      <SuccessCheck />
      <p className="text-2xl font-semibold tracking-tight">{title}</p>
    </div>
  );
}

interface SignInPageProps {
  api: AuthApi;
  productName: string;
  onSignedIn: () => void;
}

const signInSchema = z.object({ email, password: z.string().min(1, 'Enter your password') });

export function SignInPage({ api, productName, onSignedIn }: SignInPageProps) {
  const [challenge, setChallenge] = useState<{ challenge: string; destination?: string }>();
  const [done, setDone] = useState(false);
  const { register, handleSubmit, setError, setFocus, formState } = useForm({
    resolver: zodResolver(signInSchema),
    mode: 'onTouched',
    defaultValues: { email: '', password: '' },
  });
  const { errors, isSubmitting } = formState;

  if (done) return <Success title="You're signed in" onDone={onSignedIn} />;
  if (challenge) {
    return (
      <VerifyStep
        api={api}
        challenge={challenge.challenge}
        destination={challenge.destination}
        onVerified={() => setDone(true)}
        onBack={() => setChallenge(undefined)}
      />
    );
  }

  const submit = handleSubmit(async (values) => {
    try {
      const result = await api.signIn(values);
      if (result.status === 'code_required') setChallenge(result);
      else setDone(true);
    } catch (error) {
      setError('root', { message: messageFor(error) });
      setFocus('password');
    }
  });

  return (
    <>
      <Heading title="Welcome back">Sign in to {productName}</Heading>
      <form noValidate className="grid gap-6" onSubmit={(event) => void submit(event)}>
        <TextField
          label="Email"
          icon={Mail}
          type="email"
          autoComplete="username"
          error={errors.email?.message}
          {...register('email')}
        />
        <PasswordField
          label="Password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        {api.requestReset && (
          <Link to="../forgot-password" className={`justify-self-end text-sm ${link}`}>
            Forgot password?
          </Link>
        )}
        <FormError>{errors.root?.message}</FormError>
        <SubmitButton loading={isSubmitting} loadingText="Signing in">Sign in</SubmitButton>
      </form>
      {api.signInWithPasskey && (
        <ActionButton
          size="lg"
          icon={Fingerprint}
          className="mt-3 w-full"
          action={api.signInWithPasskey}
          onDone={() => setDone(true)}
          onError={(cause) => setError('root', { message: cause instanceof ApiError || !(cause instanceof Error) ? messageFor(cause) : cause.message })}
          holdMs={300}
          loadingText="Checking"
          successText="Checked"
        >
          Use fingerprint or face
        </ActionButton>
      )}
      {api.register && (
        <p className="mt-8 text-sm text-muted">
          New here?{' '}
          <Link to="../register" className={link}>
            Create an account
          </Link>
        </p>
      )}
    </>
  );
}

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name'),
  email,
  password: newPassword,
});

interface RegisterPageProps {
  submit: NonNullable<AuthApi['register']>;
  /** The server signs the new person in at once. */
  onRegistered: () => void;
}

export function RegisterPage({ submit: send, onRegistered }: RegisterPageProps) {
  const [done, setDone] = useState(false);
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
    defaultValues: { name: '', email: '', password: '' },
  });
  const { errors, isSubmitting } = formState;

  if (done) return <Success title="Your account is ready" onDone={onRegistered} />;

  const submit = handleSubmit(async (values) => {
    try {
      await send(values);
      setDone(true);
    } catch (error) {
      const taken = error instanceof ApiError ? error.fields.email : undefined;
      if (taken) setError('email', { message: taken }, { shouldFocus: true });
      else setError('root', { message: messageFor(error) });
    }
  });

  return (
    <>
      <Heading title="Create your account" />
      <form noValidate className="grid gap-6" onSubmit={(event) => void submit(event)}>
        <TextField label="Full name" icon={UserRound} autoComplete="name" error={errors.name?.message} {...register('name')} />
        <TextField
          label="Email"
          icon={Mail}
          type="email"
          autoComplete="username"
          error={errors.email?.message}
          {...register('email')}
        />
        <PasswordField
          label="Password"
          autoComplete="new-password"
          hint="At least 12 characters"
          error={errors.password?.message}
          {...register('password')}
        />
        <FormError>{errors.root?.message}</FormError>
        <SubmitButton loading={isSubmitting} loadingText="Creating account">Create account</SubmitButton>
      </form>
      <p className="mt-8 text-sm text-muted">
        Already have an account?{' '}
        <Link to="../sign-in" className={link}>
          Sign in
        </Link>
      </p>
    </>
  );
}

function EmailSent({ address, children }: { address: string; children: string }) {
  return (
    <div className="animate-step">
      <SuccessCheck size={56} className="mb-6" />
      <div role="status">
        <Heading title="Check your email">
          If <span className="font-medium text-ink">{address}</span> can be used, a message is on its way. {children}
        </Heading>
      </div>
      <BackToSignIn />
    </div>
  );
}

const forgotSchema = z.object({ email });

export function ForgotPasswordPage({ submit: send }: { submit: NonNullable<AuthApi['requestReset']> }) {
  const [sentTo, setSentTo] = useState<string>();
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });
  const { errors, isSubmitting } = formState;

  if (sentTo) return <EmailSent address={sentTo}>The link in it works once and expires soon.</EmailSent>;

  const submit = handleSubmit(async (values) => {
    try {
      await send(values);
      setSentTo(values.email);
    } catch (error) {
      setError('root', { message: messageFor(error) });
    }
  });

  return (
    <>
      <Heading title="Reset your password">We'll email you a link to choose a new one.</Heading>
      <form noValidate className="grid gap-6" onSubmit={(event) => void submit(event)}>
        <TextField
          label="Email"
          icon={Mail}
          type="email"
          autoComplete="username"
          error={errors.email?.message}
          {...register('email')}
        />
        <FormError>{errors.root?.message}</FormError>
        <SubmitButton loading={isSubmitting} loadingText="Sending link">Send link</SubmitButton>
      </form>
      <BackToSignIn />
    </>
  );
}

const resetSchema = z.object({ password: newPassword });

/** The token arrives as `#token=`, which browsers never send to servers or logs. */
export function ResetPasswordPage({ submit: send }: { submit: NonNullable<AuthApi['resetPassword']> }) {
  const navigate = useNavigate();
  const { hash } = useLocation();
  const [token] = useState(() => new URLSearchParams(hash.slice(1)).get('token'));
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(resetSchema),
    mode: 'onTouched',
    defaultValues: { password: '' },
  });
  const { errors, isSubmitting } = formState;

  if (!token) {
    return (
      <>
        <Heading title="This link doesn't work">It may be incomplete or already used. Request a new one.</Heading>
        <Link to="../forgot-password" className={`text-sm ${link}`}>
          Request a new link
        </Link>
      </>
    );
  }

  const submit = handleSubmit(async ({ password }) => {
    try {
      await send({ token, password });
      toast.success('Password changed', { description: 'Sign in with your new password.' });
      void navigate('../sign-in', { replace: true });
    } catch (error) {
      setError('root', { message: messageFor(error) });
    }
  });

  return (
    <>
      <Heading title="Choose a new password" />
      <form noValidate className="grid gap-6" onSubmit={(event) => void submit(event)}>
        <PasswordField
          label="New password"
          autoComplete="new-password"
          hint="At least 12 characters"
          error={errors.password?.message}
          {...register('password')}
        />
        <FormError>{errors.root?.message}</FormError>
        <SubmitButton loading={isSubmitting} loadingText="Changing password">Change password</SubmitButton>
      </form>
      <BackToSignIn />
    </>
  );
}
