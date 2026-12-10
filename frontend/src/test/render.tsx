import * as Tooltip from "@radix-ui/react-tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";

/** Renders with the providers the app's components expect. */
export function renderWithApp(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Tooltip.Provider>{ui}</Tooltip.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** Answers fetch calls by path. Each handler returns [status, body]. */
export function mockApi(routes: Record<string, (init?: RequestInit) => [number, unknown]>) {
  const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.pathname : input.url;
    const method = init?.method ?? "GET";
    const handler = routes[`${method} ${url}`];
    if (!handler) throw new Error(`No mock for ${method} ${url}`);
    const [status, body] = handler(init);
    return new Response(status === 204 ? null : JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
