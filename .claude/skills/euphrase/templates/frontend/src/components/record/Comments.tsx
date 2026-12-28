import { Trash2 } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { useRowMotion } from '@/components/motion/use-row-motion';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Textarea } from '@/components/ui/Textarea';
import { useAction } from '@/components/ui/use-action';
import type { Formatters } from '@/lib/format';

export interface Comment {
  id: string;
  author: string;
  text: string;
  at: string;
  /** Only the author may remove it. The server checks this too. */
  mine?: boolean;
}

interface CommentsProps {
  /** The signed-in person. */
  me: string;
  /** Oldest first, like a conversation. */
  items: Comment[];
  onAdd: (text: string) => Promise<unknown>;
  onRemove?: (comment: Comment) => void;
  format: Formatters;
}

export function Comments({ me, items, onAdd, onRemove, format }: CommentsProps) {
  const id = useId();
  const list = useRef<HTMLUListElement>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  useRowMotion(list, items.map((item) => item.id).join('|'));

  const { state, run } = useAction(
    async () => {
      setError(undefined);
      await onAdd(text.trim());
      setText('');
    },
    {
      holdMs: 900,
      // The text stays in the box, so nothing has to be typed again.
      onError: (cause) => setError(cause instanceof Error ? cause.message : 'Your comment was not sent. Try again.'),
    },
  );
  const send = () => {
    if (text.trim()) void run();
  };

  return (
    <div>
      {items.length > 0 && (
        <ul ref={list} className="mb-6 grid gap-6">
          {items.map((item) => (
            <li key={item.id} data-row={item.id} className="group/comment flex gap-3">
              <Avatar name={item.author} />
              <div className="min-w-0 flex-1">
                <div className="flex min-h-8 items-center gap-2">
                  <span className="font-medium">{item.author}</span>
                  <time dateTime={item.at} title={format.dateTime(item.at)} className="text-xs text-muted">
                    {format.ago(item.at)}
                  </time>
                  {item.mine && onRemove && (
                    <IconButton
                      icon={Trash2}
                      label="Delete your comment"
                      motion="tilt"
                      onClick={() => onRemove(item)}
                      className="ml-auto transition-opacity sm:opacity-0 sm:group-hover/comment:opacity-100 sm:focus-visible:opacity-100"
                    />
                  )}
                </div>
                <p className="leading-6 break-words whitespace-pre-wrap">{item.text}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-3">
        <Avatar name={me} className="max-sm:hidden" />
        <div className="min-w-0 flex-1">
          <Textarea
            aria-label="Add a comment"
            aria-describedby={error ? `${id}-error` : `${id}-hint`}
            aria-invalid={error ? true : undefined}
            placeholder="Add a comment"
            maxLength={2000}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || (!event.ctrlKey && !event.metaKey)) return;
              event.preventDefault();
              send();
            }}
          />
          <div className="mt-2 flex items-center justify-between gap-4">
            {error ? (
              <p id={`${id}-error`} role="alert" className="text-[13px] text-danger">
                {error}
              </p>
            ) : (
              <p id={`${id}-hint`} className="text-xs text-muted max-sm:invisible">
                Ctrl Enter to send
              </p>
            )}
            <Button
              variant="primary"
              state={state}
              loadingText="Sending"
              successText="Sent"
              disabled={!text.trim() && state === 'idle'}
              onClick={send}
            >
              Comment
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
