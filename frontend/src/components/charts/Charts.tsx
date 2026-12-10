import * as Tooltip from "@radix-ui/react-tooltip";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Dashboard } from "../../api/types";
import { COLORS, STAGE_HEX } from "../../lib/colors";
import { money, moneyShort, monthLabel, monthLong, percent } from "../../lib/format";
import { STAGE } from "../../lib/stages";

// Figures on axes are in the mono font; month names are words, so they're in the sans.
const AXIS = { fontSize: 11, fontFamily: "JetBrains Mono", fill: COLORS.inkMuted };
const MONTH_AXIS = { fontSize: 11, fontFamily: "Instrument Sans", fill: COLORS.inkMuted };

function ChartTip({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div className="rounded-lg bg-ink px-3 py-2 text-xs text-white shadow-lift">
      <div className="text-mist">{title}</div>
      {lines.map((l) => (
        <div key={l} className="num text-[13px] font-semibold">
          {l}
        </div>
      ))}
    </div>
  );
}

/** Revenue won per month, last 12 months. The month in progress is dashed, so it doesn't read as a crash. */
export function RevenueChart({ months }: { months: Dashboard["months"] }) {
  const last = months.length - 1;
  const inProgress = months[last]?.partial ?? false;
  // Two series: the solid line up to last month, and a dashed one from last month to this month.
  const data = months.map((m, i) => ({
    ...m,
    label: monthLabel(m.month),
    solid: inProgress && i === last ? null : m.won_cents,
    dashed: inProgress && i >= last - 1 ? m.won_cents : null,
  }));
  return (
    <div
      className="h-[340px]"
      data-testid="revenue-chart"
      role="img"
      aria-label="Line chart of revenue won by month, last 12 months"
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 16, right: 16, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={COLORS.primary} stopOpacity={0.28} />
              <stop offset="100%" stopColor={COLORS.primary} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={COLORS.line} />
          <XAxis dataKey="label" tick={MONTH_AXIS} axisLine={false} tickLine={false} />
          <YAxis
            tick={AXIS}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v: number) => moneyShort(v)}
            width={64}
          />
          <ChartTooltip
            cursor={{ stroke: COLORS.inkFaint, strokeDasharray: "3 3" }}
            content={({ active, payload }) => {
              const p = payload?.[0]?.payload as (typeof data)[number] | undefined;
              if (!active || !p) return null;
              return (
                <ChartTip
                  title={p.partial ? `${monthLong(p.month)} so far` : monthLong(p.month)}
                  lines={[money(p.won_cents), `${p.won_count} ${p.won_count === 1 ? "deal" : "deals"} won`]}
                />
              );
            }}
          />
          <Area
            type="monotone"
            dataKey="solid"
            stroke={COLORS.primaryText}
            strokeWidth={2.5}
            fill="url(#revenue-fill)"
            connectNulls={false}
            activeDot={{ r: 5, fill: COLORS.primary, stroke: "#fff", strokeWidth: 2 }}
            dot={false}
            isAnimationActive={false}
          />
          <Area
            type="monotone"
            dataKey="dashed"
            stroke={COLORS.primaryText}
            strokeWidth={2}
            strokeDasharray="4 5"
            fill="none"
            dot={(props: { cx?: number; cy?: number; index?: number }) =>
              inProgress && props.index === last ? (
                <g key="so-far">
                  <circle cx={props.cx} cy={props.cy} r={5} fill="#fff" stroke={COLORS.primaryText} strokeWidth={2} />
                  {/* Below and to the left, clear of the dashed line coming in from above, unless that
                      would run into the month labels at the bottom. */}
                  <text
                    x={(props.cx ?? 0) - 8}
                    y={(props.cy ?? 0) > 260 ? (props.cy ?? 0) - 12 : (props.cy ?? 0) + 20}
                    textAnchor="end"
                    fontSize={11}
                    fontFamily="Instrument Sans"
                    fill={COLORS.inkMuted}
                  >
                    {monthLabel(months[last].month)} so far
                  </text>
                </g>
              ) : (
                <g key={`none-${props.index}`} />
              )
            }
            activeDot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Deals won and lost per month, side by side, last 6 months. */
export function WonLostChart({ months }: { months: Dashboard["months"] }) {
  const data = months
    .slice(-6)
    .map((m) => ({ label: monthLabel(m.month), month: m.month, won: m.won_count, lost: m.lost_count }));
  return (
    <>
      <div
        className="h-[210px]"
        data-testid="won-lost-chart"
        role="img"
        aria-label="Bar chart of deals won and lost per month, last 6 months"
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: -24 }} barGap={2}>
            <CartesianGrid vertical={false} stroke={COLORS.line} />
            <XAxis dataKey="label" tick={MONTH_AXIS} axisLine={false} tickLine={false} />
            {/* Top out at the busiest month (at least 2), so a quiet year still fills the panel. */}
            <YAxis
              allowDecimals={false}
              domain={[0, (max: number) => Math.max(2, max)]}
              tick={AXIS}
              axisLine={false}
              tickLine={false}
            />
            <ChartTooltip
              cursor={{ fill: "rgba(7,59,76,0.04)" }}
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as (typeof data)[number] | undefined;
                if (!active || !p) return null;
                return <ChartTip title={monthLong(p.month)} lines={[`${p.won} won`, `${p.lost} lost`]} />;
              }}
            />
            <Bar dataKey="won" fill={COLORS.primary} radius={[4, 4, 0, 0]} maxBarSize={14} isAnimationActive={false} />
            <Bar dataKey="lost" fill={COLORS.lost} radius={[4, 4, 0, 0]} maxBarSize={14} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex gap-3.5 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-[2px] bg-primary" /> Won
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-[2px]" style={{ background: COLORS.lost }} /> Lost
        </span>
        <span className="ml-auto">Last 6 months</span>
      </div>
    </>
  );
}

