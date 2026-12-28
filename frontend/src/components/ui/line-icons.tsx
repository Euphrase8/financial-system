import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface LineIconProps {
  size?: number;
  className?: string;
  /** Fixed for the family. These two let it stand where another icon could. */
  strokeWidth?: number;
  'aria-hidden'?: boolean;
}
export type LineIcon = (props: LineIconProps) => ReactNode;

/** One family: a 24 grid, one line weight, the text color, and one detail in the color of the app. */
function draw(shape: ReactNode, detail: ReactNode): LineIcon {
  return function Icon({ size = 26, className }) {
    return (
      <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className={cn('shrink-0', className)}>
        {shape}
        <g className="stroke-accent">{detail}</g>
      </svg>
    );
  };
}

const note = (
  <>
    <path d="M12.5 18H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4.5" />
    <circle cx="12" cy="12" r="2.25" />
    <path d="M5.75 12h.01M18.25 12h.01" />
  </>
);
const calendar = (
  <>
    <rect x="3" y="4.5" width="18" height="16.5" rx="2" />
    <path d="M8 2.5v4M16 2.5v4M3 10h18" />
  </>
);

export const lineIcons = {
  spend: draw(note, <path d="M19 22v-6.5M16 18.25l3-3 3 3" />),
  receive: draw(note, <path d="M19 15.5V22M16 19.25l3 3 3-3" />),
  transfer: draw(<path d="M3 8h17M16.5 4.5 20 8l-3.5 3.5" />, <path d="M21 16H4M7.5 12.5 4 16l3.5 3.5" />),
  buy: draw(
    <>
      <path d="M5.2 8h13.6l1.1 11a2 2 0 0 1-2 2.2H6.1a2 2 0 0 1-2-2.2z" />
      <path d="M8.5 8V6.5a3.5 3.5 0 0 1 7 0V8" />
    </>,
    <path d="m9 14.75 2.1 2.1 4-4.1" />,
  ),
  messages: draw(<path d="M21 14.5a2 2 0 0 1-2 2H8.5L3 21V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />, <path d="M7.75 8.75h8.5M7.75 12.25h5" />),
  receipt: draw(<path d="M5 3l2 1.4L9.35 3l2.65 1.4L14.65 3 17 4.4 19 3v18l-2-1.4-2.35 1.4L12 19.6 9.35 21 7 19.6 5 21z" />, <path d="M8.75 9h6.5M8.75 12.25h6.5M8.75 15.5h3.5" />),
  statements: draw(
    <>
      <path d="M14 2.75H7a2 2 0 0 0-2 2v14.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7.75z" />
      <path d="M14 2.75v5h5" />
    </>,
    <path d="M9 17.25v-2.5M12 17.25v-5.5M15 17.25v-3.75" />,
  ),
  more: draw(
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.75" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.75" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.75" />
    </>,
    <rect x="13.5" y="3.5" width="7" height="7" rx="1.75" />,
  ),
  accounts: draw(<path d="M19 8.5V5.75A1.75 1.75 0 0 0 17.25 4H5.25a2.25 2.25 0 0 0 0 4.5H19a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5.25A2.25 2.25 0 0 1 3 17.75V6.25" />, <circle cx="16.75" cy="14.25" r="1.1" />),
  plan: draw(calendar, <path d="m8.75 15.25 2.25 2.25 4.25-4.25" />),
  investments: draw(<path d="M3 3v16a2 2 0 0 0 2 2h16" />, <path d="m7 14.5 4-4 3 3 6-6M15.75 7.5H20v4.25" />),
  debts: draw(
    <>
      <circle cx="9" cy="8" r="3.75" />
      <path d="M2.5 20.25a6.5 6.5 0 0 1 11.5-4.1" />
    </>,
    <path d="M15 19h6.5M18.75 16.25 21.5 19l-2.75 2.75" />,
  ),
  akiba: draw(
    <path d="M11 17h3v2a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-3a3.16 3.16 0 0 0 2-2h1a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1h-1a5 5 0 0 0-2-4V3a4 4 0 0 0-3.2 1.6l-.3.4H11a6 6 0 0 0-6 6v1a5 5 0 0 0 2 4v3a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1zM16 10h.01" />,
    <path d="M2 8v1a2 2 0 0 0 2 2h1M10.5 8.25h2.5" />,
  ),
  charts: draw(<path d="M20.5 14.5A9 9 0 1 1 9.5 3.5" />, <path d="M13.5 3a7.5 7.5 0 0 1 7.5 7.5h-7.5z" />),
  settings: draw(<path d="M3.5 7h9.5M18.5 7h2M3.5 17h2M11 17h9.5" />, <><circle cx="15.75" cy="7" r="2.75" /><circle cx="8.25" cy="17" r="2.75" /></>),
} satisfies Record<string, LineIcon>;
