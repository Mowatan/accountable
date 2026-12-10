// Runs every test suite, even when an earlier one fails, then prints a summary.
// Exits with 1 if any suite failed, so `npm test` fails if any test fails.
// The unit tests also fail if their coverage is under 80%.
//
//   node scripts/test.mjs            all suites
//   node scripts/test.mjs web api    only the named ones

import { runSteps, TEST_SUITES } from "./steps.mjs";

const chosen = process.argv.slice(2);
const unknown = chosen.filter((key) => !(key in TEST_SUITES));
if (unknown.length) {
  console.error(`Unknown suite: ${unknown.join(", ")}. Choose from: ${Object.keys(TEST_SUITES).join(", ")}`);
  process.exit(2);
}

runSteps((chosen.length ? chosen : Object.keys(TEST_SUITES)).map((key) => TEST_SUITES[key]));
