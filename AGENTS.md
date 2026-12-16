# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. It describes the whole product as it stands today
- `docs/changes/<branch name>/`: one folder per change, named after its git branch, holding that change's `intent.md` (what it's for) and `plan.md` (how it gets built)
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the code quality checks every change must pass
- `docs/STATUS.md`: what's done so far
- `docs/IMPROVE.md`: follow it at Deploy, after the review fixes and before the merge

Only read the current change's folder, the one named after the branch you're on. The other folders record past changes; `docs/spec.md` already describes what they built, so don't read them.

Update `docs/STATUS.md` when you finish a piece of work

## Checks

Run `npm run check` from the repo root before you call any piece of work done, and fix every failure. Don't weaken, switch off or work around a rule to pass, such as with a new `eslint-disable`, `noqa` or `type: ignore` comment. If a rule doesn't suit this project, ask the user first. `npm run check` runs every step, even when an earlier one fails, then prints a PASS or FAIL summary for each. It exits non-zero if any step fails:

- Frontend: Prettier, ESLint (recommended TypeScript, React Hooks and accessibility rules, and a complexity of at most 15 per function) and tsc
- Backend: ruff format, ruff check (its default rules, and a complexity of at most 15 per function with C901) and ty
- gitleaks: every commit on every branch, and the files on disk that git doesn't ignore. Local keys go in the git-ignored `.env`. gitleaks must be installed (`brew install gitleaks`, or `winget install -e --id Gitleaks.Gitleaks` on Windows).
- `npm test`: every test suite, below. The unit tests also fail if their coverage is under 80%.

`npm run check:quick` runs the same steps without the end-to-end tests. `npm run format` fixes the formatting.

CI (`.github/workflows/ci.yml`) runs gitleaks, then `npm run check:quick`, on every push to any branch. It leaves out the end-to-end tests, so a passing CI run doesn't replace `npm run check` on your own computer: run it before every merge.

## Hooks

- **Pre-commit (lefthook, `lefthook.yml`):** formats the staged files and stages the result, then runs ESLint, ruff check, tsc, ty and gitleaks on what's staged. `npm install` installs it. If it fails, fix the cause; don't skip it with `--no-verify`.
- **Claude Code, when you finish a turn (`.claude/hooks/check-on-stop.mjs`):** runs `npm run check:quick` and, if anything fails, sends you the failures to fix. It blocks once, so after fixing, run `npm run check:quick` yourself to confirm it passes.
- **Claude Code, before a tool runs (`.claude/hooks/protect-env.mjs`):** blocks any edit to `.env`. The user writes it themselves.

## Testing

`npm test` runs all three suites, even when an earlier one fails, then prints a PASS or FAIL summary for each. It exits non-zero if any test fails:

- Frontend unit tests: Vitest, in `frontend/src/**/*.test.ts(x)`, with at least 80% coverage of statements, branches, functions and lines. Page tests open the app at an address with `renderApp` (`frontend/src/test/app.tsx`) against a fake backend (`frontend/src/test/fakeApi.ts`).
- Backend unit tests: pytest, in `backend/tests/`, with at least 80% coverage of lines and branches
- End-to-end tests: Playwright in the installed Google Chrome, in `e2e/`, one file per acceptance criterion in `docs/spec.md`. They start their own backend and frontend on spare ports with their own database, so nothing else needs to be running, and your data in `data/` is never touched. Each test fails if the browser console shows an error. The HTML report, with a trace of each failed test, goes to `playwright-report/`: open it with `npx playwright show-report playwright-report`.

To run some of the suites: `node scripts/test.mjs web`, `api` or `e2e`, or several at once. Passing tests are necessary but not enough: check changes to screens in a real browser too.
