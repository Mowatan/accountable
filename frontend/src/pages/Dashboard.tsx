import { parseISO } from "date-fns";
import { Briefcase, Check, Columns3, LayoutGrid, Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDashboard } from "../api/hooks";
import type { Activity, Dashboard as Data } from "../api/types";
import { ActivityIcon } from "../components/badges/Badges";
import { Funnel, PipelineDonut, RevenueChart, WonLostChart } from "../components/charts/Charts";
import { ActivityForm } from "../components/forms/ActivityForm";
import { Panel } from "../components/shell/AppShell";
import { MarkDone } from "../components/timeline/Timeline";
import { Button } from "../components/ui/Button";
import { dayMonth, longDate, money, monthLong, relativeTime } from "../lib/format";
import { ACTIVITY_TYPES } from "../lib/stages";

export function Dashboard() {
  const dashboard = useDashboard();
  const [logging, setLogging] = useState(false);

  if (!dashboard.data) {
    return (
      <p className="p-8 text-center text-ink-muted">
        {dashboard.isError ? (dashboard.error as Error).message : "Loading…"}
      </p>
    );
  }
  const d = dashboard.data;

  return (
    <>
      <div className="mb-5 flex items-end justify-between gap-6">
        <div>
          <h1 className="font-serif text-[44px] leading-[1.05] font-normal tracking-[-0.01em]" data-testid="greeting">
            {d.greeting.salutation} <em className="text-primary-text">{d.greeting.phrase}</em> {d.greeting.rest}
          </h1>
          <div className="mt-1.5 text-ink-muted">{longDate(parseISO(d.now))}</div>
        </div>
        <Button icon={<Plus className="size-4" />} onClick={() => setLogging(true)}>
          Log activity
        </Button>
      </div>

      <div className="grid grid-cols-12 gap-4">
        <Headline d={d} />

        <Panel title="Revenue won" sub="By month, last 12 months" className="col-span-8">
          <RevenueChart months={d.months} />
        </Panel>
        <Panel title="Follow-ups" sub="Overdue first, then the next 7 days" className="col-span-4">
          <FollowUps items={d.follow_ups} />
        </Panel>

        <Panel title="Open pipeline" sub="Value by stage" className="col-span-5">
          <OpenPipeline d={d} />
        </Panel>
        <Panel title="Sales funnel" sub="Value reaching each stage" className="col-span-4">
          <Funnel funnel={d.funnel} />
        </Panel>
        <Panel title="Won and lost" sub="Deals per month" className="col-span-3">
          <WonLostChart months={d.months} />
        </Panel>

        <Panel title="Recent activity" sub="Notes, calls, emails and stage changes" className="col-span-12">
          <RecentActivity items={d.recent_activity} />
        </Panel>
      </div>

      {logging && <ActivityForm onClose={() => setLogging(false)} />}
    </>
  );
}

function OpenPipeline({ d }: { d: Data }) {
  const navigate = useNavigate();
  return <PipelineDonut pipeline={d.pipeline} onOpenStage={() => navigate("/pipeline")} />;
}

function Tile({
  label,
  icon,
  value,
  detail,
  feature = false,
  testId,
}: {
  label: string;
  icon: ReactNode;
  value: string;
  detail: ReactNode;
  feature?: boolean;
  testId: string;
}) {
  return (
    <div className={`col-span-3 rounded-[18px] p-[22px] shadow-panel ${feature ? "bg-ink text-white" : "bg-panel"}`}>
      <div className={`flex items-center justify-between text-[13px] ${feature ? "text-mist" : "text-ink-muted"}`}>
        {label}
        <span
          className={`grid size-[30px] place-items-center rounded-[10px] ${feature ? "bg-primary/20 text-primary" : "bg-wash text-ink"}`}
        >
          {icon}
        </span>
      </div>
      <div className="num mt-2.5 mb-1.5 text-[30px] font-semibold tracking-[-0.02em]" data-testid={testId}>
        {value}
      </div>
      <div className={`text-xs ${feature ? "text-mist" : "text-ink-muted"}`}>{detail}</div>
    </div>
  );
}

