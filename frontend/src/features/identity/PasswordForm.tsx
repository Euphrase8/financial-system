import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { toast } from '@/components/ui/toast';
import { messageFor, newPassword } from '@/features/auth/api';
import { ApiError } from '@/lib/api';
import { identityApi } from './api';

const schema = z.object({ current: z.string().min(1, 'Enter your current password'), new: newPassword });

export function PasswordForm({ email }: { email: string }) {
  const { register, handleSubmit, setError, reset, formState } = useForm({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: { current: '', new: '' },
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async (values) => {
    try {
      await identityApi.changePassword(values);
      reset();
      toast.success('Password changed', { description: 'Your other devices were signed out.' });
    } catch (error) {
      const fields = error instanceof ApiError ? error.fields : {};
      if (fields.current) setError('current', { message: fields.current }, { shouldFocus: true });
      else if (fields.new) setError('new', { message: fields.new }, { shouldFocus: true });
      else setError('root', { message: messageFor(error) });
    }
  });

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="grid gap-6">
      {/* Tells password managers which account this is. */}
      <input type="text" hidden readOnly autoComplete="username" value={email} />
      <FormField label="Current password" error={errors.current?.message}>
        {(control) => <PasswordInput {...control} autoComplete="current-password" {...register('current')} />}
      </FormField>
      <FormField label="New password" hint="At least 12 characters" error={errors.new?.message}>
        {(control) => <PasswordInput {...control} autoComplete="new-password" {...register('new')} />}
      </FormField>
      {errors.root && (
        <p role="alert" className="text-danger">
          {errors.root.message}
        </p>
      )}
      <Button type="submit" loading={isSubmitting} loadingText="Changing" className="justify-self-start max-sm:h-12 max-sm:w-full">
        Change password
      </Button>
    </form>
  );
}
