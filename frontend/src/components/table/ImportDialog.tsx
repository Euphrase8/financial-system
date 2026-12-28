import { FileSpreadsheet, Upload } from 'lucide-react';
import { useMemo, useState } from 'react';
import { SuccessCheck } from '@/components/motion/SuccessCheck';
import { Button } from '@/components/ui/Button';
import { Progress } from '@/components/ui/Progress';
import { Select } from '@/components/ui/Select';
import { SidePanel } from '@/components/ui/SidePanel';
import { cn } from '@/lib/cn';
import { download, parseCsv, toCsv } from '@/lib/csv';

export interface ImportField {
  id: string;
  label: string;
  required?: boolean;
  /** Other headings people use for it. */
  also?: string[];
  example: string;
  /** Returns what is wrong, or nothing. The server checks every row again. */
  check?: (value: string) => string | undefined;
}

export type ImportRow = Record<string, string>;

interface ImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "customers". */
  what: string;
  fields: ImportField[];
  /** Saves one group of rows. Called again until all are done. */
  onImport: (rows: ImportRow[]) => Promise<unknown>;
  maxRows?: number;
}

const GROUP = 50;
const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

export function matchColumns(fields: ImportField[], headings: string[]): Record<string, string | undefined> {
  return Object.fromEntries(
    fields.map(({ id, label, also = [] }) => {
      const names = [id, label, ...also].map(plain);
      const at = headings.findIndex((heading) => names.includes(plain(heading)));
      return [id, at < 0 ? undefined : String(at)];
    }),
  );
}

/** Choose a file, match its columns, check the rows, import. Good rows are never held back by bad ones. */
export function ImportDialog({ open, onOpenChange, what, ...props }: ImportDialogProps) {
  const [busy, setBusy] = useState(false);
  return (
    <SidePanel wide open={open} onOpenChange={(next) => !busy && onOpenChange(next)} title={`Import ${what}`}>
      <ImportSteps what={what} {...props} onBusyChange={setBusy} onClose={() => onOpenChange(false)} />
    </SidePanel>
  );
}

interface ImportStepsProps extends Omit<ImportDialogProps, 'open' | 'onOpenChange'> {
  onBusyChange: (busy: boolean) => void;
  onClose: () => void;
}

