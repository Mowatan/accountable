import { vi } from "vitest";
import type { Activity, Contact, Dashboard, Deal, Organization, Stage } from "../api/types";

// A small stand-in for the backend, holding its records in memory, so page tests can click through
// the app without a server. It applies only the rules the screens need to show a change.

const PROBABILITY: Record<Stage, number> = { new: 10, qualified: 25, proposal: 50, negotiation: 75, won: 100, lost: 0 };

export function organization(o: Partial<Organization> & { id: number; name: string }): Organization {
  return {
    website: null,
    industry: null,
    notes: null,
    contact_count: 0,
    open_deal_count: 0,
    open_pipeline_cents: 0,
    won_cents: 0,
    ...o,
  };
}

export function contact(c: Partial<Contact> & { id: number; name: string }): Contact {
  return {
    email: null,
    phone: null,
    job_title: null,
    organization_id: null,
    organization_name: null,
    status: "lead",
    ...c,
  };
}

export function deal(d: Partial<Deal> & { id: number; name: string }): Deal {
  const stage = d.stage ?? "new";
  const value = d.value_cents ?? 0;
  const probability = d.probability ?? PROBABILITY[stage];
  return {
    organization_id: null,
    organization_name: null,
    contact_id: null,
    contact_name: null,
    stage,
    value_cents: value,
    probability,
    expected_cents: Math.round((value * probability) / 100),
    close_date: null,
    position: 0,
    late: false,
    ...d,
  };
}

export function activity(a: Partial<Activity> & { id: number; description: string }): Activity {
  return {
    type: "note",
    contact_id: null,
    contact_name: null,
    deal_id: null,
    deal_name: null,
    organization_id: null,
    organization_name: null,
    subject_name: null,
    occurred_at: "2026-12-09T10:00:00",
    follow_up_date: null,
    done: false,
    from_stage: null,
    to_stage: null,
    follow_up_state: null,
    orphaned: false,
    ...a,
  };
}

export function sampleData() {
  const organizations = [
    organization({
      id: 1,
      name: "Acme Corp",
      industry: "Software",
      website: "https://www.acme.example",
      notes: "Key account",
      contact_count: 1,
      open_deal_count: 2,
      open_pipeline_cents: 4_500_000,
      won_cents: 0,
    }),
    organization({ id: 2, name: "Globex", contact_count: 1, won_cents: 1_000_000 }),
  ];
  const contacts = [
    contact({
      id: 1,
      name: "Jo Park",
      email: "jo@acme.example",
      phone: "+1 555-0100",
      job_title: "CFO",
      organization_id: 1,
      organization_name: "Acme Corp",
      status: "lead",
    }),
    contact({ id: 2, name: "Sam Lee", organization_id: 2, organization_name: "Globex", status: "customer" }),
    contact({ id: 3, name: "Ana Ruiz", status: "qualified" }),
  ];
  const deals = [
    deal({
      id: 1,
      name: "Annual contract",
      organization_id: 1,
      organization_name: "Acme Corp",
      contact_id: 1,
      contact_name: "Jo Park",
      stage: "proposal",
      value_cents: 2_500_000,
      close_date: "2027-01-31",
    }),
    deal({
      id: 2,
      name: "Pilot",
      organization_id: 2,
      organization_name: "Globex",
      contact_id: 2,
      contact_name: "Sam Lee",
      stage: "won",
      value_cents: 1_000_000,
      close_date: "2026-11-20",
    }),
    deal({
      id: 3,
      name: "Renewal",
      organization_id: 1,
      organization_name: "Acme Corp",
      stage: "negotiation",
      value_cents: 2_000_000,
      close_date: "2026-12-01",
      late: true,
    }),
    deal({ id: 4, name: "Orphan deal", stage: "new", value_cents: 500_000, position: 0 }),
  ];
  const activities = [
    activity({
      id: 1,
      type: "call",
      description: "Call about the revised quote",
      contact_id: 1,
      contact_name: "Jo Park",
      deal_id: 1,
      deal_name: "Annual contract",
      organization_id: 1,
      organization_name: "Acme Corp",
      occurred_at: "2026-12-01T09:30:00",
      follow_up_date: "2026-12-05",
      follow_up_state: "overdue",
    }),
    activity({
      id: 2,
      type: "stage_change",
      description: "Moved from Qualified to Proposal",
      deal_id: 1,
      deal_name: "Annual contract",
      organization_id: 1,
      organization_name: "Acme Corp",
      occurred_at: "2026-12-08T15:00:00",
      from_stage: "qualified",
      to_stage: "proposal",
    }),
    activity({
      id: 3,
      type: "email",
      description: "Send case studies",
      contact_id: 3,
      contact_name: "Ana Ruiz",
      occurred_at: "2026-12-07T11:00:00",
      follow_up_date: "2026-12-12",
      follow_up_state: "upcoming",
    }),
    activity({
      id: 4,
      type: "note",
      description: "Budget confirmed",
      subject_name: "Old deal",
      orphaned: true,
      occurred_at: "2026-11-02T08:00:00",
      follow_up_date: "2026-11-10",
      done: true,
      follow_up_state: "done",
    }),
  ];
  return { organizations, contacts, deals, activities };
}

