import { useState } from 'react';
import { cn } from '@/lib/cn';

const sizes = { sm: 'size-6 text-[10px]', md: 'size-8 text-xs', lg: 'size-12 text-base' } as const;

/** First letters of the first and last name. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  const last = words.length > 1 ? words.at(-1) : undefined;
  return [words[0], last].map((word) => [...(word ?? '')][0] ?? '').join('').toUpperCase();
}

interface AvatarProps {
  name: string;
  src?: string;
  size?: keyof typeof sizes;
  /** Set where the name is not written beside it. */
  labelled?: boolean;
  className?: string;
}

/** A photo, or initials when there is none or it fails to load. */
export function Avatar({ name, src, size = 'md', labelled = false, className }: AvatarProps) {
  const [failed, setFailed] = useState<string>();
  return (
    <span
      role={labelled ? 'img' : undefined}
      aria-label={labelled ? name : undefined}
      aria-hidden={labelled ? undefined : true}
      title={labelled ? name : undefined}
      className={cn(
        'inline-grid shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-sunken font-medium text-muted select-none',
        sizes[size],
        className,
      )}
    >
      {src && src !== failed ? (
        <img src={src} alt="" onError={() => setFailed(src)} className="size-full object-cover" />
      ) : (
        initials(name)
      )}
    </span>
  );
}

interface AvatarStackProps {
  names: string[];
  max?: number;
  size?: keyof typeof sizes;
}

/** People on one record. The rest become a count. */
export function AvatarStack({ names, max = 4, size = 'md' }: AvatarStackProps) {
  const rest = names.length - max;
  return (
    <span role="img" aria-label={names.join(', ')} title={names.join(', ')} className="inline-flex -space-x-1">
      {names.slice(0, max).map((name) => (
        <Avatar key={name} name={name} size={size} className="ring-2 ring-surface" />
      ))}
      {rest > 0 && (
        <span
          aria-hidden
          className={cn(
            'inline-grid place-items-center rounded-full border border-line bg-surface font-medium text-muted tabular-nums ring-2 ring-surface',
            sizes[size],
          )}
        >
          +{rest}
        </span>
      )}
    </span>
  );
}
