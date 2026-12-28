/** Original placeholder artwork in the brand color. Replace it with the product's own. */
export function AccessIllustration() {
  return (
    <svg aria-hidden viewBox="0 0 440 320" fill="none" className="w-full max-w-md" strokeWidth={1.5}>
      <path d="M12 288h416" className="stroke-control" strokeLinecap="round" />
      <path d="M48 288V150a96 96 0 0 1 192 0v138" className="fill-accent" />
      <path d="M84 288V154a60 60 0 0 1 120 0v134" className="fill-surface stroke-accent" />
      <path d="M144 94v194" className="stroke-line" />
      <circle cx="156" cy="200" r="4" className="fill-ink" />
      <g className="animate-float">
        <rect x="196" y="44" width="208" height="148" rx="12" className="fill-surface stroke-ink" />
        <path d="M196 72h208" className="stroke-ink" />
        <path d="M212 58h.01M224 58h.01M236 58h.01" strokeWidth={5} strokeLinecap="round" className="stroke-ink" />
        <rect x="216" y="90" width="128" height="20" rx="5" className="stroke-control" />
        <rect x="216" y="120" width="128" height="20" rx="5" className="stroke-control" />
        <path d="M226 130h.01M236 130h.01M246 130h.01M256 130h.01" strokeWidth={4} strokeLinecap="round" className="stroke-ink" />
        <rect x="216" y="152" width="72" height="22" rx="5" className="fill-accent" />
      </g>
      <g className="animate-float [animation-delay:-3s]">
        <path
          d="M368 158l38 13v30c0 26-16 42-38 51-22-9-38-25-38-51v-30z"
          strokeLinejoin="round"
          className="fill-ink"
        />
        <path
          d="M352 204l11 11 21-24"
          pathLength={1}
          strokeDasharray={1}
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="animate-draw stroke-surface [animation-delay:700ms]"
        />
      </g>
    </svg>
  );
}
