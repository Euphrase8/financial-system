import head from '@/assets/coin-head.jpg';
import tail from '@/assets/coin-tail.jpg';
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
const grooves = [-25, -23, -20.5, -17.5, -14, -10.5, -7, -3.5, 0, 3.5, 7, 10.5, 14, 17.5, 20.5, 23, 25];

const drop = (x: number) => FLAT * Math.sqrt(1 - (x / WIDE) ** 2);
/** The part of the coin's side between two distances from its middle. */
const side = (from: number, to: number) =>
  `M${from} ${drop(from) - THICK}V${drop(from)}A${WIDE} ${FLAT} 0 0 0 ${to} ${drop(to)}V${drop(to) - THICK}A${WIDE} ${FLAT} 0 0 1 ${from} ${drop(from) - THICK}Z`;

function Coin({ x, y, top = false }: { x: number; y: number; top?: boolean }) {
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
      {top && (
        <image
          href={tail}
          x={-50}
          y={-50}
          width={100}
          height={100}
          preserveAspectRatio="none"
          clipPath="circle(50%)"
          transform={`translate(0 ${-THICK}) scale(${WIDE / 50} ${FLAT / 50})`}
        />
      )}
    </g>
  );
}

/** Both sides of the 500 shilling coin, drawn for this app after the Bank of Tanzania's design. */
function TurningCoin() {
  return (
    <div className="absolute top-[2%] left-[29.5%] aspect-square w-[25%] animate-float perspective-midrange">
      <div className="relative size-full animate-flip-coin transform-3d">
        {[-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75].map((depth, index) => (
          <span
            key={depth}
            style={{ transform: `translateZ(${depth}cqw)` }}
            className={cn('absolute inset-0 rounded-full', index % 2 ? 'bg-coin' : 'bg-coin-edge')}
          />
        ))}
        <img src={head} alt="" className="absolute inset-0 size-full rounded-full backface-hidden [transform:translateZ(0.8cqw)]" />
        <img src={tail} alt="" className="absolute inset-0 size-full rounded-full backface-hidden [transform:rotateY(180deg)_translateZ(0.8cqw)]" />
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
                    <Coin x={x} y={FLOOR - FLAT - level * THICK} top={level === count - 1} />
                  </g>
                ))}
                {start !== undefined && (
                  <g className="animate-coin-visit" style={{ animationDelay: `${start}s` }}>
                    <Coin x={x} y={FLOOR - FLAT - count * THICK} top />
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
