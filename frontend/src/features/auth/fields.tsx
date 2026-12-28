import { ArrowRight, LockKeyhole, type LucideIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, Input } from '@/components/ui/FormField';
import { PasswordInput } from '@/components/ui/PasswordInput';

/** Brand pages have room for larger fields than the work screens. */
const large = 'h-13 rounded-xl pl-11 sm:h-12 sm:pl-11 sm:text-[15px]';

type FieldProps = Omit<ComponentProps<'input'>, 'id'> & { label: string; error?: string; hint?: string };

function WithIcon({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <div className="group/field relative">
      {children}
      <Icon
        aria-hidden
        size={18}
        strokeWidth={1.75}
        className="pointer-events-none absolute inset-y-0 left-4 my-auto text-muted transition-colors group-focus-within/field:text-accent"
      />
    </div>
  );
}

export function TextField({ label, error, hint, icon, ...props }: FieldProps & { icon: LucideIcon }) {
  return (
    <FormField label={label} error={error} hint={hint}>
      {(control) => (
        <WithIcon icon={icon}>
          <Input {...control} {...props} className={large} />
        </WithIcon>
      )}
    </FormField>
  );
}

export function PasswordField({ label, error, hint, ...props }: FieldProps) {
  return (
    <FormField label={label} error={error} hint={hint}>
      {(control) => (
        <WithIcon icon={LockKeyhole}>
          <PasswordInput {...control} {...props} className={large} />
        </WithIcon>
      )}
    </FormField>
  );
}

export function Heading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-8">
      <h1 tabIndex={-1} className="text-[28px] leading-tight sm:text-[32px] font-semibold tracking-tight outline-none">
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
      className="h-13 w-full rounded-xl sm:h-12"
    >
      {children}
    </Button>
  );
}
