# Project onboarding

## When
A new application. Not for fixes or features in a project that already has a profile.

## Rules
- Ask in groups of at most four questions, each with selectable options and the
  recommended one first. Use the platform's question tool when it has one.
- Never ask what the request, repository or profile already answers.
- Always ask the design choices in B and C, however small the application. Skip other sections
  that do not matter at this size.
- Begin with one question: choose the design step by step, or use the recommended set.
- Questions that allow several answers use multiple choice. Build only what was chosen.
- Offer to open the gallery with `design-preview` before the look, layout and input questions.
- "You decide" means take the recommended default and record it as a default.
- Write no application code until the direction is approved.

## Workflow
1. Read the request and any files supplied. List what is already known.
2. Work through `templates/development/ONBOARDING.md`, section by section.
3. Ask for original logo and brand files. Without a brand, offer two or three
   directions that follow `standards/design-system.md`, each with an accent color
   that passes contrast.
4. Write answers to `PROJECT_PROFILE.md` from `templates/development/PROJECT_PROFILE.md`.
   Mark each as confirmed or default.
5. Present on one screen: requirements, stack, design direction, modules and
   architecture, security and performance needs, phases.
6. Ask for approval. Then load `project-planning`.

## Output
Approved `PROJECT_PROFILE.md` and a one-screen summary.

## Checklist
- [ ] Users, modules, roles and tenancy are known
- [ ] Sidebar, theme, density, color, sign-in layout and motion are decided
- [ ] The home page's leading figure, supporting figures and period are known
- [ ] Work views, record tabs, administration sections, table extras and documents are chosen
- [ ] Loading, success, error and empty behavior is chosen
- [ ] Currency, time zone, languages and formats are set
- [ ] Defaults are labelled as defaults
- [ ] Direction was explicitly approved

## Avoid
- One long wall of questions, or technical questions without a recommendation
- Treating silence as approval
