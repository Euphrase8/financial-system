import { Bookmark, Check, ChevronDown, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { FormField, Input } from '@/components/ui/FormField';
import { Menu, MenuItem, MenuSeparator } from '@/components/ui/Menu';

export interface SavedView<T> {
  id: string;
  name: string;
  /** Search, filters, sort and columns: whatever the page needs to look the same again. */
  state: T;
}

interface SavedViewsProps<T> {
  /** The name of the list without any view: "All orders". */
  allLabel: string;
  views: SavedView<T>[];
  onViewsChange: (views: SavedView<T>[]) => void;
  /** What the page shows now. */
  state: T;
  /** What it shows without any view. */
  initial: T;
  /** The open view, or undefined for all. */
  openId?: string;
  onOpen: (view?: SavedView<T>) => void;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Gives a filtered list a name, and opens it again in one step. */
export function SavedViews<T>({ allLabel, views, onViewsChange, state, initial, openId, onOpen }: SavedViewsProps<T>) {
  const [naming, setNaming] = useState(false);
  const open = views.find(({ id }) => id === openId);
  const changed = !same(state, open ? open.state : initial);

  return (
    <div className="flex min-w-0 items-center gap-1">
      <Menu
        align="start"
        trigger={
          <Button variant="ghost" icon={Bookmark} iconEnd={ChevronDown} className="min-w-0 shrink">
            <span className="truncate">{open?.name ?? allLabel}</span>
            {changed && <span className="font-normal text-muted">edited</span>}
          </Button>
        }
      >
        <MenuItem icon={open ? undefined : Check} inset={!!open} onSelect={() => onOpen()}>
          {allLabel}
        </MenuItem>
        {views.map((view) => (
          <MenuItem key={view.id} icon={view.id === openId ? Check : undefined} inset={view.id !== openId} onSelect={() => onOpen(view)}>
            {view.name}
          </MenuItem>
        ))}
        <MenuSeparator />
        {open && changed && (
          <MenuItem
            inset
            onSelect={() => onViewsChange(views.map((view) => (view.id === open.id ? { ...view, state } : view)))}
          >
            {`Update ${open.name}`}
          </MenuItem>
        )}
        <MenuItem inset disabled={!changed} onSelect={() => setNaming(true)}>
          Save as a new view
        </MenuItem>
        {open && (
          <MenuItem
            icon={Trash2}
            motion="tilt"
            danger
            onSelect={() => {
              onViewsChange(views.filter((view) => view.id !== open.id));
              onOpen();
            }}
          >
            {`Delete ${open.name}`}
          </MenuItem>
        )}
      </Menu>
      <Dialog open={naming} onOpenChange={setNaming} title="Save this view">
        <NameForm
          taken={views.map(({ name }) => name.toLowerCase())}
          onClose={() => setNaming(false)}
          onSave={(name) => {
            const view = { id: crypto.randomUUID(), name, state };
            onViewsChange([...views, view]);
            onOpen(view);
            setNaming(false);
          }}
        />
      </Dialog>
    </div>
  );
}

interface NameFormProps {
  taken: string[];
  onSave: (name: string) => void;
  onClose: () => void;
}

function NameForm({ taken, onSave, onClose }: NameFormProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();
  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        const clean = name.trim();
        if (!clean) setError('Enter a name');
        else if (taken.includes(clean.toLowerCase())) setError('Another view has this name');
        else onSave(clean);
      }}
    >
      <FormField label="Name" hint="Keeps the search, filters, sorting and columns" error={error}>
        {(control) => (
          <Input
            {...control}
            maxLength={40}
            autoComplete="off"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError(undefined);
            }}
          />
        )}
      </FormField>
      <div className="flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="primary">
          Save view
        </Button>
      </div>
    </form>
  );
}
