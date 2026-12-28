import { useQueryClient } from '@tanstack/react-query';
import { FileText, Image, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog';
import { FileUpload } from '@/components/ui/FileUpload';
import { IconButton } from '@/components/ui/IconButton';
import { toast } from '@/components/ui/toast';
import { messageFor } from '@/features/auth/api';
import { useMe } from '@/features/identity/queries';
import { momentText } from '@/features/ledger/moments';
import { cn } from '@/lib/cn';
import { save } from '@/lib/csv';
import { newId } from '@/lib/id';
import { shrinkPhoto } from '@/lib/shrink';
import { fileSize } from '@/lib/upload';
import { captureApi, type Attachment, type FileOwner } from './api';
import { filesKey, useFiles } from './queries';

type FilesProps = ({ transaction: string; investment?: never } | { investment: string; transaction?: never }) & {
  /** Shows the files, without a way to add or remove. */
  closed?: boolean;
};

/** Receipts of an entry, or documents of an investment. */
export function Files({ transaction, investment, closed = false }: FilesProps) {
  const zone = useMe().time_zone;
  const client = useQueryClient();
  const owner: FileOwner = transaction === undefined ? { investment_id: investment } : { transaction_id: transaction };
  const files = useFiles(owner);
  const [photo, setPhoto] = useState<string>();
  const [removing, setRemoving] = useState<Attachment>();
  /** Trying a file again keeps its id, so it is stored once. */
  const ids = useRef(new WeakMap<File, string>());
  const list = files.data ?? [];
  const title = transaction === undefined ? 'Documents' : 'Receipts';

  useEffect(() => () => (photo ? URL.revokeObjectURL(photo) : undefined), [photo]);

  const changed = () => client.invalidateQueries({ queryKey: filesKey(owner) });
  const show = async (file: Attachment) => {
    try {
      const content = await captureApi.openFile(file.id);
      if (file.content_type.startsWith('image/')) setPhoto(URL.createObjectURL(content));
      else save(content, file.file_name);
    } catch (error) {
      toast.error(messageFor(error));
    }
  };
  if (closed && list.length === 0) return null;
  return (
    <section aria-label={title} className={cn(transaction === undefined ? 'border-b border-line px-4 py-8 sm:px-6' : 'mt-8')}>
      <h2 className="font-semibold">{title}</h2>
      {files.isError && (
        <p role="alert" className="mt-2 text-danger">
          {messageFor(files.error)}
        </p>
      )}
      {list.length > 0 && (
        <ul className="mt-2 divide-y divide-line border-y border-line">
          {list.map((file) => {
            const picture = file.content_type.startsWith('image/');
            const Icon = picture ? Image : FileText;
            const name = `${picture ? 'Photo' : 'PDF'}, ${momentText(file.created_at, zone)}`;
            return (
              <li key={file.id} className="flex items-center gap-2">
                <button type="button" onClick={() => void show(file)} className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 text-left transition-colors hover:text-accent">
                  <Icon aria-hidden size={18} strokeWidth={1.75} className="shrink-0 text-muted" />
                  <span className="min-w-0 flex-1 truncate">{name}</span>
                  <span className="text-[13px] text-muted tabular-nums">{fileSize(file.size)}</span>
                </button>
                {!closed && <IconButton icon={Trash2} label={`Remove ${name}`} onClick={() => setRemoving(file)} />}
              </li>
            );
          })}
        </ul>
      )}
      {!closed && (
        <FileUpload
          className="mt-3"
          label={transaction === undefined ? 'Add a document or photo' : 'Add a receipt'}
          accept={['.jpg', '.jpeg', '.png', '.webp', '.pdf']}
          maxMb={20}
          clearDone
          upload={async (file, context) => {
            if (file.type === 'application/pdf' && file.size > 5 * 1024 ** 2) throw new Error('A PDF can be up to 5 MB');
            const id = ids.current.get(file) ?? newId();
            ids.current.set(file, id);
            await captureApi.attach(await shrinkPhoto(file), id, owner, context);
            await changed();
          }}
        />
      )}
      <Dialog open={photo !== undefined} onOpenChange={(open) => !open && setPhoto(undefined)} title="Photo">
        {photo && <img src={photo} alt="The file" className="w-full rounded-md" />}
      </Dialog>
      <ConfirmDialog
        open={removing !== undefined}
        onOpenChange={(open) => !open && setRemoving(undefined)}
        title="Remove this file?"
        confirmText="Remove"
        loadingText="Removing"
        successText="Removed"
        onConfirm={async () => {
          if (removing) await captureApi.removeFile(removing.id);
          await changed();
        }}
      >
        The file is deleted for good. The {transaction === undefined ? 'investment' : 'entry'} stays.
      </ConfirmDialog>
    </section>
  );
}
