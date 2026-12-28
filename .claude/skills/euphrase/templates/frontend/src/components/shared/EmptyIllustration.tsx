import { useId } from 'react';

export type EmptyArt =
  | 'reminder'
  | 'task'
  | 'document'
  | 'announcement'
  | 'directory'
  | 'leave'
  | 'meeting'
  | 'search'
  | 'recognition'
  | 'activity'
  | 'generic';

/**
 * Flat, original illustrations for empty states. They are drawn from the accent
 * and the neutral tokens (`--accent`, `--line`, `--surface`), so one set reads
 * cleanly in light and dark and in every accent theme. Each instance gets its
 * own gradient id. Decorative only: the EmptyState text carries the meaning.
 */
export default function EmptyIllustration({
  name = 'generic',
  className = '',
}: {
  name?: EmptyArt;
  className?: string;
}) {
  const gradientId = useId();
  return (
    <div
      className={`mx-auto mb-1 block w-full shrink-0 max-w-[158px] [&.is-sm]:max-w-[108px] [&.is-lg]:max-w-[188px] sm:max-w-[200px] sm:[&.is-sm]:max-w-[132px] sm:[&.is-lg]:max-w-[240px] motion-safe:animate-rise ${className}`}
      data-empty-art={name}
      aria-hidden="true"
    >
      <svg
        className="block h-auto w-full overflow-visible"
        viewBox="0 0 240 180"
        role="img"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--accent)" />
            <stop offset="1" stopColor="var(--accent-hover)" />
          </linearGradient>
        </defs>
        {/* A shared halo and ground shadow keep every scene grounded. */}
        <circle cx="120" cy="88" r="62" fill="var(--accent)" opacity="0.1" />
        <ellipse cx="120" cy="158" rx="82" ry="9" fill="var(--line)" opacity="0.55" />
        {art(name, gradientId)}
      </svg>
    </div>
  );
}

