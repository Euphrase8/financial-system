import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { useRef } from 'react';
import { ExportIcon } from '@/components/motion/ExportIcon';
import { Button } from '@/components/ui/Button';
import { Menu, MenuItem, MenuSeparator } from '@/components/ui/Menu';
import { toast } from '@/components/ui/toast';
import { useAction } from '@/components/ui/use-action';

export type ExportScope = 'all' | 'results' | 'selected';

interface ExportMenuProps {
  /** How many records each choice holds. */
  all: number;
  results: number;
  selected: number;
  /** The server applies the same permission and filters as the list. */
  onExport: (scope: ExportScope) => Promise<unknown>;
}

/** Says exactly how many records leave the system before they do. */
export function ExportMenu({ all, results, selected, onExport }: ExportMenuProps) {
  const scope = useRef<ExportScope>('all');
  const { state, run } = useAction(() => onExport(scope.current), {
    onError: (cause) => toast.error('Nothing was exported', { description: cause instanceof Error ? cause.message : undefined }),
  });
  const start = (next: ExportScope) => {
    scope.current = next;
    void run();
  };
  const count = (value: number) => value.toLocaleString();
  return (
    <Menu
      trigger={
        <Button icon={Download} iconMotion="down" busyIcon={<ExportIcon />} state={state} loadingText="Exporting" successText="Exported">
          Export
        </Button>
      }
    >
      <MenuItem icon={FileSpreadsheet} disabled={selected === 0} onSelect={() => start('selected')}>
        {`Selected, ${count(selected)}`}
      </MenuItem>
      {results !== all && (
        <MenuItem icon={FileSpreadsheet} onSelect={() => start('results')}>
          {`These results, ${count(results)}`}
        </MenuItem>
      )}
      <MenuItem icon={FileSpreadsheet} onSelect={() => start('all')}>
        {`All, ${count(all)}`}
      </MenuItem>
      <MenuSeparator />
      {/* Waits for the menu to leave the page first. */}
      <MenuItem icon={Printer} onSelect={() => setTimeout(() => window.print(), 250)}>
        Print or save as PDF
      </MenuItem>
    </Menu>
  );
}
