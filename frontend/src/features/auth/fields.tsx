import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, Input } from '@/components/ui/FormField';
import { IconButton } from '@/components/ui/IconButton';
import { cn } from '@/lib/cn';

const large = 'h-12 rounded-lg px-3.5 sm:h-12 sm:text-[15px] transition-colors';

type FieldProps = Omit<ComponentProps<'input'>, 'id'> & { label: string; error?: string; hint?: string };

export function TextField({ label, error, hint, ...props }: FieldProps) {
  return (
    <FormField label={label} error={error} hint={hint}>
      {(control) => <Input {...control} {...props} className={large} />}
    </FormField>
  );
}

export function PasswordField({ label, error, hint, ...props }: FieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <FormField label={label} error={error} hint={hint}>
      {(control) => (
        <div className="relative">
          <Input {...control} {...props} type={visible ? 'text' : 'password'} className={cn(large, 'pr-12')} />
          <IconButton
            icon={visible ? EyeOff : Eye}
            label={visible ? 'Hide password' : 'Show password'}
            className="absolute top-0.5 right-0.5 sm:size-11"
            onClick={() => setVisible((current) => !current)}
          />
        </div>
      )}
    </FormField>
  );
}

export function Heading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-8">
      <h1 tabIndex={-1} className="text-[28px] leading-tight font-semibold tracking-tight outline-none">
        {title}
      </h1>
      {children && <p className="mt-2 text-[15px] leading-6 text-muted">{children}</p>}
    </header>
  );
}

export function FormError({ children }: { children?: string }) {
  if (!children) return null;
  return (
    <p role="alert" className="animate-shake text-sm text-danger">
      {children}
    </p>
  );
}

interface SubmitButtonProps {
  loading: boolean;
  /** What is happening while waiting, such as "Signing in". */
  loadingText: string;
  children: string;
}

export function SubmitButton({ loading, loadingText, children }: SubmitButtonProps) {
  return (
    <Button
      type="submit"
      variant="primary"
      size="lg"
      iconEnd={ArrowRight}
      iconMotion="forward"
      loading={loading}
      loadingText={loadingText}
      className="mt-1 w-full"
    >
      {children}
    </Button>
  );
}
