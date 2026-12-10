import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, RouterProvider, type RouteObject } from "react-router-dom";
import { AppShell } from "./components/shell/AppShell";
import { SearchProvider } from "./components/shell/search";
import { ContactPage } from "./pages/ContactPage";
import { Contacts } from "./pages/Contacts";
import { Dashboard } from "./pages/Dashboard";
import { DealPage } from "./pages/DealPage";
import { Deals } from "./pages/Deals";
import { NotFound } from "./pages/NotFound";
import { OrganizationPage } from "./pages/OrganizationPage";
import { Organizations } from "./pages/Organizations";
import { Pipeline } from "./pages/Pipeline";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 10_000, retry: (count, err) => count < 2 && (err as { status?: number }).status !== 404 },
  },
});

/** Every page, inside the app shell. Exported so tests can open any page at its address. */
export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    children: [
      { path: "/", element: <Dashboard /> },
      { path: "/organizations", element: <Organizations /> },
      { path: "/organizations/:id", element: <OrganizationPage /> },
      { path: "/contacts", element: <Contacts /> },
      { path: "/contacts/:id", element: <ContactPage /> },
      { path: "/deals", element: <Deals /> },
      { path: "/deals/:id", element: <DealPage /> },
      { path: "/pipeline", element: <Pipeline /> },
      { path: "*", element: <NotFound /> },
    ],
  },
];

const router = createBrowserRouter(routes);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SearchProvider>
        <RouterProvider router={router} />
      </SearchProvider>
    </QueryClientProvider>
  );
}
