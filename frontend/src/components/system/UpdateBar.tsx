import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';

const programOf = (page: ParentNode) => page.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/"]')?.getAttribute('src');

/** True when the server has another version than the one that is open. */
async function isOld(): Promise<boolean> {
  const running = programOf(document);
  if (!running) return false;
  const response = await fetch('/', { cache: 'no-store', headers: { Accept: 'text/html' } });
  if (!response.ok) return false;
  const newest = programOf(new DOMParser().parseFromString(await response.text(), 'text/html'));
  return newest !== undefined && newest !== null && newest !== running;
}

/** Offers a new version. It never reloads by itself, because a form may be open. */
export function UpdateBar() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!import.meta.env.PROD) return;
    const look = () => {
      if (document.visibilityState === 'visible') void isOld().then((old) => old && setReady(true), () => undefined);
    };
    // A part of the old version that is gone from the server also means there is a new one.
    const missing = () => setReady(true);
    const timer = setInterval(look, 15 * 60_000);
    document.addEventListener('visibilitychange', look);
    window.addEventListener('vite:preloadError', missing);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', look);
      window.removeEventListener('vite:preloadError', missing);
    };
  }, []);
  if (!ready) return null;
  return (
    <div role="status" className="flex items-center justify-center gap-4 border-b border-line bg-sunken px-4 py-1.5 text-[13px] print:hidden">
      A new version is ready
      <Button size="sm" onClick={() => window.location.reload()}>
        Update
      </Button>
    </div>
  );
}
