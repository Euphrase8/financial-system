# Motion design

## When
Entrances, transitions, results, toasts and scroll effects.

## Choose
| Moment | Motion | Time |
| --- | --- | --- |
| Hover, press | Color, or 1px of movement | 120-160ms |
| Button result | Label slides to loading, then to a drawn tick, at a fixed width | 250ms, tick held 0.7-1.4s |
| Table rows | Slide to new place, new ones fade in | 260ms |
| Open menu | Fade with scale from 0.97, from its trigger | 160-220ms |
| Open dialog | Drops in from the top edge, leaves the same way | 320ms in, 160ms out |
| Step or route change | Fade with 8-12px of travel | 240-320ms |
| Error on submit | Message fades in; at most one short shake | 300ms |
| Success | Ring draws, then tick draws | 600-800ms |
| Toast | Slides from its edge, icon draws, swipe to dismiss | 300ms in, 200ms out |
| Section on scroll | Fade with 24px rise, once, 60-80ms between siblings | 600-800ms |
| Ambient scene | Slow loop, low contrast, paused when hidden | 12-40s |

## Rules
- Animate only `transform`, `opacity`, `clip-path` and stroke offset.
- Enter with `--ease-out-expo`, leave faster than entering, never `ease-in` on entrances.
- Work surfaces use every row down to Toast. Scroll and ambient motion belong to brand surfaces.
- Content exists without motion: first-screen content never waits for a scroll effect, and
  nothing stays hidden if a script or observer fails.
- Reduced motion removes movement and shows the final state. It never removes information.
- Anything moving by itself for over five seconds can be paused, or is purely decorative,
  faint and stopped by reduced motion.
- Prefer CSS and `animation-timeline`. Add the `motion` package only for shared layout,
  gestures or exit choreography that CSS cannot do.
- Confirm a result once: on the button, or in a toast when it lands elsewhere or offers undo.
- Toasts: one `Toaster` at the top center, clear of page actions, short past-tense text, 4 seconds, longer with an action. Errors that
  need a decision stay on the page instead.

## Workflow
1. Name the purpose: explain, confirm, guide or set the mood. No purpose, no motion.
2. Use the parts in `templates/frontend/src/components/motion` and `toast.tsx` before writing new.
3. Build the still version first, then add motion.
4. Watch it at normal speed ten times. If it feels slow, cut it.
5. Check interruption, fast repeat, reduced motion, a slow phone profile and background tabs.

## Output
Motion that is smooth at 60fps, with a correct still version.

## Checklist
- [ ] No layout shift and no animated width, height, top or left
- [ ] Input works during every animation
- [ ] Success is announced to assistive technology, not only drawn
- [ ] Page is complete with reduced motion and when printed

## Avoid
- Scroll hijacking, long preloaders and animation that replays on every scroll
- The same fade on every element
- Confetti, bouncing icons and endless pulsing
