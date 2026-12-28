import { cn } from '@/lib/cn';

export type SystemKind = 'not-found' | 'no-access' | 'offline' | 'error' | 'maintenance';

/** Line drawings that draw themselves once. Decorative: the heading says the same in words. */
export function SystemScene({ kind, className }: { kind: SystemKind; className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 320 260"
      fill="none"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('stroke-ink', className)}
    >
      <Ground />
      {scenes[kind]}
    </svg>
  );
}

function Line({ d, delay = 0, className }: { d: string; delay?: number; className?: string }) {
  return (
    <path
      d={d}
      pathLength={1}
      strokeDasharray={1}
      style={{ animationDelay: `${delay}ms` }}
      className={cn('animate-trace', className)}
    />
  );
}

const Ground = () => <Line d="M20 222h280" className="stroke-line" />;

const scenes = {
  // A road that stops at a signpost with nothing on it.
  'not-found': (
    <>
      <Line d="M92 222c20-34 44-44 44-70s-34-30-34-52 22-32 44-36" delay={100} className="stroke-control" />
      <path d="M150 63c14-3 26-6 34-14" strokeDasharray="2 9" className="animate-fade-in stroke-control [animation-delay:800ms]" />
      <Line d="M214 222V104" delay={250} />
      <Line d="M176 108h66l14 16-14 16h-66z" delay={400} />
      <Line d="M196 124h28" delay={800} className="stroke-accent" />
      <Line d="M204 222h20" delay={300} />
      <g className="animate-float">
        <Line d="M98 168a13 13 0 1 1 26 0c0 10-13 24-13 24s-13-14-13-24z" delay={600} className="fill-canvas stroke-accent" />
        <circle cx="111" cy="168" r="4" className="animate-fade-in fill-accent stroke-none [animation-delay:1000ms]" />
      </g>
    </>
  ),
  // A closed door with a lock, and light under it.
  'no-access': (
    <>
      <Line d="M108 222V62a10 10 0 0 1 10-10h84a10 10 0 0 1 10 10v160" delay={100} />
      <Line d="M122 222V74a6 6 0 0 1 6-6h64a6 6 0 0 1 6 6v148" delay={250} className="stroke-control" />
      <Line d="M136 88h48v36h-48z" delay={500} className="stroke-control" />
      <Line d="M151 160v-9a9 9 0 0 1 18 0v9" delay={700} className="stroke-accent" />
      <Line d="M145 160h30v24h-30z" delay={600} className="fill-canvas stroke-accent" />
      <Line d="M160 169v6" delay={1000} className="stroke-accent" />
      <Line d="M130 222h60" delay={900} className="stroke-accent" />
    </>
  ),
  // A plug that has left its socket.
  offline: (
    <>
      <Line d="M20 182c36 0 34-52 70-52h26" delay={100} />
      <Line d="M116 108h22a14 14 0 0 1 14 14v16a14 14 0 0 1-14 14h-22z" delay={300} />
      <Line d="M152 121h14M152 139h14" delay={500} />
      <g className="animate-float">
        <Line d="M208 108h-16a6 6 0 0 0-6 6v32a6 6 0 0 0 6 6h16z" delay={400} className="stroke-accent" />
        <Line d="M208 130h24c34 0 32 52 68 52" delay={550} className="stroke-accent" />
      </g>
      <Line d="M176 92l-4-14M188 88l6-13M164 98l-12-9" delay={900} className="stroke-control" />
    </>
  ),
  // A server rack with one unit that answers differently.
  error: (
    <>
      <Line d="M98 62h124v44H98z" delay={100} />
      <Line d="M98 114h124v44H98z" delay={250} className="stroke-accent" />
      <Line d="M98 166h124v44H98z" delay={400} />
      <Line d="M116 222v-12M204 222v-12" delay={500} />
      <Line d="M114 84h36M114 188h36" delay={600} className="stroke-control" />
      <Line d="M114 136h16l7-10 10 20 8-14 5 4h44" delay={700} className="stroke-accent" />
      <circle cx="204" cy="84" r="3" className="animate-fade-in fill-control stroke-none" />
      <circle cx="204" cy="188" r="3" className="animate-fade-in fill-control stroke-none" />
    </>
  ),
  // Two gears at work.
  maintenance: (
    <>
      <g className="origin-center animate-[spin_16s_linear_infinite] [transform-box:fill-box]">
        <circle cx="134" cy="132" r="38" />
        <circle cx="134" cy="132" r="14" className="stroke-control" />
        <path d="M134 82v12M134 170v12M84 132h12M172 132h12M98.6 96.6l8.5 8.5M160.9 158.9l8.5 8.5M98.6 167.4l8.5-8.5M160.9 105.1l8.5-8.5" />
      </g>
      <g className="origin-center animate-[spin_10s_linear_infinite_reverse] stroke-accent [transform-box:fill-box]">
        <circle cx="212" cy="172" r="22" />
        <circle cx="212" cy="172" r="7" />
        <path d="M212 140v10M212 194v10M180 172h10M234 172h10M189.4 149.4l7 7M227.6 187.6l7 7M189.4 194.6l7-7M227.6 156.4l7-7" />
      </g>
    </>
  ),
} satisfies Record<SystemKind, unknown>;
