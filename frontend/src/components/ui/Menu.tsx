import * as Radix from '@radix-ui/react-dropdown-menu';
import { Check, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { iconMotion, type IconMotion } from './icon-motion';

/** Pass a Button or IconButton as the trigger. */
export function Menu({ trigger, align = 'end', children }: { trigger: ReactNode; align?: 'start' | 'end'; children: ReactNode }) {
  return (
    <Radix.Root modal={false}>
      <Radix.Trigger asChild>{trigger}</Radix.Trigger>
      <Radix.Portal>
        <Radix.Content
          align={align}
          sideOffset={4}
          collisionPadding={8}
          className="z-40 min-w-44 origin-(--radix-dropdown-menu-content-transform-origin) rounded-lg border border-line bg-surface p-1 text-sm text-ink shadow-float data-[state=closed]:animate-pop-out data-[state=open]:animate-pop-in"
        >
          {children}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}

interface MenuItemProps {
  icon?: LucideIcon;
  motion?: IconMotion;
  /** Lines the text up with items that have an icon. */
  inset?: boolean;
  danger?: boolean;
  disabled?: boolean;
  onSelect: () => void;
  children: string;
}

export function MenuItem({ icon: Icon, motion, inset = false, danger = false, disabled, onSelect, children }: MenuItemProps) {
  return (
    <Radix.Item
      disabled={disabled}
      onSelect={onSelect}
      className={cn(
        'group/control flex h-11 cursor-default items-center gap-2.5 rounded-md px-2.5 text-[13px] outline-none select-none data-disabled:opacity-40 data-highlighted:bg-sunken sm:h-8',
        inset && 'pl-9',
        danger && 'text-danger',
      )}
    >
      {Icon && (
        <Icon
          aria-hidden
          size={16}
          strokeWidth={1.75}
          className={cn(!danger && 'text-muted', motion && iconMotion[motion])}
        />
      )}
      {children}
    </Radix.Item>
  );
}

interface MenuChoicesProps<Value extends string> {
  label: string;
  value: Value;
  onChange: (value: Value) => void;
  options: { value: Value; label: string; icon: LucideIcon }[];
}

/** One of a few, with a tick at the current one. */
export function MenuChoices<Value extends string>({ label, value, onChange, options }: MenuChoicesProps<Value>) {
  return (
    <Radix.RadioGroup aria-label={label} value={value}>
      {options.map(({ value: option, label: text, icon: Icon }) => (
        <Radix.RadioItem
          key={option}
          value={option}
          onSelect={() => onChange(option)}
          className="flex h-11 cursor-default items-center gap-2.5 rounded-md px-2.5 text-[13px] outline-none select-none data-highlighted:bg-sunken data-[state=checked]:font-medium sm:h-9"
        >
          <Icon aria-hidden size={16} strokeWidth={1.75} className="text-muted" />
          <span className="flex-1">{text}</span>
          <Radix.ItemIndicator>
            <Check aria-hidden size={16} strokeWidth={2} className="text-accent" />
          </Radix.ItemIndicator>
        </Radix.RadioItem>
      ))}
    </Radix.RadioGroup>
  );
}

export function MenuSeparator() {
  return <Radix.Separator className="my-1 h-px bg-line" />;
}
