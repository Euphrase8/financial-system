import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface ScrollStep {
  title: string;
  body: string;
  visual: ReactNode;
}

/**
 * A pinned visual that changes as its text scrolls past. Phones show each
 * visual under its own text. Scrolling is never taken over.
 */
export function ScrollSteps({ steps }: { steps: ScrollStep[] }) {
  const list = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!list.current || typeof IntersectionObserver === 'undefined') return;
    const items = [...list.current.children];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setActive(items.indexOf(entry.target));
      },
      { rootMargin: '-50% 0px -50% 0px' },
    );
    for (const item of items) observer.observe(item);
    return () => observer.disconnect();
  }, [steps.length]);

  return (
    <div className="lg:grid lg:grid-cols-2 lg:gap-20">
      <ol ref={list} className="grid gap-20 lg:gap-0">
        {steps.map((step, index) => (
          <li
            key={step.title}
            className={cn(
              'lg:flex lg:min-h-[75vh] lg:flex-col lg:justify-center lg:transition-opacity lg:duration-500',
              index !== active && 'lg:opacity-45',
            )}
          >
            <h3 className="text-2xl font-semibold tracking-tight sm:text-3xl">{step.title}</h3>
            <p className="mt-3 max-w-md text-base leading-7 text-muted">{step.body}</p>
            <div className="mt-8 h-80 lg:hidden">{step.visual}</div>
          </li>
        ))}
      </ol>
      <div className="hidden lg:block">
        <div className="sticky top-[15vh] h-[70vh]">
          {steps.map((step, index) => (
            <div
              key={step.title}
              inert={index !== active}
              className={cn(
                'absolute inset-0 transition-[opacity,scale] duration-500 ease-out-expo',
                index !== active && 'scale-[0.97] opacity-0',
              )}
            >
              {step.visual}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
