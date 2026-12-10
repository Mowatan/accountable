import { ArrowRight, Mail, NotebookPen, Phone } from "lucide-react";
import type { ActivityType, FollowUpState, Stage, Status } from "../../api/types";
import { dayMonth } from "../../lib/format";
import { followUpLabel, STAGE, STATUS } from "../../lib/stages";

const PILL = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap";

/** A soft tint of the color, with dark text in the matching shade. */
function tint(color: string, text: string) {
  return { background: `color-mix(in srgb, ${color} 16%, transparent)`, color: text };
}

export function StageBadge({ stage }: { stage: Stage }) {
  const s = STAGE[stage];
  return (
    <span
      className={PILL}
      style={stage === "lost" ? { background: "var(--wash)", color: "var(--ink-muted)" } : tint(s.color, s.text)}
    >
      {s.label}
    </span>
  );
}

export function StatusBadge({ status }: { status: Status }) {
  const s = STATUS[status];
  return (
    <span className={PILL} style={tint(s.color, s.text)}>
      {s.label}
    </span>
  );
}

export function LateBadge({ closeDate }: { closeDate?: string | null }) {
  return (
    <span className={`${PILL} bg-alert text-white`}>
      {closeDate ? `Late · was due ${dayMonth(closeDate)}` : "Late"}
    </span>
  );
}

export function FollowUpChip({ state, date }: { state: FollowUpState; date: string | null }) {
  const label = followUpLabel(state, date, dayMonth);
  if (!label) return null;
  const style =
    state === "overdue"
      ? tint("var(--alert)", "var(--alert-text)")
      : state === "done"
        ? { background: "var(--wash)", color: "var(--ink-muted)" }
        : tint("var(--info)", "var(--info-text)");
  return (
    <span className={PILL} style={style}>
      {label}
    </span>
  );
}

const TYPE_ICONS = { note: NotebookPen, call: Phone, email: Mail, stage_change: ArrowRight };

export function ActivityIcon({ type, className = "size-3.5" }: { type: ActivityType; className?: string }) {
  const Icon = TYPE_ICONS[type];
  const color = type === "call" ? "var(--primary-text)" : type === "email" ? "var(--info-text)" : "var(--ink)";
  return <Icon className={className} style={{ color }} aria-hidden />;
}
