import * as Tooltip from "@radix-ui/react-tooltip";
import { Search, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { Toaster } from "sonner";
import { useSearchState } from "./search";

const NAV = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/organizations", label: "Organizations" },
  { to: "/contacts", label: "Contacts" },
  { to: "/deals", label: "Deals" },
  { to: "/pipeline", label: "Pipeline" },
];

export function AppShell() {
  return (
    <Tooltip.Provider delayDuration={300}>
      <div className="mx-auto max-w-[1440px] px-7 pt-4 pb-10">
        <TopBar />
        <main>
          <Outlet />
        </main>
      </div>
      <Toaster
        position="bottom-right"
        toastOptions={{ style: { fontFamily: "var(--font-sans)", color: "var(--ink)", borderRadius: 12 } }}
      />
    </Tooltip.Provider>
  );
}

function TopBar() {
  return (
    <header className="mb-7 flex items-center gap-4 rounded-2xl xl:gap-7 bg-panel py-2.5 pr-3 pl-[18px] shadow-panel">
      <Link to="/" className="flex items-baseline gap-2.5 whitespace-nowrap">
        <b className="text-lg font-bold tracking-[-0.01em]">Accountable</b>
        <i className="hidden font-serif text-[15px] text-ink-muted lg:inline">Your sales, in order</i>
      </Link>
      <nav className="flex gap-1" aria-label="Main">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `rounded-[10px] px-3.5 py-2 font-medium whitespace-nowrap transition ${isActive ? "bg-ink text-white" : "text-ink-muted hover:bg-wash hover:text-ink"}`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
      <TopSearch />
    </header>
  );
}

function TopSearch() {
  const { query, setQuery, placeholder } = useSearchState();
  const input = useRef<HTMLInputElement>(null);

  // "/" jumps to the search box, as in most web apps.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.key === "/" && placeholder && !["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [placeholder]);

  if (!placeholder) return <div className="ml-auto" />;
  return (
    <label className="ml-auto flex min-w-[200px] items-center xl:min-w-[280px] gap-2 rounded-lg bg-page px-3 py-2 text-ink-faint focus-within:ring-2 focus-within:ring-primary">
      <Search className="size-[18px]" aria-hidden />
      <input
        ref={input}
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full bg-transparent text-ink outline-none placeholder:text-ink-faint [&::-webkit-search-cancel-button]:hidden"
      />
      {query && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => setQuery("")}
          className="text-ink-muted hover:text-ink"
        >
          <X className="size-4" />
        </button>
      )}
    </label>
  );
}

export function PageHeader({
  title,
  hint,
  back,
  actions,
}: {
  title: string;
  hint?: ReactNode;
  back?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex items-end justify-between gap-6">
      <div>
        {back}
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.01em]">{title}</h1>
        {hint && <div className="mt-1 text-ink-muted">{hint}</div>}
      </div>
      {actions && <div className="flex items-center gap-3">{actions}</div>}
    </div>
  );
}

export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="mb-2 inline-flex items-center gap-1 text-[13px] font-medium text-info-text hover:underline"
    >
      ← {children}
    </Link>
  );
}

export function Panel({
  title,
  sub,
  actions,
  children,
  className = "",
}: {
  title?: string;
  sub?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel p-[22px] ${className}`}>
      {(title || actions) && (
        <div className="mb-3.5 flex items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-sm font-semibold">{title}</h2>}
            {sub && <div className="mt-1 text-xs text-ink-muted">{sub}</div>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}
