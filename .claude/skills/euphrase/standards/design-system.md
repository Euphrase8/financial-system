# Design standard

The single source for visual rules. Skills refer here and do not repeat it.
Working token values are in `templates/frontend/src/index.css`.

## Two surfaces
Decide which one a screen is before designing it.

| Surface | Screens | Character |
| --- | --- | --- |
| Work | Tables, forms, dashboards, settings, admin | Calm and dense. Everything below applies in full |
| Brand | Sign-in and recovery, onboarding, landing and marketing pages | Expressive: imagery, depth, large type, choreographed motion. See Brand surface |

## Character
On work surfaces: flat, neutral, precise, productive. Hierarchy comes from alignment, weight and
spacing, not from color, boxes or shadows. Original work only: study references
for layout and behavior, never copy a brand.

## Tokens
| Token | Value |
| --- | --- |
| Font | Inter unless the brand differs; tabular numerals for figures |
| Text | 12 meta, 13-14 body and tables, 16 section title, 18-20 page title, 36 one leading figure per page |
| Weight | 400 body, 500 controls and labels, 600 titles |
| Spacing | 4px scale: 4, 8, 12, 16, 24, 32 |
| Radius | 4 small controls, 6 inputs and buttons, 8 dialogs |
| Border | 1px, neutral, low contrast |
| Shadow | None on page content; one soft level for floating layers |
| Icon | 16 in controls and tables, 18-20 in navigation, 1.5-1.75 stroke |
| Control height | 32 compact, 36 default, 44 touch |
| Accent | One brand color: primary action, active navigation, focus, links |
| Motion | Work: 120-200ms ease-out, only to explain a change. Brand: see `motion-design`. Both respect reduced motion |

Components use semantic names (`bg-surface`, `text-muted`, `border-line`), never
raw palette values. Dark mode changes token values, not component classes.

## Status
Colored text only: no background, border, pill, dot or icon. Use `StatusText`
everywhere. The label always carries the meaning; color only supports it.

| Tone | Color | Labels |
| --- | --- | --- |
| success | Green | Active, Paid, Successful, Completed, Approved |
| warning | Amber | Pending, Processing, Under Review |
| danger | Red | Failed, Rejected, Overdue |
| info | Blue | Registered, Submitted, In Progress |
| neutral | Gray | Draft, Inactive, Archived, Cancelled |

Status text meets 4.5:1 contrast, so amber is a dark amber on white.

## Empty areas
An empty table, list or panel shows one flat `EmptyState`: a small accent illustration, a short
title saying what is missing, an optional line of help, then the action that fills it. One
illustration only, drawn from the accent and neutral tokens so it reads in light, dark and every
accent; never a photograph or a decorative drawing anywhere else. Pick the art that matches the
data (people, document, calendar, search). Method in `loading-states`.

## Charts
Fills use `chart-1` to `chart-4` in order and `chart-quiet` for comparison, never status text
colors. Panels sit on a twelve-column grid split by hairlines. See `analytics-dashboards`.

## Text
- Short page titles. No description under a heading unless the task needs it.
- No welcome lines, slogans, filler, or text that repeats what is visible.
- Buttons are verbs: Save, Add customer, Export.
- Errors say what happened and what to do next.
- Keep warnings that prevent loss, and accessible labels.

## Brand surface
Same tokens, font, controls and contrast as the product, with more room to impress.

- One idea per screen: a photograph, an original illustration, a live product view or
  an animated scene. Never several competing.
- Display type 36-72, weight 600, tight tracking, short lines. Body stays 16.
- Depth from a dark brand panel, a scrim over a photograph, fine line work or a soft
  ambient light in the brand color. A scrim must keep text at 4.5:1.
- A short headline, one supporting line and a welcome are allowed. Claims must be true.
- Radius up to 24 and one wide soft shadow on a single hero container.
- Generous space: sections 96-160 apart on desktop, 64-96 on phones.
- Still never: emojis, invented customers or figures, stock template looks, rainbow
  gradients, gradient text, glass panels, blobs without meaning.

## Never on work surfaces
- Emojis; gradients; glass effects; heavy shadows; large radius
- Background containers behind ordinary icons
- Badges and pills for status; decorative numbers or labels; any illustration other than the one empty-state mark (see Empty areas)
- Cards as the default layout, or containers inside containers
- Fake charts, invented metrics, controls that do nothing
- Oversized dashboard headings and template-looking dashboards

Use a card only when one independent group truly needs its own boundary.
