# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Testing

Run `npm test` from the repo root before you call any piece of work done, and fix every failure. It runs all three suites, even when an earlier one fails, then prints a PASS or FAIL summary for each. It exits non-zero if any test fails:

- Frontend unit tests: Vitest, in `frontend/src/**/*.test.ts(x)`
- Backend unit tests: pytest, in `backend/tests/`
- End-to-end tests: Playwright in the installed Google Chrome, in `e2e/`, one file per success criterion in `docs/intent.md`. They start their own backend and frontend on spare ports with their own database, so nothing else needs to be running, and your data in `data/` is never touched. Each test fails if the browser console shows an error.

To run some of the suites: `node scripts/test.mjs web`, `api` or `e2e`, or several at once. Passing tests are necessary but not enough: check changes to screens in a real browser too.
