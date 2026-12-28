# Analytics and dashboards

## When
A home page, a report, or any number that people compare or follow over time.

## Rules
- Every application opens on a home page with analytics, unless the profile says otherwise.
  Use `templates/frontend/src/features/dashboard/DashboardPage.tsx` with the product's own data.
- Order by question: the one figure that matters and its trend, the figures that explain it,
  where it comes from, then what needs action with links to the filtered list.
- One period control at the top changes everything. All panels come from one answer, so totals agree.
- Every figure is compared with the same length of time before it. Say which direction is good.
- Real data only. No source, no panel. Never fill a gap with sample numbers.
- The server applies the user's role and data scope before adding anything up.

## Grid
- `Dashboard` has twelve columns split by hairlines. No cards, shadows or gaps between boxes.
- Every row adds up to twelve: 8 + 4, 4 + 4 + 4, 6 + 6 or 12. Edges line up down the page.
- Panels in a row share one content height. Lists side by side share the 44px row.
- Titles, figures, axis labels and lists start on the same left edge inside a panel.
- The grid follows its own width, so it stays right when the sidebar folds. One column on phones.

## Choosing a chart
| Question | Use | Not |
| --- | --- | --- |
| How is it changing? | `TrendChart`, the period before in gray | Two scales on one chart |
| How much each period? | `ColumnChart`, up to three series | Stacks that hide the parts |
| Which is biggest? | `BarList`, sorted, one color | A color for each bar |
| How is the whole split? | `ShareBar`, up to four parts with values | Pies, donuts, gauges |
| One number | A figure with `Delta` and `Sparkline` | A chart with one bar |

## Drawing
- Colors `chart-1` to `chart-4` in order, `chart-quiet` for comparison. They were checked as a set
  for color blindness in both themes, so check again after a brand change. A series keeps its color.
- Never fill shapes with status text colors. Amber and red look the same to many people.
- 2px lines, bars up to 24px with a rounded end, light solid grid, an axis that starts at zero.
- Text is never the color of the data. A small key beside the name carries it.
- Crosshair and tooltip on every plot, arrow keys for the same, and a table view of exact numbers.
- Lines draw and bars grow once. Changing the period dims the old chart, never a blank flash.

## Workflow
1. Write the three questions this user asks each morning, and the decision behind each.
2. Pick the leading figure and up to three that explain it. Confirm the definitions.
3. Build one endpoint that returns the whole period and the one before it.
4. Compose the page from the template, then remove any panel that changes no decision.
5. Check at 360, 1024 and 1440 wide, in both themes, with zero, negative and very large values.

## Output
A home page that answers the morning questions, with working periods and links.

## Checklist
- [ ] Panel edges line up and every row adds up to twelve
- [ ] Totals agree between panels and match the source records
- [ ] Every chart has a name, a tooltip, keyboard use and a table
- [ ] Loading keeps its shape; empty and failed states say so
- [ ] A user with less access sees smaller totals, not an error

## Avoid
- A row of identical metric cards above a chart
- Two units on one chart, or an axis that hides zero under bars
- Charts for decoration, 3D, gauges and rainbow colors
