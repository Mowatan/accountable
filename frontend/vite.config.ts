/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The e2e tests run their own backend on a spare port and point the proxy at it.
const apiPort = process.env.ACCOUNTABLE_API_PORT ?? "8000";
const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173);

// Says plainly where to open the app once the dev server is up.
const printAddress = {
  name: "accountable-print-address",
  configureServer(server: { httpServer: { once: (e: string, f: () => void) => void } | null }) {
    server.httpServer?.once("listening", () => {
      setTimeout(
        () =>
          console.log(`
  Accountable is running. Open http://localhost:${webPort}
`),
        50,
      );
    });
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), printAddress],
  server: {
    host: "127.0.0.1",
    port: webPort,
    strictPort: true,
    proxy: {
      "/api": `http://127.0.0.1:${apiPort}`,
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    css: false,
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/test/**"],
      reporter: ["text-summary", "html"],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
});
