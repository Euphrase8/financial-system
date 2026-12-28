import type { createBrowserRouter } from 'react-router-dom';

type Router = ReturnType<typeof createBrowserRouter>;
type Place = Pick<Router['state']['location'], 'pathname' | 'search' | 'state'>;
export type Move = 'deeper' | 'back' | 'none';

/** The four pages of the floating bar stand next to each other. Everything else lies below one of them. */
const bar = ['/', '/activity', '/plan', '/wealth'];
const chartsOpen = ({ pathname, search }: Place) => pathname === '/' && new URLSearchParams(search).get('view') === 'charts';
const depth = (place: Place) => (chartsOpen(place) ? 1 : bar.includes(place.pathname) ? 0 : place.pathname.split('/').filter(Boolean).length);
const beside = (place: Place) => (place.state as { beside?: boolean } | null)?.beside === true;
const outside = ({ pathname }: Place) => /^\/(auth|setup)/.test(pathname);

/** Opening goes to the right, returning goes to the left. A page of the bar opened from an action opens beside it, too. */
export function moveOf(from: Place, to: Place, action: 'POP' | 'PUSH' | 'REPLACE'): Move {
  if (outside(from) || outside(to)) return 'none';
  if (from.pathname === to.pathname && chartsOpen(from) === chartsOpen(to)) return 'none';
  const deeper = depth(to) - depth(from);
  if (action === 'POP') {
    if (deeper < 0 || (deeper === 0 && beside(from))) return 'back';
    return deeper > 0 || beside(to) ? 'deeper' : 'none';
  }
  if (deeper > 0 || beside(to)) return 'deeper';
  return deeper < 0 ? 'back' : 'none';
}

const phone = () => !window.matchMedia('(min-width: 64rem)').matches;

/**
 * Pages slide on phones and tablets. The browser moves a picture of both pages, so nothing in them
 * has to know. Browsers that cannot do it change the page at once.
 */
export function withSlides(router: Router): Router {
  const navigate = router.navigate.bind(router) as (to: unknown, options?: Record<string, unknown>) => Promise<void>;
  let here: Place = router.state.location;
  // The finger of an iPhone already moved the page.
  let moved = false;
  window.addEventListener('popstate', (event) => (moved = (event as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition === true), { capture: true });

  router.subscribe(({ location, historyAction }) => {
    if (location === here) return;
    document.documentElement.dataset.move = moved || !phone() ? 'none' : moveOf(here, location, historyAction);
    here = location;
    moved = false;
  });
  router.navigate = ((to: unknown, options?: Record<string, unknown>) => {
    if (typeof to === 'number' || to === null) return navigate(to);
    const target = typeof to === 'string' ? new URL(to, window.location.href) : { pathname: here.pathname, ...(to as Partial<Place>) };
    const next: Place = { pathname: target.pathname, search: target.search ?? '', state: options?.state };
    const move = moveOf(here, next, 'PUSH');
    // A filter or a part of the same page keeps its place.
    const same = next.pathname === here.pathname && move === 'none';
    return navigate(to, { preventScrollReset: same, viewTransition: phone() && move !== 'none', ...options });
  }) as Router['navigate'];
  return router;
}
