import { CircleAlert, Info, LoaderCircle, TriangleAlert, X } from 'lucide-react';
import { Toaster as Sonner } from 'sonner';
import { SuccessCheck } from '@/components/motion/SuccessCheck';

export { toast } from 'sonner';

const icon = { 'aria-hidden': true, size: 20, strokeWidth: 1.75 } as const;

/** Render once, at the application root. */
export function Toaster() {
  return (
    <Sonner
      position="top-center"
      duration={4000}
      closeButton
      icons={{
        success: <SuccessCheck size={20} className="[stroke-width:6]" />,
        error: <CircleAlert {...icon} className="text-danger" />,
        warning: <TriangleAlert {...icon} className="text-warning" />,
        info: <Info {...icon} className="text-info" />,
        loading: <LoaderCircle {...icon} className="animate-spin text-muted" />,
        close: <X {...icon} size={16} />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'flex w-full items-center gap-3 rounded-lg border border-line bg-surface py-3 pr-11 pl-4 font-sans text-sm text-ink shadow-float sm:w-(--width)',
          title: 'font-medium',
          description: 'mt-0.5 text-[13px] text-muted',
          icon: 'shrink-0',
          actionButton: 'ml-auto shrink-0 font-medium text-accent',
          closeButton:
            'absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted hover:text-ink',
        },
      }}
    />
  );
}
