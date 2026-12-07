# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements and a design. Where the two disagree, `intent.md` wins and this spec gets fixed. The stack comes from `docs/TECH_STACK.md` and the look comes from the brand skill (`.claude/skills/brand`).

## Concerns

These need a decision or attention before or during the build. Each one carries a proposed answer, which the rest of this spec follows unless you say otherwise.

1. **Fonts and the "no internet" rule.** The brand fonts come from Google Fonts, but the app must work offline. *Proposal:* bundle the same fonts with the app using the `@fontsource` npm packages, so nothing loads from the internet.
2. **Six stages, five brand colors.** The brand gives five colors in a fixed order (Sea Green, Marigold, Coral, Cerulean, Raspberry), and there are six stages. Raspberry is also the brand's alert color, which this spec needs for late deals and overdue follow-ups. *Proposal:* the four open stages use Sea Green, Marigold, Coral and Cerulean in that order. Won uses a deep Sea Green and Lost uses a muted Midnight grey. Raspberry is kept for "late" and "overdue" only.
3. **Bright colors as text.** The brand says Sea Green and Marigold are too bright for small text on light backgrounds. Coral is too, at roughly 2.3:1 contrast. *Proposal:* darker text shades of all three (see [Colors](#colors)). Midnight text stays the default.
4. **Activities left behind by a delete.** Deleting a contact or deal keeps its activities with no link to anything. They can then only be seen in the dashboard's recent activity, so they can't be opened, edited or deleted. A stage change from a deleted deal would read "Moved from Proposal to Negotiation" with no deal name. *Proposal:* every activity stores a copy of its deal's or contact's name when it's written, so an orphaned entry still reads "Acme renewal (deleted): Moved from Proposal to Negotiation". An orphaned follow-up that isn't done stays in the dashboard's follow-up list, where it can be marked done or deleted.
5. **Moving a won or lost deal back to an open stage.** Its close date stays as the day it closed, so the deal immediately shows as late. *Proposal:* accept this, since it's true that the deal is past its date. The deal's page shows the late flag next to the close date so it's clear what to edit.
6. **The sales funnel needs history.** "How much value reaches each stage" depends on which stages a deal has passed through, and a deal's current stage doesn't say that. A lost deal, for example, may have reached Proposal first. *Proposal:* work out the funnel from the stage-change entries. A deal has reached a stage if it is at that stage or later now, or if a stage-change entry shows it was ever there. The sample data includes stage-change history for every deal past New.
7. **First-time setup.** The intent asks for one command. Node.js, `uv` and Python 3.12 must already be installed, and `npm install` has to run once before `npm run dev` can. *Proposal:* `docs/STATUS.md` lists the prerequisites, then two commands for the first run (`npm install`, then `npm run dev`) and one command every time after. `uv` installs Python 3.12 and the backend packages by itself on first run. Success criterion 1 is read as "after the documented one-time install".
8. **Editing a deal's stage and probability at the same time.** The intent says a deal takes its new stage's probability when it moves. If someone changes the stage *and* types a probability in the same edit form, it isn't clear which one wins. *Proposal:* what they typed wins. The stage's usual probability is only applied when the stage changes and the probability doesn't.
9. **A contact's timeline.** "Everything that has happened with them" could mean only the activities logged on the contact, or also those on their deals. *Proposal:* activities logged on the contact, plus activities logged on deals where they're the main contact. Each deal entry is labelled with the deal's name.
10. **The deal's main contact.** Nothing says the contact must belong to the deal's organization. *Proposal:* the contact picker lists the chosen organization's contacts first, then everyone else, and doesn't block a mismatch.
11. **Dates and time zones.** *Proposal:* everything uses the computer's local time. Close dates and follow-up dates are calendar dates with no time. A deal is late when it is still open and its close date is before today. A follow-up is overdue when it's not done and its date is before today, and upcoming when its date is today or in the next 7 days.
12. **The end-to-end tests need Google Chrome installed.** That's what `TECH_STACK.md` asks for. It only matters to whoever runs `npm test`, not to the salesperson.

## Requirements

Numbered so plans, tests and reviews can refer to them. "Must" is required for the MVP.

### R1. Running the app

- **R1.1** `npm run dev` starts the backend and the frontend together and prints the address to open. Opening it lands on the dashboard.
- **R1.2** `npm run seed` replaces all data with fresh sample data and says it has done so.
- **R1.3** `npm test` runs the frontend, backend and end-to-end tests and fails if any test fails. The tests use their own database file and never touch the real one.
- **R1.4** The app works with no internet connection, including fonts and icons.
- **R1.5** All data lives in one SQLite file. Every change is saved straight away and is still there after a browser refresh and after a restart.
- **R1.6** The commands work the same on Mac, Linux and Windows.

### R2. Layout and navigation

- **R2.1** A left sidebar holds the product name and five links: Dashboard, Organizations, Contacts, Deals and Pipeline. The current page is highlighted.
- **R2.2** Each page has a title and its main action (for example, "Add deal") at the top right.
- **R2.3** Every record page has a link back to its list, and every linked record shown is a link to that record's page.
- **R2.4** Each page has its own address, so refresh, back, forward and bookmarks work. Unknown addresses show a "Page not found" screen with a link to the dashboard.
- **R2.5** The layout is designed for screens 1280px wide and up, and still works down to 1024px. Phones are out of scope.

### R3. Tables (Organizations, Contacts, Deals)

- **R3.1** A search box filters rows as you type, matching any visible text column and ignoring case.
- **R3.2** Clicking a column heading sorts by it, clicking again reverses the order, and an arrow shows the current sort. Money, numbers and dates sort by value, not as text.
- **R3.3** Each row has Edit and Delete actions. Clicking anywhere else on the row opens the record's page.
- **R3.4** An "Add" button opens a form to create a record. After it's saved, the table shows the new row and a short confirmation appears.
- **R3.5** When nothing matches the search, the table says so and offers to clear the search. When a table has no records at all, it offers to add the first one.
- **R3.6** Columns:
  - **Organizations:** Name, Industry, Website, Contacts (count), Open deals (count), Open pipeline (US$).
  - **Contacts:** Name, Status, Organization, Job title, Email, Phone. A status filter (All, Lead, Qualified, Customer) shows a count on each option.
  - **Deals:** Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date. A late deal's row shows a "Late" badge by its close date.

### R4. Forms and validation

- **R4.1** Forms open in a dialog over the page and are used both to add and to edit.
- **R4.2** Required: the name of an organization, a contact and a deal, and the organization of a deal being added or edited. Also an activity's type, description and date, and its contact or deal (at least one).
- **R4.3** Emails must look like emails. A website must look like a web address, with `https://` added if it's left off. A value must be zero or more. A probability must be a whole number from 0 to 100.
- **R4.4** Errors show under the field in plain words, such as "Enter an email like name@company.com". The form can't be saved until they're fixed. The backend runs the same checks and its errors show the same way.
- **R4.5** Pressing Escape or Cancel closes the form without saving. If anything was changed, it asks first.

### R5. Deleting

- **R5.1** Delete always asks first, in a dialog that names the record and says what happens to what's linked to it, with real counts. For example: "Delete Acme Corp? Its 4 contacts and 3 deals will be kept but no longer linked to an organization." Nothing is deleted except the record itself.
- **R5.2** Deleting an organization unlinks its contacts and deals. Those deals show "No organization", and their edit form asks for an organization before it can be saved.
- **R5.3** Deleting a contact unlinks its activities and any deal it's the main contact of.
- **R5.4** Deleting a deal unlinks its activities, including its stage-change entries.
- **R5.5** Unlinked activities keep the name they were written against, shown as "Name (deleted)" (see Concern 4).

### R6. Organizations

- **R6.1** Fields: name, website, industry, notes.
- **R6.2** An organization's page shows its details and figures (open deals, open pipeline, revenue won), its contacts, and its deals with stage and value. It has buttons to add a contact or deal already linked to it.

### R7. Contacts

- **R7.1** Fields: name, email, phone, job title, organization (optional), status (lead, qualified or customer). New contacts start as leads.
- **R7.2** A contact's page shows their details, their organization, their deals, and their timeline (see Concern 9). It has a "Log activity" button.

### R8. Deals

- **R8.1** Fields: name, organization (required on save), main contact (optional), stage, value in US$, probability (%), close date.
- **R8.2** The usual probabilities are New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100% and Lost 0%. A new deal starts at its stage's usual probability. When the stage changes, by drag or by form, the probability becomes the new stage's usual one, unless it was typed in the same edit (see Concern 8). A probability set by hand is kept until the stage next changes.
- **R8.3** Moving a deal to Won or Lost sets its close date to today. It can be edited afterwards, and moving the deal back to an open stage keeps it.
- **R8.4** Every change of stage, from any screen, writes a stage-change entry ("Moved from Proposal to Negotiation") to the deal's timeline and the dashboard's recent activity. Changing other fields doesn't.
- **R8.5** A deal is late when its stage is open and its close date is before today. Late deals show a Raspberry "Late" badge in the table, on the deal's page and on their pipeline card.
- **R8.6** Expected revenue of a deal = value × probability. It is only counted for open deals.
- **R8.7** A deal's page shows its details, a stage stepper, its organization and main contact, and its timeline. It has buttons to log an activity and to mark the deal Won or Lost.

### R9. Pipeline

- **R9.1** Six columns in stage order: New, Qualified, Proposal, Negotiation, Won and Lost.
- **R9.2** Each card shows the deal's name, organization, value, probability and close date, plus the Late badge if it applies. Clicking a card opens the deal.
- **R9.3** Cards can be dragged to any position in any column, with the mouse or the keyboard. A card stays exactly where it's dropped, after a refresh and after a restart.
- **R9.4** Dropping a card in another column changes the deal's stage. That applies R8.2 to R8.4, so the probability changes, Won and Lost set the close date, and a stage-change entry is written.
- **R9.5** The board header shows the total value and expected revenue of all open deals. Each column header shows its deal count and total value, plus its expected revenue for the four open stages. All of these update the moment a card is dropped, before the server replies. If the server rejects the move, the card goes back and an error message appears.
- **R9.6** Each column has an "Add deal" button that opens the deal form with that stage already chosen.
- **R9.7** A search box above the board hides the cards that don't match.

### R10. Activities and follow-ups

- **R10.1** Fields: type (note, call or email), contact and/or deal, description, date and time it happened (defaults to now), an optional follow-up date, and a done flag.
- **R10.2** An activity is logged from a contact's or deal's page, already linked to that record. When logged from a deal, the deal's main contact is filled in too and can be cleared.
- **R10.3** Timelines show the newest first, each entry with an icon for its type, its description, when it happened, and a follow-up chip if it has one ("Follow up 12 Dec", "Overdue", "Done").
- **R10.4** Activities can be edited and deleted (with a confirmation) from any timeline. Stage-change entries are written by the app and can't be edited or deleted.
- **R10.5** A follow-up that isn't done shows on the dashboard as a task until it's marked done. It can be marked done from the dashboard or a timeline with one click.

### R11. Dashboard

Every figure is worked out from the current data each time the dashboard loads, so a deal marked won or a new follow-up shows straight away.

- **R11.1** **Headline figures**, as four tiles:
  - Revenue won this month, with the change from last month.
  - Deals won this month.
  - Open pipeline value and number of open deals.
  - Expected revenue from open deals.
- **R11.2** **Revenue won, month by month** as a line chart for the last 12 months, by close date of Won deals.
- **R11.3** **Deals won and lost, month by month** as a bar chart for the last 12 months, won and lost side by side.
- **R11.4** **Pipeline by stage** as a horizontal stacked bar across the four open stages, showing each stage's value and expected revenue.
- **R11.5** **Sales funnel**: the value that reached each stage, New through Won, with the share of value kept from one stage to the next (see Concern 6).
- **R11.6** **Follow-ups**: overdue ones first (in Raspberry, oldest first), then upcoming ones in the next 7 days. Each shows what it's about, a link to the record, and a "Done" button.
- **R11.7** **Recent activity**: the 10 newest activities and stage changes, with links to their records.
- Hovering on any chart shows exact figures. Clicking a stage in the pipeline visual opens the Pipeline page.

### R12. Sample data

- **R12.1** It's created automatically when the database file is new, and again by `npm run seed`.
- **R12.2** About 12 organizations across at least 6 industries, 40 contacts at every status, 30 deals at every stage and 80 activities, spread over the past 12 months. That includes deals won and lost in most of those months, open deals closing over the next 3 months, at least 3 late deals, at least 3 overdue follow-ups and at least 3 due in the next 7 days.
- **R12.3** Every date is worked out from the day the seed runs.
- **R12.4** Names and companies are made up but realistic, with no real companies. The data is the same every run apart from the dates, using a fixed random seed, so tests can rely on it.
- **R12.5** Deals past New carry stage-change history that matches their current stage.

## Design

### Look and feel

#### Principles

The app should feel calm, sharp and professional, the way a good finance tool feels. Most of the screen is white panels on a cool grey page, Midnight text and generous spacing. Brand colors are kept for meaning (stages, status, charts and the primary action), so they stand out when they appear.

#### Colors

Defined once as CSS variables (design tokens), so a dark mode can be added later by swapping values.

| Token | Value | Use |
|---|---|---|
| `--page` | `#F0F4F5` | Page background |
| `--panel` | `#FFFFFF` | Panels, cards, dialogs, table backgrounds |
| `--ink` | `#073B4C` (Midnight) | All main text |
| `--ink-muted` | Midnight at 65% | Secondary text, table headings |
| `--line` | Midnight at 10% | Table row dividers, input outlines |
| `--primary` | `#06D6A0` (Sea Green) | Primary buttons (Midnight text), focus rings, the selected nav item |
| `--primary-text` | `#037D5E` | Sea Green as text or icon on white |
| `--secondary` | `#FFC145` (Marigold) | Fills only |
| `--secondary-text` | `#8A5E00` | Marigold as text on white |
| `--tertiary` | `#F78C6B` (Coral) | Fills only |
| `--tertiary-text` | `#A84422` | Coral as text on white |
| `--info` | `#118AB2` (Cerulean) | Links, info badges (white text) |
| `--alert` | `#EF476F` (Raspberry) | Late, overdue, delete confirm (white text) |
| `--won` | `#04A57B` | The Won stage |
| `--lost` | Midnight at 35% | The Lost stage |

The text shades are darker versions of the brand colors, chosen to meet WCAG AA contrast (4.5:1) on white. They should be checked with a contrast tool during the build.

Stage colors (Concern 2): New is Sea Green, Qualified is Marigold, Proposal is Coral, Negotiation is Cerulean, Won is `--won` and Lost is `--lost`. Contact status: Lead is Marigold, Qualified is Cerulean, Customer is Sea Green. Activity type: Note is Midnight, Call is Sea Green, Email is Cerulean.

Chart series follow the brand order: Sea Green first, then Marigold, Coral, Cerulean and Raspberry. Wherever a chart shows won against lost, won is Sea Green and lost is `--lost`, so Raspberry stays the alert color.

#### Type

- **Instrument Sans** for all headings, labels and body text. Body is 14px, page titles 24px semibold, panel titles 16px semibold.
- **JetBrains Mono** for every figure in tables, tiles, cards and charts (money, percentages, counts, dates in tables), with tabular numbers so columns line up.
- **Instrument Serif** is used once: the tagline under the product name in the sidebar ("Your sales, in order") and the dashboard greeting line. Nowhere else.

#### Surfaces and shapes

- Panels and cards are white, with 12px rounded corners and no outline, sitting on the grey page. Separation comes from a very soft shadow (`0 1px 2px` Midnight at 6%) and spacing, not borders.
- No borders along one edge of a panel, and no full-width rule under the page header (brand rules).
- Inputs have a light `--line` outline and an 8px radius. The focus ring is a 2px Sea Green ring.
- Badges are pill-shaped with a soft tint of their color at about 15% and dark text in the matching text shade.
- No gradients. The one exception is the subtle fill under the revenue line chart, fading to transparent.

#### Words

Plain business English, sentence case, short labels and no exclamation marks. Money always shows its currency: `US$48,500` in full, and `US$48.5k` in chart axes and on cards when space is tight. Percentages show as `75%`. Dates show as `12 Dec 2026`, and recent times are relative ("2 hours ago"). Empty states say plainly what's missing and what to do: "No follow-ups due. Log an activity to add one."

#### Motion

Short (150 to 200ms) and only where it helps you follow what's happening: cards settling after a drop, dialogs fading in, and figures counting to their new value when a card moves. Motion is turned off when the computer's "reduce motion" setting is on.

### Screens

**App shell.** A fixed left sidebar, 240px wide, Midnight on white. It has the product name in Instrument Sans semibold with the serif tagline under it, the five nav links with icons, and the version at the bottom. The content area is on the page grey, with a page header (title and actions) and the page's panels below.

**Dashboard.** The layout from top to bottom:
1. A greeting line with today's date, in Instrument Serif.
2. A row of the four headline tiles.
3. Revenue won (line chart, two thirds wide) next to the follow-ups list (one third).
4. Deals won and lost (bar chart) next to the sales funnel.
5. Pipeline by stage as a full-width stacked bar, with each stage's figures under it.
6. Recent activity.

This is the screen that should impress. The charts are large, well spaced and clearly labelled, and the follow-ups panel makes overdue items impossible to miss.

**Tables.** One panel holds the toolbar (search, plus the status filter on Contacts) and the table. Rows are 48px tall with a hover tint. Row actions sit at the end as icon buttons with tooltips. There's no pagination, since the data is small and scrolling is fine. The table header sticks to the top when scrolling.

**Record pages.** A header panel holds the name, key facts as label and value pairs, and actions (Edit, Delete, plus Log activity on contacts and deals). Below it are two columns: linked records on the left and the timeline on the right. A deal's page also has a stage stepper, six steps with the current one filled in its stage color, and clicking a step moves the deal there.

**Pipeline.** A full-width board with six equal columns that scroll sideways below 1280px. Each column has a header (a stage-colored dot, the name, count, total and expected revenue) and a light tinted background. The cards are white and lift slightly while dragged. A drop line shows exactly where the card will land. The Won and Lost columns are visually quieter than the open ones.

**Dialogs.** Centered, 480px wide (560px for deals), with the title, fields in one column, and Cancel and Save at the bottom right. Delete confirmations use a Raspberry "Delete" button.

### Architecture

```
browser ──> Vite dev server (frontend/, port 5173) ──/api proxy──> FastAPI (backend/, port 8000) ──> SQLite file
```

- The frontend is a single-page app. It reaches the backend through Vite's `/api` proxy, so there's one address to open and no CORS setup.
- The backend is a JSON API only. It owns all the business rules (probabilities, close dates, stage-change entries, positions, dashboard figures), so the frontend never computes stored values. It does compute display values, such as the instant total updates on the board, using the same formulas.
- `npm run dev` uses `concurrently` to start `uv run uvicorn ... --reload` and `vite`, then prints `Open http://localhost:5173`.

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
| Dialogs, menus, tooltips, select (accessible primitives) | Radix UI |
| Styling | Tailwind CSS, with the brand tokens as theme values |
| Icons | Lucide |
| Toasts | Sonner |
| Dates | date-fns |
| Fonts, offline | `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono` |

#### Backend libraries

FastAPI, Uvicorn, SQLAlchemy 2 (Core only, no raw SQL), Pydantic 2, and pytest with FastAPI's `TestClient`.

### Data model

SQLite with foreign keys switched on. Every table has an integer `id`, plus `created_at` and `updated_at`.

**organizations**: `name` (text, required), `website`, `industry`, `notes`.

**contacts**: `name` (required), `email`, `phone`, `job_title`, `organization_id` (null when there's none, or `ON DELETE SET NULL`), `status` (`lead` | `qualified` | `customer`, default `lead`).

**deals**: `name` (required), `organization_id` (nullable at the database level, required by the API on create and update, `SET NULL` on delete), `contact_id` (nullable, `SET NULL`), `stage` (`new` | `qualified` | `proposal` | `negotiation` | `won` | `lost`), `value_cents` (integer, ≥ 0; money is stored as whole cents to avoid rounding errors), `probability` (integer 0–100), `close_date` (date), `position` (integer, order within its stage column).

**activities**: `type` (`note` | `call` | `email` | `stage_change`), `contact_id` and `deal_id` (both nullable, `SET NULL`), `subject_name` (a copy of the deal's or contact's name for orphaned entries, Concern 4), `description`, `occurred_at` (date and time), `follow_up_date` (date, nullable), `done` (boolean), and for stage changes, `from_stage` and `to_stage`.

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
| `POST /api/deals/{id}/move` | Body `{stage, index}`. Moves the deal to `index` in `stage`'s column, renumbers that column, applies the stage rules if the stage changed, and returns the updated board columns. |
| `POST /api/activities`, `PATCH/DELETE /api/activities/{id}` | Notes, calls and emails only |
| `GET /api/dashboard` | Every dashboard figure in one response |

Lists are small (tens of rows), so they're returned in full, and search and sort happen in the browser. That keeps the tables instant. If the data grows, both can move to the server later without changing the screens.

After any change, the frontend refreshes the affected TanStack Query caches: the record, its lists and the dashboard. On the board, the move is applied on screen first and rolled back if the server returns an error.

### Business rules (backend `rules.py`)

- `STAGE_PROBABILITY = {new: 10, qualified: 25, proposal: 50, negotiation: 75, won: 100, lost: 0}`
- **Changing stage** (`PATCH` with a new stage, or `move`): if the stage changed, set the probability to the new stage's value unless the same request also set one. If the new stage is Won or Lost, set the close date to today unless the same request set one. Then write a stage-change activity, all in one transaction.
- **New deal:** probability defaults from the stage. The position is the top of its column.
- **Late:** `stage in open stages and close_date < today`.
- **Follow-up state:** `done` → done; `follow_up_date < today` → overdue; `follow_up_date <= today + 7 days` → upcoming; later → scheduled. Only overdue and upcoming show on the dashboard.
- **Funnel:** for each stage from New to Won, the total value of deals that are at that stage or later now (Lost doesn't count as later), or that have a stage-change entry into that stage.
- **Expected revenue** = `value × probability / 100`, rounded to whole cents, open deals only.

### Persistence, seeding and tests

- The database file defaults to `data/accountable.db`. The `ACCOUNTABLE_DB` environment variable overrides it, and the tests use that to point at a temporary file.
- On startup, the backend creates the tables if they're missing. If the database has no organizations, it seeds it.
- `npm run seed` runs `uv run python -m accountable.seed`, which drops and recreates every table, then seeds. If the app is running, it picks up the new data on the next page load.
- There are no migrations in the MVP. The schema is created from the metadata. Alembic arrives with the move to Supabase.
- **Backend tests (pytest):** the stage rules, the funnel, the late and overdue logic, delete unlinking, validation errors, the move endpoint's ordering, and the seed meeting R12.2.
- **Frontend tests (Vitest + Testing Library):** money and date formatting, the board's instant total updates, form validation messages, and table search and sort.
- **End-to-end tests (Playwright, installed Chrome):** a fresh seeded database for each run, and one test per success criterion in `intent.md`. Each test also fails if the browser console shows an error.

### Out of scope

As listed in `intent.md`: sign-in, multiple users, dark mode, phone layouts, AI, integrations, other currencies, extra reports, tags and custom fields, editable stages, and import and export. The design leaves room for them: color tokens for dark mode, all rules on the backend for multiple users, and a plain JSON API for Supabase later.
