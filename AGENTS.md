# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. It describes the whole product as it stands today
- `docs/changes/<branch name>/`: one folder per change, named after its git branch, holding that change's `intent.md` (what it's for) and `plan.md` (how it gets built)
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the code quality checks every change must pass
- `docs/STATUS.md`: what's done so far

Only read the current change's folder, the one named after the branch you're on. The other folders record past changes; `docs/spec.md` already describes what they built, so don't read them.

Update `docs/STATUS.md` when you finish a piece of work

## Testing

Run `npm test` from the repo root before you call any piece of work done, and fix every failure. It runs all three suites, even when an earlier one fails, then prints a PASS or FAIL summary for each. It exits non-zero if any test fails:

- Frontend unit tests: Vitest, in `frontend/src/**/*.test.ts(x)`
- Backend unit tests: pytest, in `backend/tests/`
- End-to-end tests: Playwright in the installed Google Chrome, in `e2e/`, one file per acceptance criterion in `docs/spec.md`. They start their own backend and frontend on spare ports with their own database, so nothing else needs to be running, and your data in `data/` is never touched. Each test fails if the browser console shows an error.

To run some of the suites: `node scripts/test.mjs web`, `api` or `e2e`, or several at once. Passing tests are necessary but not enough: check changes to screens in a real browser too.
