# Plan: building the Accountable MVP

This plan turns `docs/spec.md` into an order of work. The spec says what to build and `intent.md` (in this folder) says why. Where this plan disagrees with either, they win and this plan gets fixed. Requirement numbers (R1.1 and so on) and concern numbers refer to the spec. Success criteria (SC1 to SC8) refer to `intent.md`.

The repo has no app code yet, so every app file below is new. The plan follows the spec's proposals for all 16 concerns.

## Files that change

### Root

| File | What it holds |
|---|---|
| `package.json` | npm workspaces (`frontend`), the scripts `dev`, `seed` and `test`, plus `concurrently` and `@playwright/test` |
| `package-lock.json` | Locked npm versions |
| `pyproject.toml`, `uv.lock` | Python 3.12, FastAPI, Uvicorn, SQLAlchemy 2, Pydantic 2, pytest, with `backend/` as the package root |
| `.gitignore` | Add `data/` (the `*.db` rule already covers the database file) |
| `docs/changes/mvp/plan.md` | This file |
| `docs/STATUS.md` | Prerequisites, the first-run commands, the everyday command, the reset command, and progress after each phase |

### Backend (`backend/`)

| File | What it holds |
|---|---|
| `accountable/__init__.py` | Package marker |
| `accountable/main.py` | FastAPI app, routers under `/api`, creates tables and seeds an empty database on startup |
| `accountable/db.py` | Engine from `ACCOUNTABLE_DB` (default `data/accountable.db`), foreign keys on, the four tables and their indexes in SQLAlchemy Core |
| `accountable/schemas.py` | Pydantic request and response models, with the validation in R4.2 and R4.3 |
| `accountable/rules.py` | Stage probabilities, the stage-change rule, late, follow-up state, expected revenue, funnel, win rate, greeting |
| `accountable/clock.py` | One `today()` and `now()` that the rules use, so tests can fix the date |
| `accountable/routers/organizations.py` | List, detail, create, update, delete-impact, delete |
| `accountable/routers/contacts.py` | The same, with the contact timeline (Concern 9) |
| `accountable/routers/deals.py` | The same, plus `POST /move` and stage-change entries |
| `accountable/routers/activities.py` | Create, update and delete notes, calls and emails, rejecting `stage_change` |
| `accountable/routers/dashboard.py` | Every dashboard figure in one response |
| `accountable/seed.py` | Deterministic sample data with dates relative to today, and `python -m accountable.seed` to reset |
| `tests/conftest.py` | A temporary database for each test, a fixed date, a `TestClient` |
| `tests/test_*.py` | See [Proof](#proof) |

### Frontend (`frontend/`)

| File | What it holds |
|---|---|
| `package.json`, `vite.config.ts`, `tsconfig*.json`, `index.html` | Vite, React, TypeScript, the `/api` proxy to port 8000, Vitest config |
| `tailwind.config.ts` (or the Tailwind v4 CSS theme) | Brand tokens as theme values |
| `src/main.tsx`, `src/App.tsx` | Fonts, Query client, router, toasts |
| `src/styles/tokens.css`, `src/styles/global.css` | The color tokens from the spec, type scale, reduced-motion rule |
| `src/api/client.ts` | Typed fetch wrapper that turns 422 responses into field errors |
| `src/api/types.ts` | Types that mirror `schemas.py` |
| `src/api/hooks.ts` | TanStack Query hooks per resource, cache invalidation, the optimistic board move |
| `src/lib/format.ts` | `US$48,500`, `US$48.5k`, `75%`, `12 Dec 2026`, "2 hours ago" |
| `src/lib/stages.ts` | Stage order, names, colors, usual probabilities, open stages, late and follow-up checks for display |
| `src/lib/board.ts` | Pure functions for moving a card and recomputing column and board figures |
| `src/lib/validation.ts` | Zod schemas that match the backend checks |
| `src/components/shell/` | Top bar, nav pills, top-bar search, page header, "Page not found" |
| `src/components/table/DataTable.tsx` | TanStack Table with search, sort arrows, row actions, the two empty states |
| `src/components/dialogs/` | `FormDialog` (Escape and unsaved-changes check), `ConfirmDelete` (reads delete-impact) |
| `src/components/forms/` | Organization, contact, deal and activity forms |
| `src/components/badges/` | Stage, status, activity type, "Late", follow-up chip |
| `src/components/timeline/Timeline.tsx` | Entries newest first, edit and delete, mark done |
| `src/components/charts/` | Revenue line, won and lost bars, pipeline donut, funnel |
| `src/components/pipeline/` | Board, column, card with probability ring, keyboard drag |
| `src/pages/` | `Dashboard`, `Organizations`, `OrganizationPage`, `Contacts`, `ContactPage`, `Deals`, `DealPage`, `Pipeline`, `NotFound` |
| `src/**/*.test.ts(x)` | See [Proof](#proof) |

### End-to-end (`e2e/`)

| File | What it holds |
|---|---|
| `playwright.config.ts` | Installed Chrome (`channel: 'chrome'`), starts backend and frontend on spare ports with a temporary `ACCOUNTABLE_DB`, seeds it first |
| `fixtures.ts` | A `page` fixture that fails the test on any console error or failed request |
| `sc1-start.spec.ts` to `sc7-look.spec.ts` | One file per success criterion |

## Order of work

Each phase ends with its tests passing and the app still starting with `npm run dev`. `docs/STATUS.md` is updated at the end of every phase.

### Phase 0: Walking skeleton

The goal is the three commands working end to end before any feature exists, on Windows first since that is the machine at hand.

1. Root `package.json` with workspaces and the three scripts. `pyproject.toml` and `uv.lock`.
2. A FastAPI app with `GET /api/health` and a Vite React app that shows its answer.
3. `npm run dev` starts both with `concurrently` and prints `Open http://localhost:5173`.
4. `npm test` runs one placeholder test each in Vitest, pytest and Playwright, the last one against its own database.
5. Fonts from `@fontsource`, Tailwind, and the tokens in `tokens.css`.

Done when: all three commands work on a clean checkout after `npm install`, and the app loads with the network unplugged.

### Phase 1: Backend data, rules and seed

1. `db.py` tables and indexes, `clock.py`, and startup table creation.
2. `rules.py`, written test first: probabilities, the stage-change rule including Concern 8, late, follow-up state, expected revenue, win rate, greeting.
3. `seed.py` with a fixed random seed and dates relative to today, including stage-change history for every deal past New (R12.5). `npm run seed` resets the database.
4. Funnel calculation from stage-change history (Concern 6), tested against the seed.

Done when: pytest covers every rule and the seed meets R12.2.

### Phase 2: Backend API

1. `schemas.py` with the validation in R4.2 and R4.3, returning 422 with field names.
2. Organizations, contacts and deals routers: list (with counts and figures), detail (with linked records and timeline), create, update, delete-impact, delete with unlinking and `subject_name` copies (Concern 4).
3. Deal `PATCH` and `POST /move` applying the stage rules and writing one stage-change entry, in one transaction, and renumbering positions.
4. Activities router, rejecting stage-change entries.
5. Dashboard endpoint.

Done when: every endpoint in the spec's API table has passing tests, including 404s and 422s.

### Phase 3: Frontend foundation

1. App shell: top bar with tagline, nav pills, top-bar search wired to the current page (Concern 15), page header, routes, "Page not found".
2. API client, types, Query hooks and cache invalidation.
3. `format.ts` and `stages.ts`, test first.
4. Shared pieces: `DataTable`, `FormDialog`, `ConfirmDelete`, badges, toasts.

Done when: every nav link opens a page in the shell, and the formatting and shared component tests pass.

### Phase 4: Organizations and contacts

1. Organizations table, form, delete confirmation and record page with its linked contacts and deals, and buttons to add both already linked.
2. Contacts table with the status filter and counts, form, delete confirmation and record page.
3. Activity form and `Timeline` on the contact page (log, edit, delete, mark done).

Done when: organizations and contacts meet SC2 and SC3 by hand and in their e2e tests.

### Phase 5: Deals

1. Deals table with expected revenue and the "Late" badge, deal form with the organization required and the contact picker sorted by organization (Concern 10).
2. Deal page with the stage stepper, Won and Lost buttons, late flag by the close date (Concern 5), and timeline.

Done when: deals meet SC2 and SC5, and a stage change from the form or the stepper shows in the timeline.

### Phase 6: Pipeline

1. `board.ts` pure functions for moving a card and the column and board figures, test first.
2. Board with six columns, cards with the probability ring and late line, column headers and figure tiles.
3. Drag and drop with dnd-kit, mouse and keyboard, the drop line, optimistic update and rollback with an error toast.
4. "New deal" per column, "Add deal" at New, search hiding cards with "2 of 3 shown" (R9.7).

Done when: SC4 passes by hand and in its e2e test, including order after a refresh.

### Phase 7: Dashboard

1. Greeting, the four headline tiles.
2. Revenue line chart with the dashed current month, won and lost bars, pipeline donut linking to Pipeline, funnel.
3. Follow-ups panel with mark done, recent activity grid.

Done when: SC6 passes, and the dashboard matches mockup C by eye.

### Phase 8: Polish and proof

1. Contrast check on the text color shades, motion and reduced motion, empty states, tooltips.
2. Full e2e suite, one test per success criterion.
3. A full walkthrough in a real browser as a salesperson, every section and every action, console open (SC8). Fix what it finds.
4. Final `docs/STATUS.md`.

## Risks

| Risk | What could go wrong | How the plan handles it |
|---|---|---|
| Dates move every day | Seed dates are relative to today, so tests about "late", "overdue" and "this month" can pass one day and fail the next, especially near midnight or at a month start | All rules read the date from `clock.py`. Backend tests fix the date. E2E tests check counts the seed guarantees (at least 3 late deals) rather than exact figures that shift with the calendar |
| Card order on the board | Positions drift or clash after many moves, or the optimistic order differs from the server's | One move endpoint renumbers the whole column and returns it. `board.ts` uses the same rule and is unit tested. The e2e test refreshes and checks the order |
| Drag and drop in tests | Playwright drags are flaky with dnd-kit's pointer sensor | Drive the e2e tests through dnd-kit's keyboard support, which also proves R9.3, plus one mouse drag with explicit steps |
| The funnel | History-based figures are easy to get subtly wrong, such as counting a deal twice or counting Lost as later than Won | Pure function in `rules.py` with hand-worked test cases, including a lost deal that reached Proposal |
| Windows | Paths, `uv` on the PATH, killing child processes and line endings differ from Mac and Linux | Phase 0 proves the three commands on Windows before any feature work. Scripts use `concurrently` and `uv run`, never shell-specific syntax |
| Tests touching real data | A misconfigured test writes to `data/accountable.db` | `ACCOUNTABLE_DB` is always set by the test runners to a temporary file, and `conftest.py` refuses to run if it points at the real one |
| SQLite foreign keys | SQLite ignores `ON DELETE SET NULL` unless foreign keys are switched on for each connection | A connect event in `db.py` switches them on, and the delete tests prove the unlinking |
| Offline | A font, icon or chart asset loads from a CDN | Fonts from `@fontsource`, icons from Lucide's package, and an e2e check that no request leaves localhost |
| Brand fidelity | Recharts and Radix defaults look generic and drift from mockup C | Styling the charts and dialogs is part of each phase's done check, compared against the mockup screenshots |
| Seed while running | `npm run seed` drops tables while the server holds a connection | The seed uses the same engine settings and a single transaction. Tested by hand in Phase 1 |
| Scope | The dashboard and board invite extras | Anything not in R1 to R12 goes into a "Later" list in `STATUS.md`, not into the build |

## Proof

`npm test` runs all three suites and fails if any test fails (R1.3). Each phase adds its tests before or with its code.

### Backend unit tests (pytest, `backend/tests/`)

| File | Proves |
|---|---|
| `test_rules.py` | Usual probability per stage. A stage change sets the new probability unless one was sent in the same request (Concern 8). A hand-set probability is kept until the stage changes. Won and Lost set the close date to today unless one was sent, and moving back keeps it. Late is open and before today only. Follow-up state is done, overdue, upcoming (today to 7 days) or scheduled. Expected revenue rounds to whole cents and counts open deals only. Win rate, including "no closed deals". Greeting by hour and overdue count in words |
| `test_funnel.py` | Value reaching each stage from current stage plus history. A lost deal counts up to the stage it reached. Lost never counts as later. Shares kept between stages |
| `test_organizations.py` | Create, read, update, list figures (contact count, open deals, open pipeline). Name required. Website gets `https://`. Delete-impact counts. Delete keeps and unlinks contacts and deals |
| `test_contacts.py` | Create defaults to lead. Email format. Timeline includes their activities and their deals' activities, newest first. Delete unlinks activities and main-contact links, and keeps `subject_name` |
| `test_deals.py` | Organization required on create and update. Value at least 0, probability 0 to 100. A new deal starts at its stage's probability at the top of its column. PATCH with a stage change writes exactly one stage-change entry, a PATCH without one writes none. Delete unlinks activities |
| `test_move.py` | Move within a column and across columns, to the top, middle and end. Positions are 0..n-1 with no gaps afterwards. A move to Won sets the close date and probability. Returns the updated columns. Unknown deal is 404 |
| `test_activities.py` | Contact or deal required. Type must be note, call or email. Stage-change entries can't be created, edited or deleted. Mark done |
| `test_dashboard.py` | Every figure against a small hand-built dataset: this month's revenue, open pipeline, expected revenue, 12-month revenue, win rate, monthly series, won and lost per month, donut by stage, follow-ups ordered overdue then upcoming, the 6 newest activities |
| `test_seed.py` | R12.2 counts and spread, at least 3 late deals, 3 overdue and 3 upcoming follow-ups, history matches every deal's stage, same data on every run apart from dates, reseeding replaces everything |
| `test_db.py` | Foreign keys are on. Tests never point at `data/accountable.db` |

### Frontend unit tests (Vitest and Testing Library)

| File | Proves |
|---|---|
| `lib/format.test.ts` | `US$48,500`, `US$48.5k`, `US$0`, `75%`, `12 Dec 2026`, relative times |
| `lib/stages.test.ts` | Stage order and colors, late and follow-up checks agree with the backend's rules on the same cases |
| `lib/board.test.ts` | Moving a card within and across columns gives the same order as the server. Column and board totals, expected revenue and late count update. Rollback restores the original |
| `lib/validation.test.ts` | Each rule in R4.2 and R4.3 gives the spec's plain message |
| `components/table/DataTable.test.tsx` | Search ignores case across visible columns. Sorting by money, numbers and dates is by value. The arrow flips. Both empty states |
| `components/dialogs/FormDialog.test.tsx` | Field errors show under the field. Backend 422 errors land under the right field. Escape asks first when something changed |
| `components/dialogs/ConfirmDelete.test.tsx` | Names the record and shows the real counts from delete-impact |
| `components/pipeline/Column.test.tsx` | "2 of 3 shown" while searching, figures still count every deal |

### End-to-end tests (Playwright, installed Chrome, `e2e/`)

Each run starts the app against a fresh seeded temporary database. Every test fails on a browser console error.

| File | Success criterion | Steps |
|---|---|---|
| `sc1-start.spec.ts` | SC1 | Open the root address, land on the dashboard, every section shows sample data. No request leaves localhost |
| `sc2-crud.spec.ts` | SC2 | For organizations, contacts and deals: add, search, sort, edit, delete with the confirmation and counts. Each change survives a reload and a backend restart. Invalid input shows the field messages. Deleting an organization leaves its deals showing "No organization". `npm run seed` brings back the sample data |
| `sc3-links.spec.ts` | SC3 | Filter contacts by each status with correct counts. Organization, contact and deal pages show and link to their linked records |
| `sc4-pipeline.spec.ts` | SC4 | Drag a card to another column by keyboard and by mouse, check the stage and probability in the deals table. Drag to Won and see today's close date. Reorder within a column, reload, order kept. Figures change before the server replies. Add a deal in a column, it starts at that stage. Late cards show "Late". A rejected move rolls back with an error |
| `sc5-timeline.spec.ts` | SC5 | Log a note, call and email with a follow-up on a contact and a deal, see them newest first. A stage change adds "Moved from … to …". The follow-up shows on the dashboard as upcoming, an old one as overdue, and disappears when marked done |
| `sc6-dashboard.spec.ts` | SC6 | Dashboard figures match the API's data. Mark a deal won and see this month's revenue and the charts change. Add a follow-up and see it listed and the greeting count change |
| `sc7-look.spec.ts` | SC7 | Every page renders with the brand fonts and tokens, the dashboard has a line chart, a bar chart and the donut, and full-page screenshots are saved for review against mockup C |

### Manual proof (SC8)

Before calling the MVP done, someone uses it end to end in Chrome the way a salesperson would: every section and every action above, each screen checked by eye against mockup C, with the console open and empty of errors. The findings and their fixes go in `docs/STATUS.md`. Passing tests is necessary but not enough.
