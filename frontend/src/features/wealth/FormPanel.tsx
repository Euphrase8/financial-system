import { useId, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { SidePanel } from '@/components/ui/SidePanel';
import { useAction } from '@/components/ui/use-action';
import { messageFor } from '@/features/auth/api';
import { useLedgerWrite } from '@/features/ledger/queries';
import { ApiError } from '@/lib/api';

export type Errors = Record<string, string | undefined>;

export interface PanelProps {
  clientId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface FormPanelProps extends Omit<PanelProps, 'clientId'> {
  title: string;
  submitText?: string;
  /** What is missing, by field. */
  check: () => Errors;
  save: () => Promise<unknown>;
  children: (errors: Errors) => ReactNode;
}

/** A form in the side panel. It closes when saved, and keeps what was typed when not. */
export function FormPanel({ open, onOpenChange, title, submitText = 'Save', check, save, children }: FormPanelProps) {
  const id = useId();
  const [errors, setErrors] = useState<Errors>({});
  const write = useLedgerWrite(save);
  const { state, run } = useAction(() => write.mutateAsync(undefined), {
    holdMs: 700,
    onDone: () => onOpenChange(false),
    onError: (error) => setErrors(error instanceof ApiError && Object.keys(error.fields).length > 0 ? error.fields : { form: messageFor(error) }),
  });
  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      footer={
        <Button type="submit" form={id} variant="primary" state={state} loadingText="Saving" successText="Saved" className="max-sm:h-12 max-sm:w-full">
          {submitText}
        </Button>
      }
    >
      <form
        id={id}
        noValidate
        className="grid gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          const found = check();
          setErrors(found);
          if (Object.values(found).every((message) => !message)) void run();
        }}
      >
        {children(errors)}
        {errors.form && (
          <p role="alert" className="text-danger">
            {errors.form}
          </p>
        )}
      </form>
    </SidePanel>
  );
}