function ImportSteps({ what, fields, onImport, maxRows = 5000, onBusyChange, onClose }: ImportStepsProps) {
  const [file, setFile] = useState<{ name: string; headings: string[]; rows: string[][] }>();
  const [match, setMatch] = useState<Record<string, string | undefined>>({});
  const [error, setError] = useState<string>();
  const [over, setOver] = useState(false);
  const [done, setDone] = useState(0);
  const [state, setState] = useState<'ready' | 'importing' | 'finished'>('ready');

  const checked = useMemo(
    () =>
      file?.rows.map((cells, index) => {
        const row: ImportRow = {};
        const problems: string[] = [];
        for (const field of fields) {
          const at = match[field.id];
          const value = at === undefined ? '' : (cells[Number(at)] ?? '');
          row[field.id] = value;
          const problem = !value ? field.required && `${field.label} is missing` : field.check?.(value);
          if (problem) problems.push(problem);
        }
        return { number: index + 2, row, cells, problems };
      }) ?? [],
    [file, fields, match],
  );
  const good = checked.filter(({ problems }) => problems.length === 0);
  const bad = checked.filter(({ problems }) => problems.length > 0);
  const unmatched = fields.filter(({ id, required }) => required && match[id] === undefined);

  const read = async (chosen?: File) => {
    setError(undefined);
    if (!chosen) return;
    if (!/\.(csv|txt)$/i.test(chosen.name)) {
      return setError('Choose a CSV file. In Excel, use Save As and pick CSV UTF-8.');
    }
    const [headings, ...rows] = parseCsv(await chosen.text());
    if (!headings || rows.length === 0) return setError('The file has no rows under its headings.');
    if (rows.length > maxRows) {
      return setError(`The file has ${rows.length.toLocaleString()} rows. Import up to ${maxRows.toLocaleString()} at a time.`);
    }
    setMatch(matchColumns(fields, headings));
    setFile({ name: chosen.name, headings, rows });
  };

  const start = async () => {
    setError(undefined);
    setState('importing');
    onBusyChange(true);
    let saved = done;
    try {
      while (saved < good.length) {
        const group = good.slice(saved, saved + GROUP);
        await onImport(group.map(({ row }) => row));
        saved += group.length;
        setDone(saved);
      }
      setState('finished');
    } catch (cause) {
      setState('ready');
      const reason = cause instanceof Error ? cause.message : 'The connection was lost.';
      setError(`${reason} ${saved} of ${good.length} rows were saved. Continue to save the rest.`);
    } finally {
      onBusyChange(false);
    }
  };

  if (state === 'finished') {
    return (
      <div className="grid animate-step justify-items-center gap-5 py-16 text-center">
        <SuccessCheck size={72} />
        <p role="status" className="text-lg font-semibold">
          {done.toLocaleString()} {what} imported
        </p>
        {bad.length > 0 && (
          <Button onClick={() => download(`${what}-to-fix.csv`, badRows(file?.headings ?? [], bad))}>
            Download {bad.length} rows to fix
          </Button>
        )}
        <Button variant="primary" onClick={onClose}>
          Done
        </Button>
      </div>
    );
  }

  if (!file) {
    return (
      <div className="animate-step">
        <label
          className={cn(
            'group/control relative flex min-h-44 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-control px-4 text-center transition-[border-color,background-color] duration-150 hover:border-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent',
            over && 'border-accent bg-accent/6',
          )}
        >
          <Upload
            aria-hidden
            size={20}
            strokeWidth={1.75}
            className={cn('text-accent transition-transform duration-200 group-hover/control:-translate-y-0.5', over && '-translate-y-1')}
          />
          <span className="font-medium">{over ? 'Drop to read' : 'Choose or drop a CSV file'}</span>
          <span className="text-xs text-muted">Nothing is saved until you have seen the rows</span>
          <input
            type="file"
            accept=".csv,.txt"
            className="absolute inset-0 cursor-pointer opacity-0"
            onDragEnter={() => setOver(true)}
            onDragLeave={() => setOver(false)}
            onDrop={() => setOver(false)}
            onChange={(event) => {
              void read(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </label>
        {error && (
          <p role="alert" className="mt-3 text-danger">
            {error}
          </p>
        )}
        <div className="mt-6 flex items-center justify-between gap-4 border-t border-line pt-4">
          <p className="text-muted">Start from a file with the right headings</p>
          <Button
            icon={FileSpreadsheet}
            onClick={() =>
              download(`${what}-example.csv`, toCsv([fields.map(({ label }) => label), fields.map(({ example }) => example)]))
            }
          >
            Download example
          </Button>
        </div>
      </div>
    );
  }

  const importing = state === 'importing';
  const columns = file.headings.map((heading, index) => ({ value: String(index), label: heading || `Column ${index + 1}` }));
  return (
    <div className="animate-step">
      <div className="flex items-center justify-between gap-4">
        <p className="min-w-0 truncate">
          <span className="font-medium">{file.name}</span>
          <span className="text-muted tabular-nums">, {file.rows.length.toLocaleString()} rows</span>
        </p>
        <Button size="sm" variant="ghost" disabled={importing || done > 0} onClick={() => setFile(undefined)}>
          Change file
        </Button>
      </div>

      <h3 className="mt-6 mb-1 font-semibold">Columns</h3>
      <ul>
        {fields.map((field) => {
          const at = match[field.id];
          const sample = at === undefined ? undefined : file.rows.find((row) => row[Number(at)])?.[Number(at)];
          return (
            <li key={field.id} className="grid items-center gap-x-4 gap-y-1 border-b border-line py-2.5 sm:grid-cols-[130px_200px_minmax(0,1fr)]">
              <span className="font-medium">
                {field.label}
                {!field.required && <span className="font-normal text-muted"> (optional)</span>}
              </span>
              <Select
                aria-label={`Column for ${field.label}`}
                aria-invalid={field.required && at === undefined ? true : undefined}
                clearable
                disabled={importing || done > 0}
                placeholder="Not in the file"
                options={columns}
                value={at}
                onChange={(value) => setMatch((now) => ({ ...now, [field.id]: value }))}
              />
              <span className="truncate text-[13px] text-muted">{sample}</span>
            </li>
          );
        })}
      </ul>

      {unmatched.length === 0 && bad.length > 0 && (
        <section className="mt-7">
          <div className="flex items-center justify-between gap-4">
            <h3 className="font-semibold">{bad.length.toLocaleString()} rows will be left out</h3>
            <Button size="sm" variant="ghost" onClick={() => download(`${what}-to-fix.csv`, badRows(file.headings, bad))}>
              Download them
            </Button>
          </div>
          <ul className="mt-1 text-[13px]">
            {bad.slice(0, 5).map(({ number, problems }) => (
              <li key={number} className="flex gap-4 border-b border-line py-2">
                <span className="w-16 shrink-0 text-muted tabular-nums">Row {number}</span>
                <span className="text-danger">{problems.join(', ')}</span>
              </li>
            ))}
          </ul>
          {bad.length > 5 && <p className="py-2 text-[13px] text-muted">And {(bad.length - 5).toLocaleString()} more</p>}
        </section>
      )}

      {error && (
        <p role="alert" className="mt-5 text-danger">
          {error}
        </p>
      )}
      <div className="mt-7 flex items-center justify-end gap-4">
        {importing && (
          <div className="flex flex-1 items-center gap-3">
            <Progress label={`Importing ${what}`} value={done / good.length} className="flex-1" />
            <span className="text-[13px] text-muted tabular-nums">
              {done} of {good.length}
            </span>
          </div>
        )}
        {unmatched.length > 0 && (
          <p className="flex-1 text-[13px] text-danger">Choose a column for {unmatched.map(({ label }) => label).join(', ')}</p>
        )}
        <Button
          variant="primary"
          loading={importing}
          loadingText="Importing"
          disabled={unmatched.length > 0 || good.length === 0}
          onClick={() => void start()}
        >
          {done > 0 ? 'Continue' : `Import ${good.length.toLocaleString()} rows`}
        </Button>
      </div>
    </div>
  );
}

function badRows(headings: string[], rows: { cells: string[]; problems: string[] }[]): string {
  return toCsv([
    [...headings, 'Problem'],
    ...rows.map(({ cells, problems }) => [...headings.map((_, index) => cells[index] ?? ''), problems.join('; ')]),
  ]);
}