export type Data = ReturnType<typeof sampleData>;

export function dashboardFor(data: Data): Dashboard {
  const months = Array.from({ length: 12 }, (_, i) => {
    const month = new Date(2026, i, 1);
    return {
      month: `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`,
      won_cents: 3_000_000 + i * 250_000,
      won_count: i % 3,
      lost_count: i % 2,
      partial: i === 11,
    };
  });
  return {
    now: "2026-12-10T11:00:00",
    greeting: { salutation: "Good morning.", phrase: "One follow-up", rest: "is overdue." },
    headline: {
      won_this_month_cents: 1_000_000,
      won_this_month_count: 1,
      open_pipeline_cents: 5_000_000,
      open_count: 3,
      expected_cents: 2_800_000,
      won_12m_cents: 42_000_000,
      won_12m_count: 12,
      lost_12m_count: 6,
      win_rate: 67,
      late_count: 1,
    },
    months,
    pipeline: [
      { stage: "new", count: 1, probability: 10, value_cents: 500_000, expected_cents: 50_000 },
      { stage: "qualified", count: 0, probability: 25, value_cents: 0, expected_cents: 0 },
      { stage: "proposal", count: 1, probability: 50, value_cents: 2_500_000, expected_cents: 1_250_000 },
      { stage: "negotiation", count: 1, probability: 75, value_cents: 2_000_000, expected_cents: 1_500_000 },
    ],
    funnel: [
      { stage: "new", value_cents: 6_000_000, deals: 4, kept_pct: null },
      { stage: "qualified", value_cents: 5_500_000, deals: 3, kept_pct: 92 },
      { stage: "proposal", value_cents: 5_500_000, deals: 3, kept_pct: 100 },
      { stage: "negotiation", value_cents: 3_000_000, deals: 2, kept_pct: 55 },
      { stage: "won", value_cents: 0, deals: 0, kept_pct: null },
    ],
    follow_ups: data.activities.filter((a) => a.follow_up_state === "overdue" || a.follow_up_state === "upcoming"),
    overdue_count: 1,
    recent_activity: data.activities,
  };
}

type Reply = [status: number, body?: unknown];

/**
 * Stubs fetch with the fake backend. `respond` makes one route answer differently from then on,
 * such as a 422 for a form's server-side check. `requests` records what the app sent.
 */
