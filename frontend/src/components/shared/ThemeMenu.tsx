import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';
import { IconButton } from '@/components/ui/IconButton';
import { Menu, MenuChoices } from '@/components/ui/Menu';
import { cn } from '@/lib/cn';
import { setTheme, useTheme, type Theme } from '@/lib/theme';

const options: { value: Theme; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'Device', icon: Monitor },
];

/** Theme for pages outside the frame. Inside it, the choice is in Settings. */
export function ThemeMenu({ onDark = false, className }: { /** Stands on the dark brand panel. */ onDark?: boolean; className?: string }) {
  const theme = useTheme();
  const Icon = options.find(({ value }) => value === theme)?.icon ?? Monitor;
  return (
    <Menu
      trigger={
        <IconButton
          icon={Icon}
          label="Theme"
          className={cn(
            'sm:size-11 [&_svg]:size-5',
            onDark &&
              'text-brand-ink hover:bg-brand-ink/10 hover:text-brand-ink data-[state=open]:bg-brand-ink/10 data-[state=open]:text-brand-ink',
            className,
          )}
        />
      }
    >
      <MenuChoices label="Theme" value={theme} onChange={setTheme} options={options} />
    </Menu>
  );
}
