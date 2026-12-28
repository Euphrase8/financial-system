import { CircleAlert, FileText, RotateCcw, Upload, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { SuccessCheck } from '@/components/motion/SuccessCheck';
import { cn } from '@/lib/cn';
import { fileSize, type UploadContext } from '@/lib/upload';
import { IconButton } from './IconButton';
import { Progress } from './Progress';

interface Item {
  id: string;
  file: File;
  state: 'sending' | 'done' | 'failed' | 'refused';
  part: number;
  error?: string;
}

interface FileUploadProps {
  /** What to add: "Add receipts". */
  label: string;
  /** Resolve when the server has stored the file. See `uploadFile` in lib/upload. */
  upload: (file: File, context: UploadContext) => Promise<unknown>;
  /** Extensions such as ".pdf". The server checks the content itself. */
  accept?: string[];
  maxMb?: number;
  multiple?: boolean;
  /** Finished files leave this list after a moment, when another list shows them. */
  clearDone?: boolean;
  className?: string;
}

/** Choose or drop. Each file shows its own progress, result and retry. */
export function FileUpload({
  label,
  upload,
  accept,
  maxMb = 10,
  multiple = true,
  clearDone = false,
  className,
}: FileUploadProps) {
  const id = useId();
  const running = useRef(new Map<string, AbortController>());
  const [items, setItems] = useState<Item[]>([]);
  const [over, setOver] = useState(false);

  useEffect(() => {
    const all = running.current;
    return () => all.forEach((one) => one.abort());
  }, []);

  const change = (key: string, next: Partial<Item>) =>
    setItems((all) => all.map((item) => (item.id === key ? { ...item, ...next } : item)));
  const remove = (key: string) => {
    running.current.get(key)?.abort();
    setItems((all) => all.filter((item) => item.id !== key));
  };

  const send = async ({ id: key, file }: Item) => {
    const controller = new AbortController();
    running.current.set(key, controller);
    change(key, { state: 'sending', part: 0, error: undefined });
    try {
      await upload(file, { signal: controller.signal, onProgress: (part) => change(key, { part }) });
      change(key, { state: 'done', part: 1 });
      if (clearDone) setTimeout(() => remove(key), 1600);
    } catch (cause) {
      if (!controller.signal.aborted) {
        change(key, { state: 'failed', error: cause instanceof Error ? cause.message : 'The upload failed.' });
      }
    } finally {
      running.current.delete(key);
    }
  };

  const problem = (file: File) => {
    if (accept && !accept.some((end) => file.name.toLowerCase().endsWith(end.toLowerCase()))) return `Use ${accept.join(', ')}`;
    if (file.size > maxMb * 1024 ** 2) return `Larger than ${maxMb} MB`;
    return file.size === 0 ? 'The file is empty' : undefined;
  };

  const add = (files: FileList) => {
    const next = [...files].slice(0, multiple ? undefined : 1).map((file): Item => {
      const error = problem(file);
      return { id: crypto.randomUUID(), file, part: 0, state: error ? 'refused' : 'sending', error };
    });
    if (!multiple) running.current.forEach((one) => one.abort());
    setItems((all) => (multiple ? [...next, ...all] : next));
    for (const item of next) if (item.state === 'sending') void send(item);
  };

  return (
    <div className={className}>
      <label
        htmlFor={id}
        className={cn(
          'group/control relative flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-control px-4 py-5 text-center transition-[border-color,background-color] duration-150 hover:border-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent',
          over && 'border-accent bg-accent/6',
        )}
      >
        <span className="inline-flex items-center gap-2 font-medium">
          <Upload
            aria-hidden
            size={16}
            strokeWidth={1.75}
            className={cn(
              'text-accent transition-transform duration-200 group-hover/control:-translate-y-0.5',
              over && '-translate-y-1',
            )}
          />
          {over ? 'Drop to add' : label}
        </span>
        <span className="text-xs text-muted">
          {accept && `${accept.map((end) => end.slice(1).toUpperCase()).join(', ')}, `}
          {accept ? 'up to' : 'Up to'} {maxMb} MB
        </span>
        <input
          id={id}
          type="file"
          accept={accept?.join(',')}
          multiple={multiple}
          className="absolute inset-0 cursor-pointer opacity-0"
          // The browser itself accepts files dropped on this input.
          onDragEnter={() => setOver(true)}
          onDragLeave={() => setOver(false)}
          onDrop={() => setOver(false)}
          onChange={(event) => {
            if (event.target.files) add(event.target.files);
            // Choosing the same file again must count as a change.
            event.target.value = '';
          }}
        />
      </label>

      {items.length > 0 && (
        <ul aria-label="Files being added" className="mt-2">
          {items.map((item) => (
            <li key={item.id} className="flex min-h-14 animate-step items-center gap-3 border-b border-line py-2">
              <span className="grid size-5 shrink-0 place-items-center">
                {item.state === 'done' ? (
                  <SuccessCheck size={20} className="[stroke-width:6]" />
                ) : item.state === 'sending' ? (
                  <FileText aria-hidden size={18} strokeWidth={1.75} className="text-muted" />
                ) : (
                  <CircleAlert aria-hidden size={18} strokeWidth={1.75} className="text-danger" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="truncate font-medium">{item.file.name}</span>
                  <span className={cn('shrink-0 text-muted tabular-nums', item.error && 'text-danger')}>
                    {item.error ?? (item.state === 'sending' ? `${Math.round(item.part * 100)}%` : fileSize(item.file.size))}
                  </span>
                </div>
                {item.state === 'sending' && (
                  <Progress label={`Uploading ${item.file.name}`} value={item.part} className="mt-1.5" />
                )}
                <span role="status" className="sr-only">
                  {item.state === 'done' && `${item.file.name} added`}
                  {item.error && `${item.file.name}: ${item.error}`}
                </span>
              </div>
              {item.state === 'failed' && (
                <IconButton icon={RotateCcw} label={`Try ${item.file.name} again`} onClick={() => void send(item)} />
              )}
              <IconButton
                icon={X}
                label={item.state === 'sending' ? `Cancel ${item.file.name}` : `Dismiss ${item.file.name}`}
                motion="turn"
                onClick={() => remove(item.id)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