function art(name: EmptyArt, gradientId: string) {
  const g = `url(#${gradientId})`;
  const soft = 'color-mix(in oklab, var(--accent) 20%, transparent)';
  switch (name) {
    case 'reminder':
      return (
        <g>
          <circle cx="120" cy="48" r="6" fill={g} />
          <path d="M120 52C100 52 90 69 90 92c0 18-8 26-12 34h84c-4-8-12-16-12-34 0-23-10-40-30-40Z" fill={g} />
          <rect x="74" y="122" width="92" height="11" rx="5.5" fill="var(--accent-hover)" />
          <circle cx="120" cy="142" r="8" fill="var(--accent-hover)" />
          <path d="M104 86a18 18 0 0 1 11-15" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.75" />
          <circle cx="58" cy="62" r="4" fill="var(--accent)" opacity="0.5" />
          <circle cx="186" cy="74" r="5" fill="var(--accent)" opacity="0.4" />
          <path d="M178 42v11M172.5 47.5h11" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
        </g>
      );
    case 'task':
      return (
        <g>
          <rect x="80" y="44" width="80" height="102" rx="13" fill="var(--surface)" stroke="var(--line)" strokeWidth="2" />
          <rect x="103" y="36" width="34" height="18" rx="6" fill={g} />
          {[72, 98, 124].map((y, i) => (
            <g key={y}>
              {i < 2 ? (
                <>
                  <rect x="94" y={y} width="15" height="15" rx="4" fill={soft} />
                  <path d={`M97.5 ${y + 7.5}l3 3 5-6`} stroke="var(--accent)" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </>
              ) : (
                <rect x="94" y={y} width="15" height="15" rx="4" fill="none" stroke="var(--line)" strokeWidth="2" />
              )}
              <rect x="116" y={y + 4} width="34" height="6" rx="3" fill="var(--line)" />
            </g>
          ))}
        </g>
      );
    case 'document':
      return (
        <g>
          <rect x="66" y="64" width="108" height="78" rx="12" fill="var(--accent-hover)" />
          <path d="M66 72a8 8 0 0 1 8-8h24l10 10H66Z" fill="var(--accent-hover)" />
          <rect x="84" y="56" width="72" height="68" rx="7" fill="var(--surface)" stroke="var(--line)" strokeWidth="2" />
          {[70, 82, 94].map((y) => (
            <rect key={y} x="96" y={y} width={y === 94 ? 32 : 48} height="5" rx="2.5" fill="var(--line)" />
          ))}
          <path d="M58 100h124l-11 40a9 9 0 0 1-8.6 6.5H77.6A9 9 0 0 1 69 140Z" fill={g} />
        </g>
      );
    case 'announcement':
      return (
        <g>
          <rect x="58" y="86" width="18" height="20" rx="5" fill="var(--accent-hover)" />
          <path d="M74 86 146 62v62L74 100Z" fill={g} />
          <rect x="98" y="120" width="11" height="26" rx="5.5" fill="var(--accent-hover)" />
          <path d="M158 76a22 22 0 0 1 0 36" stroke="var(--accent)" strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.65" />
          <path d="M168 66a36 36 0 0 1 0 56" stroke="var(--accent)" strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.4" />
        </g>
      );
    case 'directory':
      return (
        <g>
          <g opacity="0.85">
            <circle cx="82" cy="86" r="14" fill="var(--surface)" stroke="var(--line)" strokeWidth="2" />
            <path d="M63 130a19 19 0 0 1 38 0Z" fill="var(--surface)" stroke="var(--line)" strokeWidth="2" />
          </g>
          <g opacity="0.85">
            <circle cx="158" cy="86" r="14" fill="var(--surface)" stroke="var(--line)" strokeWidth="2" />
            <path d="M139 130a19 19 0 0 1 38 0Z" fill="var(--surface)" stroke="var(--line)" strokeWidth="2" />
          </g>
          <circle cx="120" cy="74" r="18" fill={g} />
          <path d="M94 134a26 26 0 0 1 52 0Z" fill={g} />
        </g>
      );
    case 'leave':
    case 'meeting':
      return (
        <g>
          <rect x="70" y="58" width="100" height="88" rx="13" fill="var(--surface)" stroke="var(--line)" strokeWidth="2" />
          <path d="M70 71a13 13 0 0 1 13-13h74a13 13 0 0 1 13 13v11H70Z" fill={g} />
          <rect x="90" y="48" width="8" height="20" rx="4" fill="var(--accent-hover)" />
          <rect x="142" y="48" width="8" height="20" rx="4" fill="var(--accent-hover)" />
          {[0, 1, 2].map((r) =>
            [0, 1, 2, 3].map((c) => {
              const cx = 92 + c * 19;
              const cy = 100 + r * 16;
              const active = name === 'leave' ? r === 1 && c === 2 : r === 0 && c === 1;
              return <circle key={`${r}-${c}`} cx={cx} cy={cy} r={active ? 7 : 4} fill={active ? g : 'var(--line)'} />;
            }),
          )}
          {name === 'meeting' && (
            <g>
              <circle cx="158" cy="128" r="18" fill="var(--surface)" stroke="var(--accent)" strokeWidth="4" />
              <path d="M158 118v11l7 5" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" fill="none" />
            </g>
          )}
        </g>
      );
    case 'recognition':
      return (
        <g>
          <path d="M98 56h44v26a22 22 0 0 1-44 0Z" fill={g} />
          <path d="M98 60H84a12 12 0 0 0 14 16M142 60h14a12 12 0 0 1-14 16" stroke="var(--accent-hover)" strokeWidth="4" fill="none" strokeLinecap="round" />
          <rect x="112" y="100" width="16" height="18" fill="var(--accent-hover)" />
          <rect x="96" y="118" width="48" height="12" rx="4" fill={g} />
          <path d="M120 64l3.5 7 7.5 1-5.5 5.3 1.3 7.4-6.8-3.6-6.8 3.6 1.3-7.4-5.5-5.3 7.5-1Z" fill="#fff" opacity="0.85" />
        </g>
      );
    case 'activity':
      return (
        <g>
          <rect x="62" y="50" width="116" height="80" rx="12" fill="var(--surface)" stroke="var(--line)" strokeWidth="2" />
          {[68, 90, 112].map((y, i) => (
            <g key={y}>
              <circle cx="82" cy={y} r={i === 0 ? 6 : 4} fill={i === 0 ? g : 'var(--line)'} />
              <rect x="96" y={y - 3} width={i === 0 ? 62 : 46} height="6" rx="3" fill={i === 0 ? soft : 'var(--line)'} />
            </g>
          ))}
          <circle cx="158" cy="126" r="18" fill="var(--surface)" stroke="var(--accent)" strokeWidth="4" />
          <path d="M158 116v11l7 5" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" fill="none" />
        </g>
      );
    case 'search':
      return (
        <g>
          <rect x="68" y="52" width="80" height="70" rx="10" fill="var(--surface)" stroke="var(--line)" strokeWidth="2" />
          {[66, 80, 94].map((y) => (
            <rect key={y} x="82" y={y} width={y === 94 ? 34 : 52} height="5" rx="2.5" fill="var(--line)" />
          ))}
          <circle cx="146" cy="104" r="28" fill="var(--surface)" stroke={g} strokeWidth="8" />
          <rect x="163" y="121" width="30" height="11" rx="5.5" transform="rotate(42 163 121)" fill="var(--accent-hover)" />
        </g>
      );
    default:
      return (
        <g>
          <circle cx="120" cy="90" r="40" fill={g} />
          <path d="M103 90l12 12 22-25" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="66" cy="66" r="5" fill="var(--accent)" opacity="0.5" />
          <circle cx="176" cy="74" r="6" fill="var(--accent)" opacity="0.4" />
          <path d="M172 118v12M166 124h12" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" opacity="0.5" />
        </g>
      );
  }
}
