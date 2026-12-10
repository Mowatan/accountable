import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import type { ApiError } from "../../api/client";
import { NotFound } from "../../pages/NotFound";

export function useIdParam(): number {
  const { id } = useParams();
  return Number(id);
}

/** Shows the page once the record has loaded, "not found" for a missing one, or a plain error. */
export function Loaded<T>({
  query,
  what,
  children,
}: {
  query: UseQueryResult<T>;
  what: string;
  children: (data: T) => ReactNode;
}) {
  if (query.data) return <>{children(query.data)}</>;
  if (query.isError) {
    if ((query.error as ApiError).status === 404) return <NotFound what={what} />;
    return <p className="panel p-8 text-center text-ink-muted">{(query.error as Error).message}</p>;
  }
  return <p className="p-8 text-center text-ink-muted">Loading…</p>;
}

export interface Fact {
  label: string;
  value: ReactNode;
}

/** The record's name, key facts as label and value pairs, and its actions. */
export function RecordHeader({
  back,
  title,
  badges,
  facts,
  actions,
  children,
}: {
  back: ReactNode;
  title: string;
  badges?: ReactNode;
  facts: Fact[];
  actions: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="panel mb-4 p-6">
      {back}
      <div className="flex items-start justify-between gap-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.01em]">{title}</h1>
          {badges}
        </div>
        <div className="flex shrink-0 items-center gap-2">{actions}</div>
      </div>
      <dl className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-x-6 gap-y-4">
        {facts.map((f) => (
          <div key={f.label}>
            <dt className="text-xs text-ink-muted">{f.label}</dt>
            <dd className="mt-1 font-medium [overflow-wrap:anywhere]">{f.value}</dd>
          </div>
        ))}
      </dl>
      {children}
    </section>
  );
}

export function Muted({ children }: { children: ReactNode }) {
  return <span className="font-normal text-ink-muted">{children}</span>;
}

export function RecordLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="font-medium text-info-text hover:underline" onClick={(e) => e.stopPropagation()}>
      {children}
    </Link>
  );
}

/** A short list of linked records inside a panel, each one a link to its page. */
export function LinkedList<T>({
  items,
  empty,
  to,
  title,
  detail,
  aside,
}: {
  items: T[];
  empty: string;
  to: (item: T) => string;
  title: (item: T) => ReactNode;
  detail?: (item: T) => ReactNode;
  aside?: (item: T) => ReactNode;
}) {
  if (items.length === 0) return <p className="py-4 text-center text-ink-muted">{empty}</p>;
  return (
    <ul className="flex flex-col gap-2">
      {items.map((item, i) => (
        <li key={i}>
          <Link
            to={to(item)}
            className="flex items-center justify-between gap-3 rounded-xl bg-page px-3.5 py-3 transition hover:bg-line"
          >
            <div className="min-w-0">
              <div className="truncate font-medium">{title(item)}</div>
              {detail && <div className="mt-0.5 truncate text-xs text-ink-muted">{detail(item)}</div>}
            </div>
            {aside && <div className="flex shrink-0 items-center gap-2">{aside(item)}</div>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