function Headline({ d }: { d: Data }) {
  const h = d.headline;
  const thisMonth = monthLong(d.months[d.months.length - 1].month).split(" ")[0];
  const deals = (n: number) => `${n} ${n === 1 ? "deal" : "deals"}`;
  return (
    <>
      <Tile
        feature
        label="Revenue won this month"
        icon={<Check className="size-4" />}
        value={money(h.won_this_month_cents)}
        testId="won-this-month"
        detail={
          <>
            {thisMonth} so far · <span className="font-semibold text-[#6EF0CB]">{deals(h.won_this_month_count)}</span>
          </>
        }
      />
      <Tile
        label="Open pipeline"
        icon={<Columns3 className="size-4" />}
        value={money(h.open_pipeline_cents)}
        detail={`${h.open_count} open ${h.open_count === 1 ? "deal" : "deals"}`}
        testId="open-pipeline"
      />
      <Tile
        label="Expected revenue"
        icon={<LayoutGrid className="size-4" />}
        value={money(h.expected_cents)}
        detail="Value × probability"
        testId="expected-revenue"
      />
      <Tile
        label="Won, last 12 months"
        icon={<Briefcase className="size-4" />}
        value={money(h.won_12m_cents)}
        testId="won-12m"
        detail={h.win_rate === null ? "No closed deals yet" : `${deals(h.won_12m_count)} · ${h.win_rate}% win rate`}
      />
    </>
  );
}

/** What an activity is about, and where it links to. */
function subject(a: Activity): { label: string; to: string | null } {
  if (a.deal_id && a.deal_name) return { label: a.deal_name, to: `/deals/${a.deal_id}` };
  if (a.contact_id && a.contact_name) return { label: a.contact_name, to: `/contacts/${a.contact_id}` };
  return { label: `${a.subject_name ?? "Unknown"} (deleted)`, to: null };
}

function FollowUps({ items }: { items: Activity[] }) {
  if (items.length === 0)
    return <p className="py-8 text-center text-ink-muted">No follow-ups due. Log an activity to add one.</p>;
  return (
    <ul
      className="-mr-2 flex max-h-[352px] flex-col gap-2 overflow-y-auto pr-2"
      aria-label="Follow-ups"
      data-testid="follow-ups"
    >
      {items.map((a) => {
        const overdue = a.follow_up_state === "overdue";
        const [day, month] = dayMonth(a.follow_up_date!).split(" ");
        const about = subject(a);
        return (
          <li
            key={a.id}
            className="grid grid-cols-[44px_1fr_auto] items-center gap-3 rounded-xl bg-page p-2.5"
            data-state={a.follow_up_state}
          >
            <div
              className={`grid size-11 place-items-center rounded-[10px] text-center text-[11px] leading-tight ${overdue ? "bg-alert text-white" : "bg-panel text-ink-muted"}`}
            >
              <span>
                <b className={`num block text-[15px] font-semibold ${overdue ? "text-white" : "text-ink"}`}>{day}</b>
                {month}
              </span>
            </div>
            <div className="min-w-0">
              <div className="truncate font-medium">{a.description}</div>
              <div className="truncate text-xs text-ink-muted">
                {about.to ? (
                  <Link to={about.to} className="hover:underline">
                    {about.label}
                  </Link>
                ) : (
                  about.label
                )}
                {a.organization_name && ` · ${a.organization_name}`}
                {overdue && <span className="font-semibold text-alert-text"> · Overdue</span>}
              </div>
            </div>
            <MarkDone activity={a} />
          </li>
        );
      })}
    </ul>
  );
}

function RecentActivity({ items }: { items: Activity[] }) {
  if (items.length === 0)
    return (
      <p className="py-8 text-center text-ink-muted">
        Nothing has happened yet. Log a note, call or email to see it here.
      </p>
    );
  return (
    <ul className="grid grid-cols-3 gap-3" data-testid="recent-activity">
      {items.map((a) => {
        const about = subject(a);
        return (
          <li key={a.id} className="rounded-xl bg-page p-3.5">
            <div className="mb-2 flex items-center justify-between text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                <ActivityIcon type={a.type} />
                {ACTIVITY_TYPES[a.type].label}
              </span>
              <time dateTime={a.occurred_at}>{relativeTime(a.occurred_at)}</time>
            </div>
            <div className="mb-1 truncate font-medium">{a.description}</div>
            <div className="truncate text-xs text-info-text">
              {about.to ? (
                <Link to={about.to} className="hover:underline">
                  {about.label}
                </Link>
              ) : (
                <span className="text-ink-muted">{about.label}</span>
              )}
              {a.organization_name && ` · ${a.organization_name}`}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
