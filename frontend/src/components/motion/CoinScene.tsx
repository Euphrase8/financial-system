import { cn } from '@/lib/cn';

/** Coins in each stack: money runs down through the month, then income lifts it. */
const stacks = [9, 7, 4, 3, 11, 13];
/** Stacks whose top coin comes and goes, with the seconds each starts apart. */
const moving = new Map([
  [1, -1],
  [3, -7],
  [5, -4],
]);

const FLOOR = 196;
const THICK = 9;
const WIDE = 27;
const FLAT = 8;
const grooves = [-23, -18, -12, -6, 0, 6, 12, 18, 23];

const drop = (x: number) => FLAT * Math.sqrt(1 - (x / WIDE) ** 2);
/** The part of the coin's side between two distances from its middle. */
const side = (from: number, to: number) =>
  `M${from} ${drop(from) - THICK}V${drop(from)}A${WIDE} ${FLAT} 0 0 0 ${to} ${drop(to)}V${drop(to) - THICK}A${WIDE} ${FLAT} 0 0 1 ${from} ${drop(from) - THICK}Z`;

function Coin({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={`M${-WIDE} ${-THICK}V0A${WIDE} ${FLAT} 0 0 0 ${WIDE} 0V${-THICK}Z`} className="fill-coin-edge stroke-coin-line" strokeWidth={0.75} />
      {grooves.map((at) => (
        <path key={at} d={`M${at} ${drop(at) - THICK + 1.5}V${drop(at) - 1}`} className="stroke-coin-line/60" strokeWidth={0.75} />
      ))}
      {/* Light from the left makes the stack round. */}
      <path d={side(-21, -10)} className="fill-coin-light/45" />
      <path d={side(9, WIDE)} className="fill-coin-line/35" />
      <ellipse cy={-THICK} rx={WIDE} ry={FLAT} className="fill-coin stroke-coin-line" strokeWidth={0.75} />
      <ellipse cy={-THICK} rx={WIDE - 6} ry={FLAT - 2.2} className="stroke-coin-light" />
    </g>
  );
}

function CoinFace({ back = false }: { back?: boolean }) {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      className={cn('absolute inset-0 size-full backface-hidden', back ? '[transform:rotateY(180deg)_translateZ(0.9cqw)]' : '[transform:translateZ(0.9cqw)]')}
    >
      <circle cx="50" cy="50" r="49" className="fill-coin stroke-coin-line" />
      <circle cx="50" cy="50" r="44" className="stroke-coin-edge" strokeWidth={3} strokeDasharray="1.2 3.4" />
      <circle cx="50" cy="50" r="38" className="fill-coin-edge/25 stroke-coin-light" strokeWidth={1.5} />
      <path d="M31 61l14-14 10 9 17-21M59 35h13v13" className="stroke-coin-line" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M17 37A35 35 0 0 1 37 17" className="stroke-coin-light" strokeWidth={3} strokeLinecap="round" />
    </svg>
  );
}

/** A coin with real thickness: plain discs between two engraved faces. */
function TurningCoin() {
  return (
    <div className="absolute top-[6%] left-[31.5%] aspect-square w-[21%] animate-float perspective-midrange">
      <div className="relative size-full animate-spin-coin transform-3d">
        {[-0.7, -0.35, 0, 0.35, 0.7].map((depth) => (
          <span key={depth} style={{ transform: `translateZ(${depth}cqw)` }} className="absolute inset-0 rounded-full bg-coin-edge" />
        ))}
        <CoinFace />
        <CoinFace back />
      </div>
    </div>
  );
}

/** Original artwork: coins arriving and leaving, as money does. Needs a parent with a height; it stands on the bottom edge. */
export function CoinScene({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('pointer-events-none flex items-end justify-center [container-type:size]', className)}>
      <div className="@container relative aspect-[2/1] w-[min(100cqw,200cqh)] shrink-0">
        <svg viewBox="0 0 400 200" fill="none" className="absolute inset-0 size-full overflow-visible">
          {stacks.map((count, stack) => {
            const x = 40 + stack * 64;
            const start = moving.get(stack);
            return (
              <g key={x}>
                {Array.from({ length: count }, (_, level) => (
                  <g key={level} className="animate-coin-land" style={{ animationDelay: `${stack * 90 + level * 45}ms` }}>
                    <Coin x={x} y={FLOOR - FLAT - level * THICK} />
                  </g>
                ))}
                {start !== undefined && (
                  <g className="animate-coin-visit" style={{ animationDelay: `${start}s` }}>
                    <Coin x={x} y={FLOOR - FLAT - count * THICK} />
                  </g>
                )}
              </g>
            );
          })}
        </svg>
        <TurningCoin />
      </div>
    </div>
  );
}
