import { Upload } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/cn';

interface FileDropProps {
  label: string;
  hint: string;
  /** Extensions, separated by commas. */
  accept: string;
  disabled?: boolean;
  onFile: (file: File) => void;
}

/** Choose or drop one file. The browser itself accepts files dropped on the input. */
export function FileDrop({ label, hint, accept, disabled, onFile }: FileDropProps) {
  const [over, setOver] = useState(false);
  return (
    <label
      className={cn(
        'group/control relative flex min-h-44 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-control px-4 text-center transition-[border-color,background-color] duration-150 hover:border-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent has-disabled:cursor-default has-disabled:opacity-60',
        over && 'border-accent bg-accent/6',
      )}
    >
      <Upload
        aria-hidden
        size={20}
        strokeWidth={1.75}
        className={cn('text-accent transition-transform duration-200 group-hover/control:-translate-y-0.5', over && '-translate-y-1')}
      />
      <span className="font-medium">{over ? 'Drop to read' : label}</span>
      <span className="text-xs text-muted">{hint}</span>
      <input
        type="file"
        accept={accept}
        disabled={disabled}
        className="absolute inset-0 cursor-pointer opacity-0"
        onDragEnter={() => setOver(true)}
        onDragLeave={() => setOver(false)}
        onDrop={() => setOver(false)}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFile(file);
          // Choosing the same file again must count as a change.
          event.target.value = '';
        }}
      />
    </label>
  );
}
