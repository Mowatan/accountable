# Status

The MVP is built and every automated test passes. It still needs one person's walkthrough by hand before it's called done (success criterion 8, below).

## How to run it

You need, installed once:

- Node.js 24 or later
- `uv` (https://docs.astral.sh/uv/). It installs Python 3.12 and the backend packages by itself.
- Google Chrome, only to run the end-to-end tests
- gitleaks, only for `npm run check`: `brew install gitleaks` on a Mac, `winget install -e --id Gitleaks.Gitleaks` on Windows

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
- `npm test` runs the frontend, backend and end-to-end tests, and fails if the unit tests cover less than 80%. They use their own database file (`e2e/.data/`), never `data/accountable.db`, and work while `npm run dev` is running.
- `npm run check` runs every code check, then `npm test`: formatting, lint and complexity, types, and secrets. `npm run check:quick` skips the end-to-end tests. `npm run format` fixes the formatting.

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
- `npm run check` added (2026-12-10), with `npm run check:quick` and `npm run format` (R1.7, and Checks in `docs/spec.md`). Everything it found is fixed, without loosening any rule:
  - Formatting: Prettier and ruff format reformatted the code, at 120 characters a line. `.gitattributes` keeps LF line endings in every checkout, so a Windows clone passes the formatting check.
  - Complexity: `seed()` is split into one function per kind of record (the sample data comes out byte for byte the same), and the three bigger forms get their defaults from a function and share a `LoadedSelect`.
  - Types: request models are read-only once parsed, and inserts return their new id with `RETURNING`.
  - Accessibility: dialogs move focus with Radix's `onOpenAutoFocus` instead of `autoFocus`. A deal card's drag handle is now a button inside its list item, and Enter opens the deal, as a click does. The funnel's stages are buttons, so their figures show on keyboard focus. The table's Edit and Delete buttons stop their own click, instead of a wrapper that only listened for clicks.
  - The board's drop no longer resets state from an effect.
  - Coverage: frontend unit tests went from 34% to 97% of statements (147 tests), with every page opened at its address against a fake backend. Backend coverage is 97% of lines and branches.
  - Two bugs the new tests found: changing a deal's stage in its form and back again kept the in-between stage's probability and saved it, and the board's animated figures could count backwards for a frame. Both are fixed, with tests.
- Hooks added (2026-12-10):
  - A lefthook pre-commit hook (`lefthook.yml`) formats the staged files, then runs lint, types and gitleaks on them, in about 9 seconds. `npm install` installs it. Tested by running `.git/hooks/pre-commit` against staged test files: it reformatted and re-staged a badly formatted file, kept a file's unstaged changes out of the commit, and failed on a lint error, a type error, a staged fake key, and a missing gitleaks (with how to install it).
  - A Claude Code Stop hook runs `npm run check:quick` when Claude finishes a turn and sends the failures back once. Tested by piping the hook's input to it: with a broken file it blocked and listed only the failed steps; with `stop_hook_active` set it let Claude stop.
  - A Claude Code PreToolUse hook blocks edits to `.env` through the file tools, Bash and PowerShell. Tested with 16 inputs (edits blocked, `.env.example` and reads allowed), and live: a shell write to `.env` was blocked in the session.
- CI added (2026-12-10): `.github/workflows/ci.yml` runs one job, `check`, on every push to any branch. It installs gitleaks and scans the repo first, then installs Node and uv and runs `npm run check`, with the Google Chrome already on GitHub's runner. If the run fails, it uploads the Playwright report. It uses no secrets. Playwright now writes an HTML report to `playwright-report/` so there's a report to upload. Tested locally: the workflow parses and has the requested trigger, job and step order. Its gitleaks install step, run in Git Bash, downloaded the release, matched its checksum and unpacked the binary, and it failed on a tampered download and on a missing version. `npm run check` passes with the new report. It hasn't run on GitHub yet; the first push will run it.
- CI made quicker (2026-12-16): `.github/workflows/ci.yml` now runs `npm run check:quick`, so it leaves out the end-to-end tests. The step that uploaded the Playwright report on failure is gone, since `check:quick` writes no report. The end-to-end tests now run only in `npm run check` on this computer, and `AGENTS.md` says to run it before every merge. `AGENTS.md`, `docs/spec.md` and a comment in `e2e/playwright.config.ts` say so. It hasn't run on GitHub yet; the next push will run it.
- Improvement step added (2026-12-10): `docs/IMPROVE.md` says how to improve the harness after each change, and `AGENTS.md` says to follow it at Deploy, after the review fixes and before the merge.
- Subagents added (2026-12-16), in `.claude/agents/`, both on Sonnet:
  - `reviewer` reviews the branch's changes against `docs/REVIEW.md` and reports findings as Important or Nits. It has Read, Grep, Glob and Bash, and its instructions limit Bash to commands that only read, such as `git diff`, `git log` and `git show`.
  - `ui-check` opens each page of the running app with the Playwright MCP server, screenshots it and checks it against the brand skill and `docs/spec.md`. It has no shell or file-writing tools. It names its screenshots `.playwright-mcp/<name>.png`, since a plain filename lands in the repo root.

## Tests

315 tests, all passing on 2026-12-10, and `npm run check` passes:

- Backend, pytest: 135 (`backend/tests/`), 97% coverage
- Frontend, Vitest: 147 (`frontend/src/**/*.test.ts(x)`), 97% coverage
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
- **One `eslint-disable` comment** stays, from before the checks, in `frontend/src/components/table/DataTable.tsx`. Adding `numeric` to TanStack Table's `ColumnMeta` has to repeat its type parameters, which typescript-eslint reports as unused. Replacing the `meta.numeric` flag with a list of numeric columns passed to the table would remove it.
- **ESLint shows one warning:** React Hooks' rules say TanStack Table's `useReactTable` can't be memoized by the React Compiler. The app doesn't use the compiler, and warnings don't fail the check.

## Later

Nothing from outside R1 to R12 was built. Ideas noted along the way:

- A "last 90 days" filter for the Won and Lost columns (Concern 14).
- Moving search and sort to the server, if the data grows.
