# Spec: Accountable

This spec describes Accountable as it stands today: what it does, how it looks and how it's built. It's the reference for every change. A change is proposed in its own folder under `docs/changes/` and, once it's built, this spec is updated to match. The stack comes from `docs/TECH_STACK.md` and the look comes from the brand skill (`.claude/skills/brand`).

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It feels sharp, modern and professional, and is a pleasure to use.

### Users and systems

- One salesperson, using Accountable on their own computer every day. The rest of the sales team joins later.
- No other systems are involved.

### Five sections

- **Dashboard**, the landing page: how sales are going at a glance. Deals won and revenue won month by month, the open pipeline and its expected revenue (each deal's value times its probability of close), a sales funnel showing how much value reaches each stage, recent activity, and the follow-ups that are coming up or overdue.
- **Organizations**: the companies we do business with. Open one to see its contacts and deals.
- **Contacts**: the people we deal with, including leads and customers, with a filter by status. Open one to see their organization and a timeline of everything that has happened with them.
- **Deals**: the potential sales, with each one's stage, value and close date. Open one to see its details and its timeline. A deal still open after its expected close date stands out, in the table and on its pipeline card.
- **Pipeline**: the deals as cards on a board, one column per stage, including Won and Lost, so dragging a card to Won or Lost closes the deal.

### Four kinds of record

- **Organization**: a company we do business with. An organization has many contacts and many deals.
- **Contact**: a person we deal with, with a status (lead, qualified or customer). A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal**: a potential sale, with an organization, an optional main contact, a stage (New, Qualified, Proposal, Negotiation, Won or Lost), a value in US dollars, a probability of close and an expected or actual close date.
- **Activity**: something that happened, or needs to happen, with a contact or deal: a note, call or email, optionally with a follow-up date. Changes of stage are recorded as activities too.

### Constraints

- The technology in `docs/TECH_STACK.md`.
- It runs locally with one documented command that works on Mac, Linux and Windows, and needs no internet connection to use.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the data to the sample data, to start again from scratch.
- Light mode by default, with a dark mode the salesperson can switch to (Decision 17). Designed for a laptop or desktop screen. The brand guidelines take priority over any general design guidance.

### Not in the product yet

Sign-in, user accounts or several users; a record of who did what; access from beyond the computer it runs on; a layout for phones; following the computer's own dark mode setting; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Decisions

Settled questions that the requirements below rely on. They're numbered so the requirements can refer to them.

1. **Fonts work offline.** The brand fonts come from Google Fonts, but the app must work offline, so the same fonts are bundled with the app using the `@fontsource` npm packages and nothing loads from the internet.
2. **Six stages, five brand colors.** The brand gives five colors in a fixed order (Sea Green, Marigold, Coral, Cerulean, Raspberry), and there are six stages. Raspberry is also the brand's alert color. So the four open stages use Sea Green, Marigold, Coral and Cerulean in that order, Won uses a deep Sea Green, Lost uses a muted grey (Midnight at 35% in light mode, Sea Mist at 35% in dark), and Raspberry is kept for "late" and "overdue" only.
3. **Bright colors as text.** Sea Green, Marigold and Coral are too bright for small text on light backgrounds, so each has a darker text shade (see [Colors](#colors)). Midnight text is the default. Dark mode works the other way round: each brand color has a lighter text shade, and Sea Mist text is the default.
4. **Activities left behind by a delete.** Every activity stores a copy of its deal's or contact's name when it's written, so an orphaned entry still reads "Acme renewal (deleted): Moved from Proposal to Negotiation". An orphaned follow-up that isn't done stays in the dashboard's follow-up list, where it can be marked done or deleted.
5. **Moving a won or lost deal back to an open stage.** Its close date stays as the day it closed, so the deal immediately shows as late. That's true, since the deal is past its date. The deal's page shows the late flag next to the close date so it's clear what to edit.
6. **The sales funnel uses history.** How much value reaches each stage depends on which stages a deal has passed through, which its current stage doesn't say. A deal counts at every stage up to the furthest one it ever reached, worked out from its current stage and its stage-change entries. Counting this way, a later stage never shows more value than an earlier one, even when a deal skipped a stage. The sample data includes stage-change history for every deal past New.
7. **First-time setup.** Node.js, `uv`, Google Chrome (for the tests) and gitleaks (for `npm run check`) must already be installed. The first run takes two commands (`npm install`, then `npm run dev`), and every run after takes one. `uv` installs Python 3.12 and the backend packages by itself on first run. `docs/STATUS.md` lists the prerequisites and the commands.
8. **Editing a deal's stage and probability at the same time.** What was typed wins. The stage's usual probability is only applied when the stage changes and the probability doesn't.
9. **A contact's timeline** shows the activities logged on the contact, plus activities logged on deals where they're the main contact. Each deal entry is labelled with the deal's name.
10. **The deal's main contact** doesn't have to belong to the deal's organization. The contact picker lists the chosen organization's contacts first, then everyone else, and doesn't block a mismatch.
11. **Dates and time zones.** Everything uses the computer's local time. Close dates and follow-up dates are calendar dates with no time. A deal is late when it is still open and its close date is before today. A follow-up is overdue when it's not done and its date is before today, and upcoming when its date is today or in the next 7 days.
12. **The end-to-end tests need Google Chrome installed,** as `TECH_STACK.md` asks. It only matters to whoever runs `npm test`, not to the salesperson.
13. **Serif only for accents.** The brand keeps Instrument Serif for accents and uses Instrument Sans for headings. The dashboard greeting is in large serif, since it's an accent line and not a heading. Every page title, including Pipeline, uses Instrument Sans semibold.
14. **The Won and Lost columns show every closed deal,** in the order they were dropped. A "last 90 days" filter can come once real use shows it's needed.
15. **One search box, in the top bar.** It filters whatever list is on screen (Organizations, Contacts, Deals or the Pipeline board), with a placeholder that says what it searches ("Search contacts"). It's hidden on the dashboard and on record pages. There's no search across everything.
16. **The current month in the revenue chart** is drawn as a dashed segment labelled "Dec so far", so a month that has only just started doesn't look like a crash in revenue.
17. **Dark mode is a choice, remembered in the browser.** Light mode is the default. A toggle in the top bar switches to dark mode and back (R2.6). The choice is kept in the browser's local storage, not in the database, since it's a display setting rather than business data. It's still there after a reload and a restart, `npm run seed` doesn't reset it, and another browser starts in light mode. It's read before the page first draws, so a reload never flashes light mode. The app doesn't follow the computer's own dark mode setting.
18. **Three brand pairs stay as they are in dark mode.** White on Cerulean (the Negotiation pill, 3.96:1), white on Raspberry (Late badges, 3.62:1) and white on the Won green (3.15:1) fall short of 4.5:1 for small text. The brand sets these pairs, so they're the same in both modes and a stage looks the same in each. They pass the 3:1 level for large text. Changing them is a decision for the brand. All other text meets 4.5:1 in both modes.

## Requirements

Numbered so plans, tests and reviews can refer to them.

### R1. Running the app

- **R1.1** `npm run dev` starts the backend and the frontend together and prints the address to open. Opening it lands on the dashboard.
- **R1.2** `npm run seed` replaces all data with fresh sample data and says it has done so.
- **R1.3** `npm test` runs the frontend, backend and end-to-end tests and fails if any test fails, or if the frontend's or the backend's unit test coverage is under 80%. The tests use their own database file and never touch the real one.
- **R1.4** The app works with no internet connection, including fonts and icons.
- **R1.5** All data lives in one SQLite file. Every change is saved straight away and is still there after a browser refresh and after a restart.
- **R1.6** The commands work the same on Mac, Linux and Windows.
- **R1.7** `npm run check` runs every code check and fails if any of them fails: Prettier, ESLint and tsc for the frontend, ruff format, ruff check and ty for the backend, gitleaks across the repo, then `npm test`. `npm run check:quick` runs the same checks without the end-to-end tests, and `npm run format` fixes the formatting. See [Checks](#checks).

### R2. Layout and navigation

- **R2.1** A floating top bar holds the product name with its serif tagline, then five links: Dashboard, Organizations, Contacts, Deals and Pipeline. The current page is shown as a filled pill: Midnight with white text in light mode, Sea Mist with Midnight text in dark mode. The search box for the current list sits at the right end of the bar (Decision 15), followed by the light and dark mode toggle (R2.6).
- **R2.2** Each page has a title and its main action (for example, "Add deal") at the top right, under the top bar.
- **R2.3** Every record page has a link back to its list, and every linked record shown is a link to that record's page.
- **R2.4** Each page has its own address, so refresh, back, forward and bookmarks work. Unknown addresses show a "Page not found" screen with a link to the dashboard.
- **R2.5** The layout is designed for screens 1280px wide and up, and still works down to 1024px. Phones are out of scope.
- **R2.6** The last item in the top bar, on every page including "Page not found", is a button that switches between light and dark mode (Decision 17). It shows a moon in light mode and a sun in dark mode. Its tooltip and its accessible name say what it does: "Switch to dark mode" or "Switch to light mode". It works with the mouse and the keyboard. Everything on screen switches at once, without a reload, including charts, dialogs, tooltips and toasts.

### R3. Tables (Organizations, Contacts, Deals)

- **R3.1** The top-bar search box filters rows as you type, matching any visible text column and ignoring case.
- **R3.2** Clicking a column heading sorts by it, clicking again reverses the order, and an arrow shows the current sort. Money, numbers and dates sort by value, not as text. Numbers sort largest first on the first click and smallest first on the second.
- **R3.3** Each row has Edit and Delete actions. Clicking anywhere else on the row opens the record's page.
- **R3.4** An "Add" button opens a form to create a record. After it's saved, the table shows the new row and a short confirmation appears.
- **R3.5** When nothing matches the search, the table says so and offers to clear the search. When a table has no records at all, it offers to add the first one.
- **R3.6** Columns:
  - **Organizations:** Name, Industry, Website, Contacts (count), Open deals (count), Open pipeline (US$).
  - **Contacts:** Name, Status, Organization, Job title, Email, Phone. A status filter (All, Lead, Qualified, Customer) shows a count on each option.
  - **Deals:** Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date. A late deal's row shows a "Late" badge by its close date. The table opens sorted by stage, so open deals come first.

### R4. Forms and validation

- **R4.1** Forms open in a dialog over the page and are used both to add and to edit. Opening one puts the cursor in its first field, or in the description for an activity.
- **R4.2** Required: the name of an organization, a contact and a deal, and the organization of a deal being added or edited. Also an activity's type, description and date, and its contact or deal (at least one).
- **R4.3** Emails must look like emails. A website must look like a web address, with `https://` added if it's left off. A value must be zero or more, and an empty value means US$0. A probability must be a whole number from 0 to 100.
- **R4.4** Errors show under the field in plain words, such as "Enter an email like name@company.com". The form can't be saved until they're fixed. The backend runs the same checks and its errors show the same way.
- **R4.5** Pressing Escape or Cancel closes the form without saving. If anything was changed, it asks first.
- **R4.6** Pickers (organization, contact, deal, stage, status, type) use the browser's own select.

### R5. Deleting

- **R5.1** Delete always asks first, in a dialog that names the record and says what happens to what's linked to it, with real counts. For example: "Delete Acme Corp? Its 4 contacts and 3 deals will be kept but no longer linked to an organization." Nothing is deleted except the record itself.
- **R5.2** Deleting an organization unlinks its contacts and deals. Those deals show "No organization", and their edit form asks for an organization before it can be saved. Their stage can still be changed from the board, the stage stepper and the Mark won and Mark lost buttons.
- **R5.3** Deleting a contact unlinks its activities and any deal it's the main contact of.
- **R5.4** Deleting a deal unlinks its activities, including its stage-change entries.
- **R5.5** Unlinked activities keep the name they were written against, shown as "Name (deleted)" (Decision 4). They still show in the dashboard's recent activity.

### R6. Organizations

- **R6.1** Fields: name, website, industry, notes.
- **R6.2** An organization's page shows its details and figures (open deals, open pipeline, revenue won), its contacts, and its deals with stage and value. It has buttons to add a contact or deal already linked to it.

### R7. Contacts

- **R7.1** Fields: name, email, phone, job title, organization (optional), status (lead, qualified or customer). New contacts start as leads.
- **R7.2** A contact's page shows their details, their organization, their deals, and their timeline (Decision 9). It has a "Log activity" button.

### R8. Deals

- **R8.1** Fields: name, organization (required on save), main contact (optional), stage, value in US$, probability (%), close date.
- **R8.2** The usual probabilities are New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100% and Lost 0%. A new deal starts at its stage's usual probability. When the stage changes, by drag or by form, the probability becomes the new stage's usual one, unless it was typed in the same edit (Decision 8). A probability set by hand is kept until the stage next changes.
- **R8.3** Moving a deal to Won or Lost sets its close date to today. It can be edited afterwards, and moving the deal back to an open stage keeps it. A deal added straight into Won or Lost closes today, unless a close date is given.
- **R8.4** Every change of stage, from any screen, writes a stage-change entry ("Moved from Proposal to Negotiation") to the deal's timeline and the dashboard's recent activity. Changing other fields doesn't.
- **R8.5** A deal is late when its stage is open and its close date is before today. Late deals show a Raspberry "Late" badge in the table, on the deal's page and on their pipeline card.
- **R8.6** Expected revenue of a deal = value × probability. It is only counted for open deals.
- **R8.7** A deal's page shows its details, a stage stepper, its organization and main contact, and its timeline. It has buttons to log an activity and to mark the deal Won or Lost.

### R9. Pipeline

- **R9.1** Six columns in stage order: New, Qualified, Proposal, Negotiation, Won and Lost.
- **R9.2** Each card shows the deal's name and organization. Beside them is a probability ring in the stage color, with the percentage in the middle. Below are the value and the close date with a calendar icon, with the year when it isn't this year. A late deal also shows "Late · was due 4 Dec". Clicking a card, or pressing Enter on it, opens the deal.
- **R9.3** Cards can be dragged to any position in any column, with the mouse or the keyboard (Space to pick up, the arrow keys to move, Space to drop, Escape to cancel). A card stays exactly where it's dropped, after a refresh and after a restart.
- **R9.4** Dropping a card in another column changes the deal's stage. That applies R8.2 to R8.4, so the probability changes, Won and Lost set the close date, and a stage-change entry is written.
- **R9.5** Three figure tiles at the top right of the page show the open pipeline value, the expected revenue of open deals, and how many deals are running late. Each column header shows its deal count, and under it the column's total value, plus its expected revenue for the four open stages. All of these update the moment a card is dropped, before the server replies. If the server rejects the move, the card goes back and an error message appears.
- **R9.6** Each column ends with a "New deal" button, after its last card, that opens the deal form with that stage already chosen. An "Add deal" button beside the figure tiles opens it at New.
- **R9.7** The top-bar search hides the cards that don't match. Column figures still count every deal, and the column header says "2 of 3 shown" while a search is active.

### R10. Activities and follow-ups

- **R10.1** Fields: type (note, call or email), contact and/or deal, description, date and time it happened (defaults to now), an optional follow-up date, and a done flag.
- **R10.2** An activity is logged from a contact's or deal's page, already linked to that record. When logged from a deal, the deal's main contact is filled in too and can be cleared. The dashboard's "Log activity" button opens the same form with empty contact and deal pickers, at least one of which must be chosen.
- **R10.3** Timelines show the newest first, each entry with an icon for its type, its description, when it happened, and a follow-up chip if it has one ("Follow up 12 Dec", "Overdue", "Done").
- **R10.4** Activities can be edited and deleted (with a confirmation) from any timeline. Stage-change entries are written by the app and can't be edited or deleted.
- **R10.5** A follow-up that isn't done shows on the dashboard as a task until it's marked done. It can be marked done from the dashboard or a timeline with one click.

### R11. Dashboard

Every figure is worked out from the current data each time the dashboard loads, so a deal marked won or a new follow-up shows straight away.

- **R11.0** **Greeting**: a large serif line that changes with the data, such as "Good morning. *Three follow-ups* are overdue." or "Good afternoon. *Nothing* is overdue." The date sits under it and the "Log activity" button to the right.
- **R11.1** **Headline figures**, as four tiles, each with a small icon:
  - Revenue won this month, as a Midnight tile in both modes, the only tile that isn't the panel color, with "December so far" and the number of deals won this month.
  - Open pipeline value and number of open deals.
  - Expected revenue from open deals.
  - Revenue won in the last 12 months, with the number of deals won and the win rate.
- **R11.2** **Revenue won, month by month** as a smooth line chart with a soft fill for the last 12 months, by close date of Won deals. The current month is dashed, with its "so far" label below its point (Decision 16). Month labels are in Instrument Sans.
- **R11.3** **Won and lost** as a bar chart of deals won and lost per month, side by side, for the last 6 months. It's a narrow tile, and 6 months keeps the bars readable. The bars fill the panel, with square legend markers.
- **R11.4** **Open pipeline** as a donut of value by open stage, with the open total and the deal count in the middle. A legend lists each stage's deal count, probability, value and expected revenue.
- **R11.5** **Sales funnel** as vertical bars, New through Won. Each bar shows the value that reached that stage, with the share kept from the stage before it underneath, such as "78% kept" (Decision 6).
- **R11.6** **Follow-ups**: overdue ones first, oldest first, each with a Raspberry date tile. Then upcoming ones in the next 7 days, with date tiles in the panel color. Each shows what it's about, the organization, and a checkbox that marks it done. The panel shows up to 5 and scrolls for more.
- **R11.7** **Recent activity**: the 6 newest activities and stage changes, as cards in a 3 × 2 grid. Each card shows the type with its icon, when it happened, the text, and a link to the record.
- Hovering on any chart shows exact figures, and so does focusing a funnel stage with the keyboard. Clicking a stage in the donut opens the Pipeline page.

### R12. Sample data

- **R12.1** It's created automatically when the database file is new, and again by `npm run seed`.
- **R12.2** About 12 organizations across at least 6 industries, 40 contacts at every status, 30 deals at every stage and 80 activities, spread over the past 12 months. That includes deals won and lost in most of those months, open deals closing over the next 3 months, at least 3 late deals, at least 3 overdue follow-ups and at least 3 due in the next 7 days.
- **R12.3** Every date is worked out from the day the seed runs, so the charts, the late deals and the upcoming and overdue follow-ups always look right.
- **R12.4** Names and companies are made up but realistic, with no real companies. The data is the same every run apart from the dates, using a fixed random seed, so tests can rely on it.
- **R12.5** Deals past New carry stage-change history that matches their current stage.
- **R12.6** The Won and Lost columns start with the most recently closed deals on top.

## Acceptance criteria

Each has its own end-to-end test file in `e2e/` (`sc1-…` to `sc7-…`, and `sc9-…`). Criterion 8 is checked by hand.

1. Someone non-technical can start Accountable with the documented command (after the one-time install, Decision 7), open it in a browser and land on the dashboard, with sample data on every screen.
2. Organizations, contacts (leads, qualified contacts and customers) and deals can each be added, found by searching, sorted, edited and deleted from their tables, and every change is still there after a refresh and after a restart. Deleting asks first. The reset command brings back the sample data. Deleting unlinks the linked records rather than deleting them, and forms reject invalid input with clear messages.
3. Contacts can be filtered by status, and each record's page shows the records it's linked to.
4. Dragging a deal to another column on the pipeline changes its stage and its probability of close, and the deals list shows both. Dragging to Won or Lost sets its close date to today. A card dropped anywhere in a column, including higher or lower in its own column, stays there after a refresh. The board's and the columns' totals and expected revenue change as soon as the card moves. A deal added in a column starts at that stage, and late deals stand out.
5. An activity or follow-up logged on a contact or deal appears in its timeline, newest first, and so does an entry for each change of stage. Follow-ups show on the dashboard as upcoming or overdue until they're marked done.
6. The dashboard's figures match the data, and they reflect a deal marked won or a new follow-up.
7. Every screen is sharp, modern and professional, and follows the brand. The dashboard is visually stunning, with a line chart, a bar chart and a visual of the pipeline.
8. Someone has used it end to end in a real browser, the way a salesperson would: every section and every action above, each screen checked by eye in light and dark mode, with no errors in the browser's console. Passing tests is necessary, but it isn't enough.
9. Accountable opens in light mode. The toggle in the top bar switches every screen to dark mode and back, and the choice is still there after a reload. Dark mode follows the brand, and its text meets the same contrast rules as light mode (Decision 18).

## Design

The visual direction is **mockup C, "Studio"**: `docs/mockups/c-studio.html`, with screenshots `c-studio-dashboard.png` and `c-studio-pipeline.png`. Where this spec and the mockup differ, this spec wins. Mockups A and B are kept for reference only.

### Look and feel

#### Principles

The app feels calm, sharp and professional, the way a good finance tool feels, with a slightly editorial touch from the serif greeting. Most of the screen is generously rounded white panels on a cool grey page, arranged in a bento grid, with Midnight text and generous spacing. Brand colors are kept for meaning (stages, status, charts and the primary action), so they stand out when they appear. Midnight is used as a fill sparingly: the active nav pill and the first headline tile.

Dark mode keeps the same layout, shapes and brand colors, with black panels on a deep Midnight page (`#04232E`) and Sea Mist text, as the brand sets out. The active nav pill turns Sea Mist, because a Midnight pill barely shows on the black top bar (1.7:1).

#### Colors

Defined once as CSS variables (design tokens) in `frontend/src/styles/tokens.css`. Each token has a light value and a dark value, and the dark values apply when the page is in dark mode (`data-theme="dark"` on the `<html>` element). Every color in the app comes from these tokens, including the charts', so no component sets a color of its own and nothing needs a separate dark override.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--page` | `#F0F4F5` | `#04232E` | Page background |
| `--panel` | `#FFFFFF` | `#000000` | Panels, cards, dialogs, toasts, table backgrounds |
| `--ink` | `#073B4C` (Midnight) | `#CDD8DB` (Sea Mist) | All main text |
| `--ink-muted` | Midnight at 72% | Sea Mist at 72% | Secondary text, table headings. 72% keeps small text above 4.5:1 on the panel and the page in both modes (7.5:1 and 6.4:1 in dark mode). |
| `--ink-faint` | Midnight at 45% | Sea Mist at 45% | Placeholders, the search icon, chart cursors |
| `--line` | Midnight at 10% | Sea Mist at 12% | Table row dividers, input outlines, chart grid lines |
| `--wash` | Midnight at 4% | Sea Mist at 6% | Hover tints, the Lost and Done badges |
| `--strong` | Midnight | Sea Mist | The active nav pill, the selected filter and type pills, tooltips |
| `--on-strong` | `#FFFFFF` | Midnight | Text on `--strong` (8.3:1 in dark mode) |
| `--midnight` | Midnight | Midnight | Text on Sea Green, Marigold and Coral fills (primary buttons, the New, Qualified and Proposal pills), and the first headline tile's fill |
| `--mist` | Sea Mist | Sea Mist | Secondary text on the first headline tile |
| `--primary` | `#06D6A0` (Sea Green) | the same | Primary buttons (Midnight text), focus rings, chart series |
| `--primary-text` | `#037D5E` | `#6EF0CB` | Sea Green as text or icon |
| `--primary-on-midnight` | `#6EF0CB` | `#6EF0CB` | Sea Green as text on the first headline tile |
| `--secondary` | `#FFC145` (Marigold) | the same | Fills only |
| `--secondary-text` | `#8A5E00` | `#FFD98A` | Marigold as text |
| `--tertiary` | `#F78C6B` (Coral) | the same | Fills only |
| `--tertiary-text` | `#A84422` | `#FFB49C` | Coral as text |
| `--info` | `#118AB2` (Cerulean) | the same | Info badges and the Negotiation pill (white text) |
| `--info-text` | `#0D6E8F` | `#6CC6E6` | Cerulean as text: links, the Email icon |
| `--alert` | `#EF476F` (Raspberry) | the same | Late, overdue, delete confirm (white text) |
| `--alert-text` | `#B3214A` | `#FF8FA8` | Raspberry as text |
| `--won` | `#04A57B` | the same | The Won stage (white text) |
| `--lost` | Midnight at 35% | Sea Mist at 35% | The Lost stage, with `--ink` text on it (6.0:1 in dark mode) |
| `--lifted` | `#FFFFFF` | Midnight | A card while it's dragged |
| `--overlay` | Midnight at 30% | `#000000` at 60% | Behind dialogs |
| `--shadow`, `--shadow-lift` | Midnight at 6% and 18% | `#000000` at 40% and 60% | The panel shadow, and a dragged card's |

In light mode, the text shades are darker versions of the brand colors that meet WCAG AA contrast (4.5:1) on white. In dark mode they're lighter versions, as the brand asks, and they meet 4.5:1 on the black panels, on the dark page and on the badge tints (6.6:1 at the lowest, Raspberry on its tint over the page). Fills keep their brand colors in both modes, and so does the text on them: Midnight on Sea Green, Marigold and Coral, and white on Cerulean, Raspberry and the Won green (Decision 18).

The page also tells the browser which mode it's in (`color-scheme`), so the browser's own selects, date pickers and scrollbars match. Charts, dialogs, tooltips and toasts take their colors from the same tokens, and redraw when the mode changes.

Stage colors (Decision 2): New is Sea Green, Qualified is Marigold, Proposal is Coral, Negotiation is Cerulean, Won is `--won` and Lost is `--lost`. Contact status: Lead is Marigold, Qualified is Cerulean, Customer is Sea Green. Activity type: Note is Midnight, Call is Sea Green, Email is Cerulean.

Chart series follow the brand order: Sea Green first, then Marigold, Coral, Cerulean and Raspberry. Wherever a chart shows won against lost, won is Sea Green and lost is `--lost`, so Raspberry stays the alert color.

#### Type

- **Instrument Sans** for all headings, labels and body text. Body is 14px, page titles 28px semibold, panel titles 14px semibold with a 12px muted line under them.
- **JetBrains Mono** for every figure in tables, tiles, cards and charts (money, percentages, counts, dates in tables), with tabular numbers so columns line up. Headline tiles are 30px.
- **Instrument Serif** is used in two places only: the tagline beside the product name in the top bar ("Your sales, in order") and the dashboard greeting at 44px, with its key phrase in italic Sea Green text (`--primary-text`). Page titles stay in Instrument Sans (Decision 13).

#### Surfaces and shapes

- Panels use `--panel` (white, or black in dark mode), with 18px rounded corners and no outline, sitting on the page color. The top bar uses 16px, and items inside panels use 12px. Separation comes from a very soft shadow (`0 1px 2px` Midnight at 6%) and spacing, not borders. In dark mode the black panels stand apart from the page by their color, and the shadow is black.
- Items inside a panel, such as follow-ups, activity cards and deal cards, sit on the page color (`--page`), not the panel color, so they read as part of the panel.
- No borders along one edge of a panel, and no full-width rule under the page header (brand rules).
- Inputs have a light `--line` outline and an 8px radius. The focus ring is a 2px Sea Green ring.
- Badges are pill-shaped with a soft tint of their color at about 15% and text in the matching text shade, dark in light mode and light in dark mode.
- No gradients. The one exception is the subtle fill under the revenue line chart, fading to transparent.

#### Words

Plain business English, sentence case, short labels and no exclamation marks. Money always shows its currency: `US$48,500` in full, and `US$48.5k` in chart axes and on cards when space is tight. Percentages show as `75%`. Dates show as `12 Dec 2026`, and recent times are relative ("2 hours ago"). Empty states say plainly what's missing and what to do: "No follow-ups due. Log an activity to add one."

#### Motion

Short (150 to 200ms) and only where it helps you follow what's happening: cards settling after a drop, dialogs fading in, and figures counting to their new value when a card moves. Motion is turned off when the computer's "reduce motion" setting is on. Switching between light and dark mode happens at once, with nothing fading.

### Screens

**App shell.** The content is centred, up to 1440px wide, with 28px side padding. At the top is a floating bar in the panel color with 16px corners. From left to right, it holds the product name (Instrument Sans semibold) with the serif tagline beside it, the five nav links as text (the active one a filled `--strong` pill), the page's search box on the page color, and the mode toggle as an icon button at the right end. On the dashboard and record pages, which have no search box, the toggle still sits at the right end. There is no sidebar.

**Dashboard.** A 12-column bento grid with 16px gaps. From top to bottom:
1. The serif greeting with the date under it, and "Log activity" on the right.
2. Four headline tiles, 3 columns each. The first is Midnight with Mist text, in both modes. In dark mode it sits among black tiles, so it reads as the one tinted tile.
3. Revenue won as a line chart (8 columns), next to follow-ups (4).
4. The open pipeline donut (5 columns), the sales funnel (4) and won and lost (3).
5. Recent activity as a 3 × 2 grid of cards (12 columns).

This is the screen that should impress. The charts are large, well spaced and clearly labelled, and the follow-ups panel makes overdue items impossible to miss.

**Tables.** One panel with 18px corners holds the table, with the status filter on Contacts shown as segmented pills above it. Search lives in the top bar. Rows are 48px tall with a hover tint. Row actions sit at the end as icon buttons with tooltips. There's no pagination, since the data is small and scrolling is fine. The table header sticks to the top when scrolling.

**Record pages.** A header panel holds the name, key facts as label and value pairs, and actions (Edit, Delete, plus Log activity on contacts and deals). Below it are two columns: linked records on the left and the timeline on the right. A deal's page also has a stage stepper, six steps with the current one filled in its stage color, and clicking a step moves the deal there.

**Pipeline.** The header row has the title and a one-line hint ("Drag a card to change its stage or its place in the column.") on the left. The three figure tiles and "Add deal" are on the right.

Below is a board of six equal columns, which scrolls sideways below 1280px. Each column is a panel. Its header is a pill filled with the stage color, holding the stage name and the count: white text on Negotiation and Won, Midnight on New, Qualified and Proposal, and `--ink` on Lost (Midnight in light mode, Sea Mist in dark). Under it are the column's total value and expected revenue.

Cards sit on the page color. While dragged, a card turns `--lifted` (white, or Midnight in dark mode, so it doesn't vanish into the black column), tilts slightly and lifts with a deeper shadow. A 3px Sea Green line shows exactly where it will land. The Won and Lost columns are quieter: the panel color at half opacity, with no shadow. Each column ends with a "New deal" button outlined in a faint line.

**Dialogs.** Centered over the dimmed page (`--overlay`), 480px wide (560px for deals), with the title, fields in one column, and Cancel and Save at the bottom right. Delete confirmations use a Raspberry "Delete" button.

### Architecture

```
browser ──> Vite dev server (frontend/, port 5173) ──/api proxy──> FastAPI (backend/, port 8000) ──> SQLite file
```

- The frontend is a single-page app. It reaches the backend through Vite's `/api` proxy, so there's one address to open and no CORS setup.
- The backend is a JSON API only. It owns all the business rules (probabilities, close dates, stage-change entries, positions, dashboard figures), so the frontend never computes stored values. It does compute display values, such as the instant total updates on the board, using the same formulas.
- `npm run dev` uses `concurrently` to start `uv run uvicorn ... --reload` and `vite`, then prints `Open http://localhost:5173`.
- Light or dark mode is set by `data-theme` on the `<html>` element. A small script in `frontend/index.html` reads the saved choice from local storage and sets it before the app loads, so the first paint is already in the right mode (Decision 17). If the browser can't store the choice, the app starts in light mode and the toggle still works until the page is closed.

#### Repo layout

```
package.json            npm scripts and workspaces (frontend)
pyproject.toml, uv.lock
backend/
  accountable/
    main.py             FastAPI app, routers mounted under /api
    db.py               engine, metadata, tables (SQLAlchemy Core)
    schemas.py          Pydantic request and response models
    rules.py            stage probabilities, late and overdue checks, funnel
    routers/            organizations, contacts, deals, activities, dashboard
    seed.py             sample data; `python -m accountable.seed` resets
  tests/                pytest
frontend/
  src/
    api/                typed fetch client and TanStack Query hooks
    components/         shell, tables, dialogs, badges, charts, timeline
    pages/              Dashboard, Organizations, Contacts, Deals, Pipeline, record pages
    lib/                formatting (money, dates), stage metadata
    styles/             tokens.css, global styles
  tests/ or *.test.tsx  Vitest
e2e/                    Playwright tests and config
scripts/
  test.mjs              runs the test suites and prints a summary
  check.mjs             runs every check and prints a summary
  gitleaks.mjs          scans every branch and the files on disk for secrets
  steps.mjs             runs a list of steps and prints PASS or FAIL for each
.gitattributes          LF line endings in every checkout
lefthook.yml            the pre-commit hook
.claude/
  settings.json         Claude Code permissions and hooks
  hooks/                check-on-stop.mjs and protect-env.mjs
.github/
  workflows/ci.yml      CI: gitleaks, then npm run check:quick, on every push
data/                   accountable.db (gitignored)
```

#### Frontend libraries

Popular, well-supported choices, as `TECH_STACK.md` asks:

| Need | Library |
|---|---|
| Routing | React Router |
| Server data, caching, optimistic updates | TanStack Query |
| Tables (sort, filter) | TanStack Table |
| Charts | Recharts |
| Drag and drop with keyboard support | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) |
| Forms and validation | React Hook Form + Zod |
| Dialogs, menus, tooltips (accessible primitives) | Radix UI |
| Styling | Tailwind CSS, with the brand tokens as theme values |
| Icons | Lucide |
| Toasts | Sonner |
| Dates | date-fns |
| Fonts, offline | `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono` |

Dark mode needs no library of its own: the tokens, a `data-theme` attribute and Lucide's moon and sun icons are enough.

#### Backend libraries

FastAPI, Uvicorn, SQLAlchemy 2 (Core only, no raw SQL), Pydantic 2, and pytest with FastAPI's `TestClient`.

### Data model

SQLite with foreign keys switched on. Every table has an integer `id`, plus `created_at` and `updated_at`.

**organizations**: `name` (text, required), `website`, `industry`, `notes`.

**contacts**: `name` (required), `email`, `phone`, `job_title`, `organization_id` (null when there's none, or `ON DELETE SET NULL`), `status` (`lead` | `qualified` | `customer`, default `lead`).

**deals**: `name` (required), `organization_id` (nullable at the database level, required by the API on create and update, `SET NULL` on delete), `contact_id` (nullable, `SET NULL`), `stage` (`new` | `qualified` | `proposal` | `negotiation` | `won` | `lost`), `value_cents` (integer, ≥ 0; money is stored as whole cents to avoid rounding errors), `probability` (integer 0–100), `close_date` (date), `position` (integer, order within its stage column).

**activities**: `type` (`note` | `call` | `email` | `stage_change`), `contact_id` and `deal_id` (both nullable, `SET NULL`), `subject_name` (a copy of the deal's or contact's name for orphaned entries, Decision 4), `description`, `occurred_at` (date and time), `follow_up_date` (date, nullable), `done` (boolean), and for stage changes, `from_stage` and `to_stage`.

Stage-change entries are activities with the `stage_change` type, so timelines and recent activity come from one table in one order. The API rejects any attempt to create, edit or delete them directly.

Indexes go on every foreign key, `(stage, position)` on deals, and `follow_up_date` on activities.

### API

JSON under `/api`. Errors use FastAPI's standard shape: field validation errors return 422 with the field names, so the forms can show them under the right field. A missing record returns 404.

| Method and path | What it does |
|---|---|
| `GET /api/organizations` | List, with counts and open pipeline per organization |
| `POST /api/organizations` | Create |
| `GET /api/organizations/{id}` | One, with its contacts, deals and figures |
| `PATCH /api/organizations/{id}` | Update |
| `GET /api/organizations/{id}/delete-impact` | Counts for the delete confirmation |
| `DELETE /api/organizations/{id}` | Delete and unlink |
| `GET/POST /api/contacts`, `GET/PATCH/DELETE /api/contacts/{id}`, `GET /api/contacts/{id}/delete-impact` | As above. The detail includes organization, deals and timeline. |
| `GET/POST /api/deals`, `GET/PATCH/DELETE /api/deals/{id}`, `GET /api/deals/{id}/delete-impact` | As above. A PATCH that changes the stage applies the stage rules and writes a stage-change entry. |
| `POST /api/deals/{id}/move` | Body `{stage, index}`. Moves the deal to `index` in `stage`'s column, renumbers that column, applies the stage rules if the stage changed, and returns the updated board columns. It doesn't need the deal to have an organization (R5.2). |
| `POST /api/activities`, `PATCH/DELETE /api/activities/{id}` | Notes, calls and emails only |
| `GET /api/dashboard` | Every dashboard figure in one response |

Lists are small (tens of rows), so they're returned in full, and search and sort happen in the browser. That keeps the tables instant. If the data grows, both can move to the server later without changing the screens.

After any change, the frontend refreshes the affected TanStack Query caches: the record, its lists and the dashboard. On the board, the move is applied on screen first and rolled back if the server returns an error.

### Business rules (backend `rules.py`)

- `STAGE_PROBABILITY = {new: 10, qualified: 25, proposal: 50, negotiation: 75, won: 100, lost: 0}`
- **Changing stage** (`PATCH` with a new stage, or `move`): if the stage changed, set the probability to the new stage's value unless the same request also set one. If the new stage is Won or Lost, set the close date to today unless the same request set one. Then write a stage-change activity, all in one transaction.
- **New deal:** probability defaults from the stage. A deal added at Won or Lost closes today unless a close date is given. The position is the top of its column.
- **Late:** `stage in open stages and close_date < today`.
- **Follow-up state:** `done` → done; `follow_up_date < today` → overdue; `follow_up_date <= today + 7 days` → upcoming; later → scheduled. Only overdue and upcoming show on the dashboard.
- **Funnel:** each deal's furthest stage is the latest of its current stage and every stage its stage-change entries moved it from or into, leaving out Lost. A deal with nothing else counts at New. For each stage from New to Won, the funnel counts the total value of deals whose furthest stage is that stage or later.
- **Expected revenue** = `value × probability / 100`, rounded to whole cents, open deals only.
- **Win rate** = deals won ÷ (deals won + deals lost), by close date in the last 12 months, as a whole percentage. It shows "No closed deals yet" when nothing has closed.
- **Greeting:** "Good morning" before 12:00, "Good afternoon" before 18:00, "Good evening" after. The italic phrase is the overdue follow-up count in words ("Three follow-ups", "One follow-up"), or "Nothing" when none are overdue.

### Persistence, seeding and tests

- The database file defaults to `data/accountable.db`. The `ACCOUNTABLE_DB` environment variable overrides it, and the tests use that to point at a temporary file.
- On startup, the backend creates the tables if they're missing. If the database has no organizations, it seeds it.
- `npm run seed` runs `uv run python -m accountable.seed`, which drops and recreates every table, then seeds. If the app is running, it picks up the new data on the next page load.
- There are no migrations yet. The schema is created from the metadata. Alembic arrives with the move to Supabase.
- **Backend tests (pytest):** the stage rules, the funnel, the late and overdue logic, delete unlinking, validation errors, the move endpoint's ordering, and the seed meeting R12.2. At least 80% of lines and branches are covered.
- **Frontend tests (Vitest + Testing Library):** money and date formatting, the board's instant total updates, form validation messages, table search and sort, the mode toggle and its saved choice, and every page, opened at its address against a fake backend in memory (`frontend/src/test/`). At least 80% of statements, branches, functions and lines are covered.
- **End-to-end tests (Playwright, installed Chrome):** a fresh seeded database for each run, and one test file per acceptance criterion from 1 to 7, and 9. Each test also fails if the browser console shows an error. Playwright writes an HTML report, with a trace of each failed test, to `playwright-report/` (git-ignored).

### Checks

`npm run check` (`scripts/check.mjs`) runs each check in turn, even when an earlier one fails, then prints PASS or FAIL for each:

| Check | Tool and settings |
|---|---|
| Frontend formatting | Prettier, 120 characters a line (`frontend/.prettierrc.json`) |
| Frontend lint | ESLint 10 (`frontend/eslint.config.js`): the recommended JavaScript, TypeScript (typescript-eslint), React Hooks and accessibility (`eslint-plugin-jsx-a11y-x`, the eslint-community fork of jsx-a11y that supports ESLint 10) rules, and `complexity` at most 15 |
| Frontend types | tsc, from TypeScript 7 |
| Backend formatting | ruff format, 120 characters a line |
| Backend lint | ruff check: ruff's default rules, plus C901 with a complexity of at most 15 (`pyproject.toml`) |
| Backend types | ty |
| Secrets | gitleaks (`scripts/gitleaks.mjs`): every commit on every branch, then the files on disk except what git ignores, so the git-ignored `.env` can hold local keys |
| Tests | `npm test`, with Vitest's v8 coverage and pytest-cov each failing under 80% |

Hooks run some of these checks sooner:

- **Pre-commit** (lefthook, `lefthook.yml`, installed by `npm install` through the `prepare` script): Prettier and ruff format on the staged files, staging the result, then ESLint and ruff check on the staged files, tsc, ty, and gitleaks on the staged changes (`node scripts/gitleaks.mjs --staged`). No tests, so it stays quick.
- **Claude Code** (`.claude/settings.json`): when Claude finishes a turn, `.claude/hooks/check-on-stop.mjs` runs `npm run check:quick` and sends any failures back to it, once per stop. Before a file edit or shell command, `.claude/hooks/protect-env.mjs` blocks any change to `.env`.

**CI** (GitHub Actions, `.github/workflows/ci.yml`) runs on every push to any branch, in one job named `check` on `ubuntu-latest`. It installs gitleaks 8.30.1, checking its checksum, and runs `node scripts/gitleaks.mjs` first, so a leaked secret fails the run straight away. Then it installs Node 26 and the latest uv (`astral-sh/setup-uv` has no major version tags, so it's pinned to a full release number) and runs `npm ci` and `npm run check:quick`. It leaves out the end-to-end tests, which took most of each run's time, so they run only in `npm run check` on the developer's own computer, before each merge. It uses no secrets, and its token can only read the repo.

typescript-eslint needs TypeScript's JavaScript API, which TypeScript 7 doesn't have, so the frontend installs TypeScript 6 under the `typescript` name (`@typescript/typescript6`) for it, and TypeScript 7 as `@typescript/native` for `tsc`.

### Room to grow

The design leaves room for what's [not in the product yet](#not-in-the-product-yet): all rules on the backend for multiple users, and a plain JSON API for Supabase later.
