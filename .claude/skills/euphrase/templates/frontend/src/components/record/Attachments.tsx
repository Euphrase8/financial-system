import { Download, FileImage, FileSpreadsheet, FileText, Trash2, type LucideIcon } from 'lucide-react';
import { useRef, type ComponentProps } from 'react';
import { useRowMotion } from '@/components/motion/use-row-motion';
import { FileUpload } from '@/components/ui/FileUpload';
import { IconButton } from '@/components/ui/IconButton';
import type { Formatters } from '@/lib/format';
import { fileSize } from '@/lib/upload';

export interface Attachment {
  id: string;
  name: string;
  size: number;
  by: string;
  at: string;
  /** A download address that checks access and expires. */
  href: string;
}

interface AttachmentsProps extends Pick<ComponentProps<typeof FileUpload>, 'upload' | 'accept' | 'maxMb'> {
  items: Attachment[];
  onRemove?: (item: Attachment) => void;
  format: Formatters;
}

function iconFor(name: string): LucideIcon {
  if (/\.(png|jpe?g|webp|gif|heic)$/i.test(name)) return FileImage;
  return /\.(csv|xlsx?)$/i.test(name) ? FileSpreadsheet : FileText;
}

/** Files on a record. New ones finish uploading above, then join the list. */
export function Attachments({ items, onRemove, format, ...upload }: AttachmentsProps) {
  const list = useRef<HTMLUListElement>(null);
  useRowMotion(list, items.map((item) => item.id).join('|'));
  return (
    <div>
      <FileUpload label="Add files" clearDone {...upload} />
      <ul ref={list} aria-label="Files" className="mt-4">
        {items.map((item) => {
          const Icon = iconFor(item.name);
          return (
            <li key={item.id} data-row={item.id} className="flex min-h-14 items-center gap-3 border-b border-line py-2">
              <Icon aria-hidden size={20} strokeWidth={1.5} className="shrink-0 text-muted" />
              <div className="min-w-0 flex-1">
                <a href={item.href} download={item.name} className="block truncate font-medium hover:text-accent">
                  {item.name}
                </a>
                <p className="truncate text-xs leading-5 text-muted">
                  {fileSize(item.size)}, {item.by}, <time dateTime={item.at}>{format.ago(item.at)}</time>
                </p>
              </div>
              <a
                href={item.href}
                download={item.name}
                aria-label={`Download ${item.name}`}
                title={`Download ${item.name}`}
                className="inline-grid size-11 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-sunken hover:text-ink sm:size-8"
              >
                <Download aria-hidden size={16} strokeWidth={1.75} />
              </a>
              {onRemove && (
                <IconButton icon={Trash2} label={`Delete ${item.name}`} motion="tilt" onClick={() => onRemove(item)} />
              )}
            </li>
          );
        })}
      </ul>
      {items.length === 0 && <p className="py-6 text-center text-muted">No files yet</p>}
    </div>
  );
}
