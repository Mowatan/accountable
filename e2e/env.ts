import path from "node:path";

// The e2e tests run their own backend and frontend on spare ports, against their own database file.
export const REPO_ROOT = path.resolve(__dirname, "..");
export const E2E_DB = path.join(REPO_ROOT, "e2e", ".data", "e2e.db");
// scripts/test.mjs frees these ports if an interrupted run left servers on them; keep both in step.
export const API_PORT = 8765;
export const WEB_PORT = 5765;
export const BASE_URL = `http://127.0.0.1:${WEB_PORT}`;
