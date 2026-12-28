import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface RevealProps {
  children: ReactNode;
  /** Position among siblings. Each step waits 70ms longer. */
  index?: number;
  className?: string;
}

/**
 * Raises content into place the first time it scrolls into view. Content is
 * visible by default and is only hidden once a working observer is attached,
 * so the first screen, search engines and print never wait for it.
 */
export function Reveal({ children, index = 0, className }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [waiting, setWaiting] = useState(false);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;
    if (element.getBoundingClientRect().top < window.innerHeight) return;
    setWaiting(true);
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setWaiting(false);
        observer.disconnect();
      },
      { rootMargin: '0px 0px -12% 0px' },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: waiting ? undefined : `${index * 70}ms` }}
      className={cn(
        'transition-[opacity,translate] duration-700 ease-out-expo motion-reduce:transition-none',
        waiting && 'translate-y-6 opacity-0 motion-reduce:translate-y-0 motion-reduce:opacity-100 print:translate-y-0 print:opacity-100',
        className,
      )}
    >
      {children}
    </div>
  );
}
