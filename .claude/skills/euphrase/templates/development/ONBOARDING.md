# Onboarding questionnaire

Ask in groups of at most four, offer options, put the recommendation first, skip
what is already known or irrelevant. **R** marks the recommended default.

## A. Application
1. Name, and the problem it solves in one sentence?
2. Who uses it? Type: internal tool, enterprise system, SaaS, customer portal, marketplace, public site
3. Primary modules, and which comes first?
4. User roles?
5. One organization (**R** for internal tools) or many?
6. Approval workflows: none, single step, multi-step?
7. Existing systems to integrate with?

## B. Brand and layout
Always ask these for a new application, as tappable choices.

Group 1, the look:
1. Sidebar: classic, sections that open and fold to icons (**R**); rail, icons with a page list
   beside them, for many modules; floating, a dark brand panel, for customer products?
2. Theme: light (**R**), dark, both with a switch?
3. Density: compact (**R** for data-heavy), standard, spacious?
4. Sign-in page: split, showcase, card, minimal? See `auth-experience` for which fits.

Group 2, the brand:
1. Main color: from the logo (**R** when there is one), or one of blue, green, teal, orange, rose,
   violet, ink? Suggest the three that suit the product. Never settle on blue without asking.
2. Font: Inter (**R**) or the brand's font?
3. Motion: smooth and quiet (**R**), expressive on public pages, almost none?
4. Logo, screenshots or sites they like? What exactly: layout, density, behavior?

Group 3, the pages:
1. First page after sign-in: home with analytics (**R**), the main work list, the last page used?
2. Open a record: its own page (**R**), a side panel, a dialog?
3. Add and edit: dialog from the top for short forms and a page for long ones (**R**), always a page?
4. Tables: pages (**R**), or load more on scroll?

Group 4, the analytics, when the home page has them:
1. Which figure leads: sales or income (**R** for a business), work completed, money owed, other?
2. Which explain it? Choose up to three that the data can support.
3. Period people think in: 30 days (**R**), week, month, financial year?
4. What needs action each morning: overdue, low stock, approvals, other?

Group 5, buttons and inputs. Skip a question when no screen needs that input:
1. Main button: solid color (**R**), soft tint, or ink with the color kept for links and focus?
   Corners: gently rounded (**R**), sharp, round?
2. Long lists to choose from: dropdown with search (**R**), choose several with ticks, or a
   search on the server for thousands of records?
3. Dates and times: one day, a period with common choices, or date with time? 24-hour (**R**)
   or 12-hour clock, and week starting Monday (**R**) or Sunday?
4. Search on pages: icon that unfolds (**R** for busy toolbars), or always open (**R** when
   searching is the main task)?

Group 6, the work screens. Let them choose several. Skip for public sites:
1. Besides lists, how does work move: approvals queue, board by stage, calendar, none of these?
2. A record's page shows: activity history (**R**), comments (**R** when people share records),
   files, related records?
3. Administration: organization, users and invitations, roles and permissions, audit log (**R**
   all four for business systems), billing, integrations?
4. Notifications: bell with unread count (**R**), email too, none? What deserves one?

Group 7, forms, lists and documents. Let them choose several:
1. Long forms: step by step (**R** for rare, long tasks), or one page with sections (**R** for
   daily work)? Do any need item lines with totals, such as invoices or orders?
2. Table extras: filters (**R**), saved views, choose columns, import from CSV, export?
3. Documents to print or save as PDF: invoice, receipt, payslip, report, none? Paper size?
4. Money with decimals or whole amounts, and the usual country code for phones?

## C. Loading and feedback
Group 8, always ask:
1. Pages: skeleton (**R**), thin progress line, minimal spinner?
2. Submit: the button shows loading then done (**R**), a toast, or go to the record?
3. Delete: confirm then undo (**R**), confirm only?
4. Errors: beside the cause with retry (**R**), or toast?

Take the default unless the product needs otherwise:
- Tables: skeleton rows, then dimmed refresh
- Uploads and long jobs: measured progress, or background with a notification
- Empty states: short line with one action
- Optimistic updates: only safe, reversible toggles and board moves
- Lost connection: a line at the top while the page stays readable. Full offline work is a
  project of its own, so add it only when asked
- Not found, no access, error and maintenance pages: always included

## D. Data and functionality
1. Main records and how they relate?
2. Reports and the decisions they support?
3. What do people search and filter by daily?
4. Who may import and export, and how many rows at most?
5. Files: types, largest size, how long they are kept?
6. Beyond the bell and email: SMS, WhatsApp?
7. Which actions need history?

## E. Security and access
1. Sign-in: email and password, Google or Microsoft, single sign-on?
2. Accounts: invitation only (**R** for business systems), open registration?
3. MFA: administrators (**R**), everyone, optional?
4. Who sees what: organization, branch, department, own records? Who may approve, and up to
   what amount?
5. Sensitive data held? Legal or contract requirements?
6. Audit retention?

## F. Deployment and localization
1. Hosting: VPS with Docker (**R**), cloud provider, on premises?
2. Environments: development, staging, production (**R**)?
3. Domain?
4. Users and records in year one?
5. Backup: daily with 30 days kept (**R**)? Acceptable data loss and downtime?
6. Email and SMS providers?
7. Languages: English, Swahili, both?
8. Currency, time zone, date and number format?

Then present the summary and proposed direction, and ask for approval.
