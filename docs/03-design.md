# Design, buttons and motion

Follow `standards/design-system.md` and `motion-design` in the euphrase skill. The parts below already exist in `frontend/src/components`; use them before writing new ones.

## Frame
| Width | Navigation |
| --- | --- |
| Phone and tablet | Bottom bar with Home, Activity, **Add**, Plan, Wealth. Safe-area space below. Statements and Settings open from Home |
| From 1024px | Sidebar of 240px with the same areas plus Statements and Settings, an Add button on top, content up to 1280px |

One set of pages serves both. On a computer, lists sit beside their detail; on a phone the detail opens in `SidePanel`, full screen.

## Buttons
- `Button` for actions and `ActionButton` for anything that waits for the server. The label slides to a loader, then to a drawn tick. The width never changes.
- One `primary` button per view. 44px high on phones, 36px on computers. It scales to 0.97 while pressed.
- Verbs only: Save, Record, Pay, Set aside, Export.
- The Add button is 56px, accent color, and opens the entry form in `SidePanel`.

## Motion
| Moment | Part | Time |
| --- | --- | --- |
| Press | built into `Button` | 150ms |
| Saved | `SuccessCheck` on the button | 250ms, tick held 0.7s |
| Entry form opens | `SidePanel` | 320ms in, 180ms out |
| New row in Activity | `use-row-motion` | 260ms |
| Page change | `animate-step` | 280ms |
| Purchase verdict | verdict, then figures, then the line draws, 70ms apart | under 900ms |
| Goal reached | `SuccessCheck` at 72px with one sentence | once |

Never animate a balance by counting up: people read these figures. Everything respects reduced motion.

## Money on screen
- Tabular numerals, `TZS 1,250,000`, no decimals unless there are cents.
- Income has a plus sign and expenses a minus. Color supports the sign and never replaces it.
- One leading figure per page, 36px. An eye button hides all amounts, for use in public.
- Amounts are typed with `MoneyInput`, 16px or larger so an iPhone does not zoom.

## States
Skeletons shaped like the content, `EmptyState` with the action that fills it, `ErrorState` with Try again. Form errors sit beside the field and the form keeps what was typed.
