import { ChevronLeft, ChevronRight } from 'lucide-react';
import { IconButton } from '@/components/ui/IconButton';

interface PaginationProps {
  page: number;
  limit: number;
  total: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ page, limit, total, onPageChange }: PaginationProps) {
  const pages = Math.max(1, Math.ceil(total / limit));
  return (
    <nav
      aria-label="Pagination"
      className="flex h-12 items-center justify-between px-4 text-[13px] text-muted tabular-nums sm:px-6"
    >
      <span>{total.toLocaleString()} records</span>
      <span className="flex items-center gap-1">
        <IconButton
          icon={ChevronLeft}
          label="Previous page"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="print:hidden"
        />
        <span aria-live="polite">
          {page} of {pages}
        </span>
        <IconButton
          icon={ChevronRight}
          label="Next page"
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
          className="print:hidden"
        />
      </span>
    </nav>
  );
}
