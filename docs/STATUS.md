# Status

The MVP is built and every automated test passes. It still needs one person's walkthrough by hand before it's called done (success criterion 8, below).

## How to run it

You need, installed once:

- Node.js 24 or later
- `uv` (https://docs.astral.sh/uv/). It installs Python 3.12 and the backend packages by itself.
- Google Chrome, only to run the end-to-end tests

The first time, from the repo root:

```
npm install
npm run dev
```

Every time after that:

```
npm run dev
```

Then open http://localhost:5173. The app starts on the dashboard, filled with sample data the first time.

Other commands:

- `npm run seed` replaces all data with fresh sample data. It works while the app is running; refresh the page afterwards.
- `npm test` runs the frontend, backend and end-to-end tests. They use their own database file (`e2e/.data/`), never `data/accountable.db`, and work while `npm run dev` is running.

Your data lives in `data/accountable.db`.

## Progress

- Intent clarified (2026-12-07): `docs/changes/mvp/intent.md` covers deleting, required links, form checks, stage probabilities, close dates, the board, sample data and success criteria.
- Spec written (2026-12-07): `docs/spec.md` has requirements R1 to R12, the design, and 16 concerns, each with the answer the build follows.
- Mockups (2026-12-07): mockup C (Studio) chosen, in `docs/mockups/`.
- Plan written (2026-12-07): `docs/changes/mvp/plan.md`.
- Built (2026-12-08), following the plan's nine phases:
  - Phase 0: `npm run dev`, `npm run seed` and `npm test` work on Windows, with fonts bundled so nothing loads from the internet.
  - Phases 1 and 2: the backend's rules, sample data and JSON API.
  - Phases 3 to 7: the app shell, organizations, contacts, deals, pipeline board and dashboard.
  - Phase 8: contrast checks, the end-to-end tests, and a walkthrough in a browser.
- Compared with mockup C (2026-12-08), with Playwright screenshots of the dashboard and pipeline side by side, and fixed what differed:
  - The revenue line is a gentle trend, with the month in progress lower and dashed.
  - Chart month labels are in Instrument Sans.
  - The Won and lost bars fill their panel, with square legend markers.
  - "Dec so far" sits below its point.
  - "New deal" follows the last card in each column.
  - Card dates show the year when it isn't this year.
  
  Kept as the spec says, not as the mockup shows: the search box is hidden on the dashboard (Concern 15) and the Pipeline title is in Instrument Sans (Concern 13).
- `npm test` hardened (2026-12-08): it now runs all three suites even when one fails, prints a PASS or FAIL summary and exits non-zero on any failure (`scripts/test.mjs`). It also stops test servers that an interrupted run left behind. `AGENTS.md` says to run it before calling work done.
- Docs reorganized for future changes (2026-12-08): `docs/spec.md` now describes the whole product as it stands, with the problem statement, the acceptance criteria and the build decisions below folded in. Each change gets its own folder, `docs/changes/<branch name>/`, with its `intent.md` and `plan.md`. The MVP's are in `docs/changes/mvp/`. No code changed.
- Standards linked (2026-12-10): `AGENTS.md` points to `docs/STANDARDS.md`, and `docs/REVIEW.md` has a pass that checks each change against it. The checks it lists, such as `npm run check`, aren't built yet.

## Tests

251 tests, all passing on 2026-12-08:

- Backend, pytest: 135 (`backend/tests/`)
- Frontend, Vitest: 83 (`frontend/src/**/*.test.ts(x)`)
- End-to-end, Playwright in Chrome: 33 (`e2e/`), one file per success criterion from 1 to 7. Each test fails if the browser console shows an error. The SC7 test saves full-page screenshots of every screen to `test-results/screens/` for checking by eye.

## Success criterion 8: still to do by hand

Someone should use the app end to end in Chrome the way a salesperson would, with the console open: every section and every action, each screen checked against mockup C. I did a pass with a headless browser and found nothing broken, but that doesn't replace a person's eyes. Things worth trying by hand that the tests only cover in part: dragging cards on the board with the mouse at different speeds, keyboard dragging (focus a card, Space, arrow keys, Space), and the dashboard's chart tooltips.

## Decisions made during the build

These differed from, or added to, the spec as first written. Each one is small, and all of them are now part of `docs/spec.md`:

- **The funnel counts the furthest stage a deal ever reached.** A deal counts at every stage up to that one. The spec counts a deal at a stage only if a stage-change entry moved it into that stage. The two give different answers when a deal skips a stage, and only this one never shows more value at a later stage than an earlier one.
- **A deal's stage can change without an organization.** The stage stepper and the Mark won and Mark lost buttons work like a drag on the board, so they don't block a deal whose organization was deleted. The edit form still asks for one (R5.2).
- **A deal added straight into Won or Lost closes today,** unless a close date is given.
- **An empty Value means US$0,** since value isn't in R4.2's required list.
- **Pickers are the browser's own select,** not Radix Select. It's simpler, works with the keyboard, and screen readers handle it well.
- **The Deals table opens sorted by stage,** so open deals come first. The Won and Lost columns on the board show the most recently closed first.
- **Numbers sort largest first** on the first click of a column heading, and smallest first on the second.
- **Muted text is Midnight at 72%,** not the spec's 65%, so small text stays above 4.5:1 contrast on white and on the page grey.

## Known issues

- **Brand color pairs below 4.5:1 contrast for small text.** White on Cerulean (the Negotiation pill, 3.96:1), white on Raspberry (Late badges, 3.62:1) and white on the Won green (3.15:1). The brand and the spec set these pairs. They pass the 3:1 level for large text. Changing them is a brand decision.
- **A deal moved back from Won or Lost shows as late,** because it keeps its close date (Concern 5, as agreed).

## Later

Nothing from outside R1 to R12 was built. Ideas noted along the way:

- A "last 90 days" filter for the Won and Lost columns (Concern 14).
- Moving search and sort to the server, if the data grows.
