/** Small icon movements that show what a control does. Pick by meaning, not looks. */
export type IconMotion = 'forward' | 'back' | 'down' | 'up' | 'turn' | 'tilt' | 'grow';

const base = 'transition-transform duration-200 ease-out motion-reduce:transition-none';

/** The control needs the class `group/control`. */
export const iconMotion: Record<IconMotion, string> = {
  /** Continue, send, open */
  forward: `${base} group-hover/control:translate-x-0.5`,
  /** Go back */
  back: `${base} group-hover/control:-translate-x-0.5`,
  /** Download, export */
  down: `${base} group-hover/control:translate-y-0.5`,
  /** Upload, import */
  up: `${base} group-hover/control:-translate-y-0.5`,
  /** Add, refresh, settings, close */
  turn: `${base} group-hover/control:rotate-90`,
  /** Delete, edit, notify */
  tilt: `${base} group-hover/control:-rotate-12`,
  /** Approve, save, favorite */
  grow: `${base} group-hover/control:scale-115`,
};
