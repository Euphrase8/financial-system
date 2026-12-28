/**
 * The look every field shares: a softly filled box that turns clear, with a ring in the brand color, while in use.
 * People who ask their device for more contrast get a dark border.
 */
export const fieldLook =
  'rounded-control border border-field-line bg-field text-base text-ink transition-[border-color,background-color,box-shadow] duration-150 outline-hidden placeholder:text-muted hover:border-control focus-visible:border-accent focus-visible:bg-surface focus-visible:shadow-field disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-danger aria-invalid:bg-danger/5 contrast-more:border-ink sm:text-sm';
