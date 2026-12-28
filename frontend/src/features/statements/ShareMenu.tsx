import { Download, FileSpreadsheet, FileText, Table } from 'lucide-react';
import { useRef } from 'react';
import { ExportIcon } from '@/components/motion/ExportIcon';
import { Button } from '@/components/ui/Button';
import { Menu, MenuItem } from '@/components/ui/Menu';
import { toast } from '@/components/ui/toast';
import { useAction } from '@/components/ui/use-action';
import { messageFor } from '@/features/auth/api';
import { statementsApi, type FileFormat, type StatementQuery } from './api';
import { hand } from './statements';

export function ShareMenu({ query }: { query: StatementQuery }) {
  const format = useRef<FileFormat>('pdf');
  const { state, run } = useAction(async () => hand(await statementsApi.file(query, format.current)), {
    onError: (cause) => toast.error('No file was made', { description: messageFor(cause) }),
  });
  const start = (next: FileFormat) => {
    format.current = next;
    void run();
  };
  return (
    <Menu
      trigger={
        <Button variant="primary" icon={Download} iconMotion="down" busyIcon={<ExportIcon />} state={state} loadingText="Preparing" successText="Ready">
          Export
        </Button>
      }
    >
      <MenuItem icon={FileText} onSelect={() => start('pdf')}>
        PDF
      </MenuItem>
      <MenuItem icon={FileSpreadsheet} onSelect={() => start('xlsx')}>
        Excel
      </MenuItem>
      <MenuItem icon={Table} onSelect={() => start('csv')}>
        CSV
      </MenuItem>
    </Menu>
  );
}
