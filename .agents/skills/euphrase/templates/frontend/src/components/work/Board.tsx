import { ArrowRight, Ellipsis } from 'lucide-react';
import { useState, type DragEvent, type ReactNode } from 'react';
import { IconButton } from '@/components/ui/IconButton';
import { Menu, MenuItem } from '@/components/ui/Menu';
import { cn } from '@/lib/cn';

export interface BoardColumn {
  id: string;
  label: string;
  /** More than this many turns the count red. It warns and never blocks. */
  limit?: number;
}

export interface BoardCard {
  id: string;
  column: string;
}

interface BoardProps<T extends BoardCard> {
  label: string;
  columns: BoardColumn[];
  /** In display order. */
  cards: T[];
  /** Names the card: "Repair request 31". */
  cardLabel: (card: T) => string;
  renderCard: (card: T) => ReactNode;
  /** `before` is the card it lands above, or undefined for the end. */
  onMove: (card: T, column: string, before?: string) => void;
}

/** Puts a card in its new place. Use it for the instant update, then save on the server. */
export function moveCard<T extends BoardCard>(cards: T[], id: string, column: string, before?: string): T[] {
  const card = cards.find((one) => one.id === id);
  if (!card || before === id) return cards;
  const rest = cards.filter((one) => one.id !== id);
  const at = before === undefined ? rest.length : rest.findIndex((one) => one.id === before);
  return rest.toSpliced(at < 0 ? rest.length : at, 0, { ...card, column });
}

/** Stages side by side. Drag a card, or use its menu by touch and keyboard. */
export function Board<T extends BoardCard>({ label, columns, cards, cardLabel, renderCard, onMove }: BoardProps<T>) {
  const [dragged, setDragged] = useState<string>();
  const [target, setTarget] = useState<{ column: string; before?: string }>();
  const [moved, setMoved] = useState('');

  const place = (event: DragEvent<HTMLElement>, column: string) => {
    if (!dragged) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    const next = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-card]')].find((element) => {
      const { top, height } = element.getBoundingClientRect();
      return event.clientY < top + height / 2;
    });
    const before = next?.dataset.card;
    if (target?.column !== column || target.before !== before) setTarget({ column, before });
  };
  const finish = (id: string, column: string, before?: string) => {
    const card = cards.find((one) => one.id === id);
    setDragged(undefined);
    setTarget(undefined);
    if (!card || before === id) return;
    onMove(card, column, before);
    setMoved(`${cardLabel(card)} moved to ${columns.find((one) => one.id === column)?.label}`);
  };

  return (
    <div role="group" aria-label={label} className="flex snap-x snap-mandatory gap-px overflow-x-auto [scrollbar-width:none] lg:snap-none">
      <p role="status" className="sr-only">
        {moved}
      </p>
      {columns.map((column) => {
        const own = cards.filter((card) => card.column === column.id);
        const over = target?.column === column.id;
        const full = column.limit !== undefined && own.length > column.limit;
        // Dragging is extra. The menu on each card does the same by touch and keyboard.
        return (
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
          <section
            key={column.id}
            aria-label={column.label}
            onDragOver={(event) => place(event, column.id)}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setTarget(undefined);
            }}
            onDrop={(event) => {
              event.preventDefault();
              if (dragged) finish(dragged, column.id, target?.before);
            }}
            className={cn(
              'flex min-h-[calc(100dvh-60px)] w-[82vw] shrink-0 snap-center flex-col border-r border-line px-3 pb-6 transition-colors duration-200 last:border-r-0 sm:w-72 lg:w-0 lg:min-w-56 lg:flex-1',
              over && 'bg-accent/4',
            )}
          >
            <h2 className="flex h-12 items-center justify-between px-1 text-[13px] font-medium">
              {column.label}
              <span className={cn('font-normal text-muted tabular-nums', full && 'font-medium text-danger')}>
                {own.length}
                {column.limit !== undefined && ` / ${column.limit}`}
              </span>
            </h2>
            <ul className="flex flex-1 flex-col">
              {own.map((card) => (
                <li key={card.id} data-card={card.id} className="group/card relative animate-step pb-2">
                  <DropLine shown={over && target.before === card.id && dragged !== card.id} />
                  <div
                    draggable
                    onDragStart={(event) => {
                      event.dataTransfer.effectAllowed = 'move';
                      event.dataTransfer.setData('text/plain', cardLabel(card));
                      setDragged(card.id);
                    }}
                    onDragEnd={() => {
                      setDragged(undefined);
                      setTarget(undefined);
                    }}
                    className={cn(
                      'relative cursor-grab rounded-lg border border-line bg-surface p-3 pr-10 transition-[border-color,box-shadow,opacity] duration-150 hover:border-control active:cursor-grabbing',
                      dragged === card.id && 'opacity-40',
                    )}
                  >
                    {renderCard(card)}
                    <div className="absolute top-1 right-1 transition-opacity sm:opacity-0 sm:group-focus-within/card:opacity-100 sm:group-hover/card:opacity-100 sm:has-data-[state=open]:opacity-100">
                      <Menu trigger={<IconButton icon={Ellipsis} label={`Move ${cardLabel(card)}`} />}>
                        {columns
                          .filter(({ id }) => id !== column.id)
                          .map((to) => (
                            <MenuItem key={to.id} icon={ArrowRight} motion="forward" onSelect={() => finish(card.id, to.id)}>
                              {`Move to ${to.label}`}
                            </MenuItem>
                          ))}
                      </Menu>
                    </div>
                  </div>
                </li>
              ))}
              <li aria-hidden className="relative flex-1">
                <DropLine shown={over && target.before === undefined} />
              </li>
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function DropLine({ shown }: { shown: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'absolute inset-x-0 -top-[5px] h-0.5 scale-x-0 rounded-full bg-accent opacity-0 transition-[opacity,scale] duration-200 ease-out-expo',
        shown && 'scale-x-100 opacity-100',
      )}
    />
  );
}
