import { cn } from '@/lib/cn';

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const TONES: Record<StatusTone, string> = {
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
  info: 'text-info',
  neutral: 'text-neutral',
};

const STATUS_TONES: Record<string, StatusTone> = {
  active: 'success',
  approved: 'success',
  paid: 'success',
  successful: 'success',
  completed: 'success',
  pending: 'warning',
  processing: 'warning',
  under_review: 'warning',
  failed: 'danger',
  rejected: 'danger',
  overdue: 'danger',
  registered: 'info',
  submitted: 'info',
  in_progress: 'info',
  draft: 'neutral',
  inactive: 'neutral',
  archived: 'neutral',
  cancelled: 'neutral',
};

interface StatusTextProps {
  status: string;
  /** Translated or domain label. Defaults to a readable form of the status. */
  label?: string;
  tone?: StatusTone;
  className?: string;
}

/** Colored text only. Do not add a background, border, dot or icon. */
export function StatusText({ status, label, tone, className }: StatusTextProps) {
  const key = status.trim().toLowerCase().replace(/[\s-]+/g, '_');
  const words = key.replaceAll('_', ' ');
  const text = label ?? words.charAt(0).toUpperCase() + words.slice(1);
  return (
    <span className={cn('font-medium', TONES[tone ?? STATUS_TONES[key] ?? 'neutral'], className)}>
      {text}
    </span>
  );
}