/** Open pipeline value by stage as a donut, with a legend of counts, probabilities and expected revenue. */
export function PipelineDonut({ pipeline, onOpenStage }: { pipeline: Dashboard["pipeline"]; onOpenStage: () => void }) {
  const total = pipeline.reduce((s, p) => s + p.value_cents, 0);
  const count = pipeline.reduce((s, p) => s + p.count, 0);
  const parts = pipeline.filter((p) => p.value_cents > 0);
  return (
    <div className="grid grid-cols-[200px_1fr] items-center gap-5" data-testid="pipeline-donut">
      <div className="relative size-[200px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={parts.length ? parts : [{ stage: "new", value_cents: 1 }]}
              dataKey="value_cents"
              nameKey="stage"
              innerRadius={74}
              outerRadius={98}
              paddingAngle={parts.length > 1 ? 1.5 : 0}
              startAngle={90}
              endAngle={-270}
              stroke="none"
              isAnimationActive={false}
              onClick={onOpenStage}
              className="cursor-pointer"
            >
              {(parts.length ? parts : [{ stage: "new" as const }]).map((p) => (
                <Cell key={p.stage} fill={parts.length ? STAGE_HEX[p.stage] : COLORS.line} />
              ))}
            </Pie>
            {parts.length > 0 && (
              <ChartTooltip
                content={({ active, payload }) => {
                  const p = payload?.[0]?.payload as Dashboard["pipeline"][number] | undefined;
                  if (!active || !p) return null;
                  return (
                    <ChartTip
                      title={STAGE[p.stage].label}
                      lines={[money(p.value_cents), `${money(p.expected_cents)} expected`]}
                    />
                  );
                }}
              />
            )}
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs text-ink-muted">
            {count} open {count === 1 ? "deal" : "deals"}
          </span>
          <span className="num text-xl font-semibold">{moneyShort(total)}</span>
        </div>
      </div>
      <ul className="grid gap-3">
        {pipeline.map((p) => (
          <li key={p.stage}>
            <button
              type="button"
              onClick={onOpenStage}
              className="grid w-full grid-cols-[12px_1fr_auto] items-center gap-2.5 rounded-lg text-left hover:bg-wash"
            >
              <span className="size-3 rounded" style={{ background: STAGE_HEX[p.stage] }} />
              <span className="font-medium">
                {STAGE[p.stage].label}
                <small className="block text-[11px] font-normal text-ink-muted">
                  {p.count} {p.count === 1 ? "deal" : "deals"} · {percent(p.probability)}
                </small>
              </span>
              <span className="num text-right text-[13px] font-semibold">
                {money(p.value_cents)}
                <small className="block text-[11px] font-normal text-ink-muted">
                  {moneyShort(p.expected_cents)} expected
                </small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Value that reached each stage, New through Won, with the share kept from the stage before. */
export function Funnel({ funnel }: { funnel: Dashboard["funnel"] }) {
  const top = Math.max(1, funnel[0]?.value_cents ?? 0);
  return (
    <div
      className="grid h-[230px] grid-cols-5 items-end gap-2.5"
      data-testid="funnel"
      role="list"
      aria-label="Sales funnel"
    >
      {funnel.map((f, i) => (
        <Tooltip.Root key={f.stage}>
          <div role="listitem" className="h-full">
            {/* A button, so the exact figures can be reached with the keyboard too. */}
            <Tooltip.Trigger asChild>
              <button
                type="button"
                className="grid h-full w-full grid-rows-[auto_1fr_auto] text-center outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
              >
                <span className="num mb-1.5 text-xs font-semibold">{moneyShort(f.value_cents)}</span>
                <span
                  className="block self-end rounded-t-[10px] rounded-b-[4px] transition-[height] duration-200"
                  style={{ height: `${Math.max(2, (f.value_cents / top) * 150)}px`, background: STAGE_HEX[f.stage] }}
                />
                <span className="mt-2 text-xs font-medium">{STAGE[f.stage].label}</span>
                <span className="text-[11px] text-ink-muted">
                  {i === 0 ? "Started" : f.kept_pct === null ? "None kept" : `${f.kept_pct}% kept`}
                </span>
              </button>
            </Tooltip.Trigger>
          </div>
          <Tooltip.Portal>
            <Tooltip.Content sideOffset={4} className="z-50">
              <ChartTip
                title={`Reached ${STAGE[f.stage].label}`}
                lines={[money(f.value_cents), `${f.deals} ${f.deals === 1 ? "deal" : "deals"}`]}
              />
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      ))}
    </div>
  );
}
