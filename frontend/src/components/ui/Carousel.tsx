import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Where each was left, for as long as the app is open. */
const places = new Map<string, number>();

interface CarouselProps {
  /** Names it for screen readers, and remembers its place. */
  label: string;
  slides: { key: string; label: string; content: ReactNode }[];
}

/**
 * Views side by side under their names. The browser scrolls them, so they follow the finger, keep its
 * speed and can be caught again. The mark moves along. Charts wait with their drawing until they are seen.
 */
export function Carousel({ label, slides }: CarouselProps) {
  const track = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLSpanElement>(null);
  const last = slides.length - 1;
  const [current, setCurrent] = useState(() => Math.min(places.get(label) ?? 0, last));
  const [seen, setSeen] = useState(() => new Set([current]));

  const place = (at: number) => {
    if (mark.current) mark.current.style.transform = `translateX(${at * 100}%)`;
  };
  const follow = () => {
    const element = track.current;
    if (!element?.clientWidth) return;
    const at = Math.min(last, Math.max(0, element.scrollLeft / element.clientWidth));
    place(at);
    const near = Math.round(at);
    if (near === current) return;
    places.set(label, near);
    setCurrent(near);
    if (!seen.has(near)) setSeen(new Set([...seen, near]));
  };

  useLayoutEffect(() => {
    const element = track.current;
    const at = places.get(label) ?? 0;
    if (!element || at === 0) return;
    element.scrollLeft = at * element.clientWidth;
    place(at);
  }, [label]);

  const show = (index: number) => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.current?.scrollTo({ left: index * track.current.clientWidth, behavior: still ? 'auto' : 'smooth' });
  };

  return (
    <section aria-label={label} className="overflow-hidden">
      <div className="relative flex border-b border-line">
        {slides.map(({ key, label: name }, index) => (
          <button
            key={key}
            type="button"
            aria-current={index === current || undefined}
            onClick={() => show(index)}
            className={cn('min-h-11 flex-1 text-[13px] font-medium transition-colors duration-150 focus-visible:-outline-offset-2', index === current ? 'text-ink' : 'text-muted')}
          >
            {name}
          </button>
        ))}
        <span ref={mark} aria-hidden className="absolute -bottom-px left-0 h-0.5 bg-accent" style={{ width: `${100 / slides.length}%` }} />
      </div>
      <div ref={track} onScroll={follow} className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none]">
        {slides.map(({ key, label: name, content }, index) => (
          <div key={key} role="group" aria-label={name} className={cn('w-full shrink-0 snap-start p-4', !seen.has(index) && '[&_*]:[animation-play-state:paused]')}>
            {content}
          </div>
        ))}
      </div>
    </section>
  );
}
