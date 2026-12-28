import type { LucideIcon } from 'lucide-react';
import { useLocation } from 'react-router-dom';

export interface NavPage {
  label: string;
  to: string;
}

/** One area of the product. Keep seven or fewer, however large the product is. */
export interface NavArea {
  label: string;
  icon: LucideIcon;
  /** Where the area opens. Usually its first page. */
  to: string;
  pages?: NavPage[];
  /** False keeps it out of the bottom bar, which has room for four. */
  inBar?: boolean;
}

const covers = (path: string, to: string) => path === to || path.startsWith(`${to.replace(/\/$/, '')}/`);

/** The area and page for the current address. The longest match wins. */
export function useCurrent(areas: NavArea[]): { area?: NavArea; to?: string } {
  const { pathname } = useLocation();
  let best: { area?: NavArea; to?: string } = {};
  for (const area of areas) {
    for (const to of [area.to, ...(area.pages ?? []).map((page) => page.to)]) {
      if (covers(pathname, to) && to.length > (best.to?.length ?? 0)) best = { area, to };
    }
  }
  return best;
}
