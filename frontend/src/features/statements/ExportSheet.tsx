import { Download, FileSpreadsheet, FileText, Table, type LucideIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { SuccessCheck } from '@/components/motion/SuccessCheck';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { Row, RowList } from '@/components/ui/RowList';
import { toast } from '@/components/ui/toast';
import { useAction } from '@/components/ui/use-action';
import { messageFor } from '@/features/auth/api';
import { cn } from '@/lib/cn';
import { statementsApi, type FileFormat, type StatementQuery } from './api';
import { hand } from './statements';

const formats: { value: FileFormat; label: string; detail: string; icon: LucideIcon }[] = [
  { value: 'pdf', label: 'PDF', detail: 'To print or send', icon: FileText },
  { value: 'xlsx', label: 'Excel', detail: 'To calculate with', icon: FileSpreadsheet },
  { value: 'csv', label: 'CSV', detail: 'For other programs', icon: Table },
];
/** Long enough to see that a file is made. */
const SEEN_MS = 700;
const pause = () => new Promise((resolve) => setTimeout(resolve, SEEN_MS));

/** Export on phones: a button of the whole width, a choice, and the file being written. */
export function ExportSheet({ query, title }: { query: StatementQuery; title: string }) {
  const [open, setOpen] = useState(false);
  const format = useRef<FileFormat>('pdf');
  const [name, setName] = useState('PDF');
  const { state, run } = useAction(
    async () => {
      const [file] = await Promise.all([statementsApi.file(query, format.current), pause()]);
      // The file is ready now. How long the share menu of the phone stays open does not matter.
      void hand(file);
    },
    { onError: (cause) => toast.error('No file was made', { description: messageFor(cause) }), onDone: () => setOpen(false) },
  );
  const done = state === 'success';
  return (
    <>
      <Button variant="primary" icon={Download} iconMotion="down" onClick={() => setOpen(true)} className="h-12 w-full text-[15px]">
        Export
      </Button>
      <BottomSheet open={open} onOpenChange={setOpen} title={`Export ${title}`}>
        {state === 'loading' || done ? (
          <div role="status" className="grid h-43 animate-fade-in justify-items-center content-center gap-4">
            <Page done={done} />
            <p className="text-[15px] font-medium">{done ? `Your ${name} is ready` : `Making your ${name}`}</p>
          </div>
        ) : (
          <RowList>
            {formats.map(({ value, label, detail, icon }) => (
              <Row
                key={value}
                icon={icon}
                label={label}
                detail={detail}
                onClick={() => {
                  format.current = value;
                  setName(label);
                  void run();
                }}
              />
            ))}
          </RowList>
        )}
      </BottomSheet>
    </>
  );
}

/** A page whose lines are being written, then a tick. */
function Page({ done }: { done: boolean }) {
  return (
    <span aria-hidden className="relative block h-20 w-15 rounded-lg border-2 border-accent p-2.5 pt-3">
      {[0, 1, 2, 3].map((line) => (
        <span key={line} className={cn('mb-2 block h-1 origin-left rounded-full bg-accent transition-opacity duration-200', done ? 'opacity-25' : 'animate-paper')} style={{ animationDelay: `${line * 140}ms`, width: line === 3 ? '60%' : '100%' }} />
      ))}
      {done && (
        <span className="absolute -right-4 -bottom-3 rounded-full bg-surface p-1">
          <SuccessCheck size={34} />
        </span>
      )}
    </span>
  );
}