export function fakeApi(data: Data = sampleData()) {
  const overrides = new Map<string, Reply>();
  const requests: { method: string; path: string; body: unknown }[] = [];
  let dashboard = dashboardFor(data);
  let nextId = 100;

  const find = <T extends { id: number }>(list: T[], id: number) => list.find((r) => r.id === id);
  const notFound: Reply = [404, { detail: "Not found" }];
  type Call = { method: string; id: number; extra?: string; body: Record<string, unknown> };

  function organizations({ method, id, extra, body }: Call): Reply {
    if (!id) {
      if (method === "GET") return [200, data.organizations];
      const created = organization({ id: nextId++, name: String(body.name), ...body });
      data.organizations.push(created);
      return [201, created];
    }
    const org = find(data.organizations, id);
    if (!org) return notFound;
    const contacts = data.contacts.filter((c) => c.organization_id === id);
    const deals = data.deals.filter((d) => d.organization_id === id);
    if (extra === "delete-impact") return [200, { name: org.name, contacts: contacts.length, deals: deals.length }];
    if (method === "PATCH") return [200, Object.assign(org, body)];
    if (method === "DELETE") {
      data.organizations = data.organizations.filter((o) => o.id !== id);
      return [204];
    }
    return [200, { ...org, contacts, deals }];
  }

  function contacts({ method, id, extra, body }: Call): Reply {
    if (!id) {
      if (method === "GET") return [200, data.contacts];
      const created = contact({ id: nextId++, name: String(body.name), ...body });
      data.contacts.push(created);
      return [201, created];
    }
    const person = find(data.contacts, id);
    if (!person) return notFound;
    const deals = data.deals.filter((d) => d.contact_id === id);
    const timeline = data.activities.filter((a) => a.contact_id === id);
    if (extra === "delete-impact")
      return [200, { name: person.name, activities: timeline.length, deals: deals.length }];
    if (method === "PATCH") return [200, Object.assign(person, body)];
    if (method === "DELETE") {
      data.contacts = data.contacts.filter((c) => c.id !== id);
      return [204];
    }
    return [200, { ...person, deals, timeline }];
  }

  function deals({ method, id, extra, body }: Call): Reply {
    if (!id) {
      if (method === "GET") return [200, data.deals];
      const created = deal({ id: nextId++, name: String(body.name), ...body });
      data.deals.push(created);
      return [201, created];
    }
    const found = find(data.deals, id);
    if (!found) return notFound;
    const timeline = data.activities.filter((a) => a.deal_id === id);
    if (extra === "delete-impact") return [200, { name: found.name, activities: timeline.length }];
    if (extra === "move") {
      const stage = body.stage as Stage;
      Object.assign(found, { stage, probability: PROBABILITY[stage] });
      return [200, data.deals];
    }
    if (method === "PATCH") return [200, Object.assign(found, body)];
    if (method === "DELETE") {
      data.deals = data.deals.filter((d) => d.id !== id);
      return [204];
    }
    return [200, { ...found, timeline }];
  }

  function activities({ method, id, body }: Call): Reply {
    if (!id) {
      const created = activity({ id: nextId++, description: String(body.description), ...body });
      data.activities.unshift(created);
      dashboard = dashboardFor(data);
      return [201, created];
    }
    const found = find(data.activities, id);
    if (!found) return notFound;
    if (method === "DELETE") {
      data.activities = data.activities.filter((a) => a.id !== id);
      return [204];
    }
    Object.assign(found, body, body.done ? { follow_up_state: "done" } : {});
    dashboard = dashboardFor(data);
    return [200, found];
  }

  const resources: Record<string, (call: Call) => Reply> = { organizations, contacts, deals, activities };

  function handle(method: string, path: string, body: Record<string, unknown>): Reply {
    if (path === "/api/dashboard") return [200, dashboard];
    const [resource, id, extra] = path.split("/").slice(2); // "/api/deals/1/move" → deals, 1, move
    return resources[resource]?.({ method, id: Number(id ?? 0), extra, body }) ?? notFound;
  }

  const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const path = typeof input === "string" ? input : input instanceof URL ? input.pathname : input.url;
    const method = init?.method ?? "GET";
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    requests.push({ method, path, body });
    const [status, reply] = overrides.get(`${method} ${path}`) ?? handle(method, path, body ?? {});
    return new Response(status === 204 ? null : JSON.stringify(reply), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);

  return {
    data,
    requests,
    /** The requests sent to one method and path, newest last. */
    sent: (method: string, path: string) => requests.filter((r) => r.method === method && r.path === path),
    respond: (route: string, status: number, body?: unknown) => overrides.set(route, [status, body]),
    setDashboard: (change: (d: Dashboard) => Dashboard) => {
      dashboard = change(dashboard);
    },
  };
}
