import { Eye, EyeOff } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { cn } from '@/lib/cn';
import { Input } from './FormField';
import { IconButton } from './IconButton';

/** A password that can be shown while typing it. */
export function PasswordInput({ className, ...props }: Omit<ComponentProps<'input'>, 'type'>) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={visible ? 'text' : 'password'} className={cn('pr-12', className)} />
      <IconButton
        icon={visible ? EyeOff : Eye}
        label={visible ? 'Hide password' : 'Show password'}
        className="absolute inset-y-0 right-1 my-auto"
        onClick={() => setVisible((current) => !current)}
      />
    </div>
  );
}
