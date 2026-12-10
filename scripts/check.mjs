// Runs every check, even when an earlier one fails, then prints a summary. Exits with 1 if any failed.
//
//   node scripts/check.mjs           everything, as `npm run check`
//   node scripts/check.mjs --quick   everything but the end-to-end tests, as `npm run check:quick`

import { runSteps, TEST_SUITES } from "./steps.mjs";

const quick = process.argv.includes("--quick");

runSteps([
  { name: "Frontend formatting (Prettier)", command: "npm run format:check --workspace frontend" },
  { name: "Frontend lint and complexity (ESLint)", command: "npm run lint --workspace frontend" },
  { name: "Frontend types (tsc)", command: "npm run typecheck --workspace frontend" },
  { name: "Backend formatting (ruff format)", command: "uv run ruff format --check backend" },
  { name: "Backend lint and complexity (ruff check)", command: "uv run ruff check backend" },
  { name: "Backend types (ty)", command: "uv run ty check backend" },
  { name: "Secrets (gitleaks)", command: "node scripts/gitleaks.mjs" },
  TEST_SUITES.web,
  TEST_SUITES.api,
  ...(quick ? [] : [TEST_SUITES.e2e]),
]);
