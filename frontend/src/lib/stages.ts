import type { ActivityType, FollowUpState, Stage, Status } from "../api/types";

export interface StageInfo {
  key: Stage;
  label: string;
  probability: number;
  open: boolean;
  /** Fill color, as a CSS value. */
  color: string;
  /** The same color dark enough for text on white. */
  text: string;
  /** Text on top of the fill. */
  onColor: string;
}

export const STAGES: StageInfo[] = [
  {
    key: "new",
    label: "New",
    probability: 10,
    open: true,
    color: "var(--primary)",
    text: "var(--primary-text)",
    onColor: "var(--ink)",
  },
  {
    key: "qualified",
    label: "Qualified",
    probability: 25,
    open: true,
    color: "var(--secondary)",
    text: "var(--secondary-text)",
    onColor: "var(--ink)",
  },
  {
    key: "proposal",
    label: "Proposal",
    probability: 50,
    open: true,
    color: "var(--tertiary)",
    text: "var(--tertiary-text)",
    onColor: "var(--ink)",
  },
  {
    key: "negotiation",
    label: "Negotiation",
    probability: 75,
    open: true,
    color: "var(--info)",
    text: "var(--info-text)",
    onColor: "#fff",
  },
  {
    key: "won",
    label: "Won",
    probability: 100,
    open: false,
    color: "var(--won)",
    text: "var(--primary-text)",
    onColor: "#fff",
  },
  {
    key: "lost",
    label: "Lost",
    probability: 0,
    open: false,
    color: "var(--lost)",
    text: "var(--ink-muted)",
    onColor: "var(--ink)",
  },
];

export const STAGE: Record<Stage, StageInfo> = Object.fromEntries(STAGES.map((s) => [s.key, s])) as Record<
  Stage,
  StageInfo
>;
export const OPEN_STAGES = STAGES.filter((s) => s.open).map((s) => s.key);

export function isOpen(stage: Stage): boolean {
  return STAGE[stage].open;
}

export function expectedCents(valueCents: number, stage: Stage, probability: number): number {
  return isOpen(stage) ? Math.round((valueCents * probability) / 100) : 0;
}

/** Still open and its close date is before today. Dates compare as YYYY-MM-DD strings. */
export function isLate(stage: Stage, closeDate: string | null, todayIso: string): boolean {
  return isOpen(stage) && closeDate !== null && closeDate < todayIso;
}

export const STATUSES: { key: Status; label: string; color: string; text: string }[] = [
  { key: "lead", label: "Lead", color: "var(--secondary)", text: "var(--secondary-text)" },
  { key: "qualified", label: "Qualified", color: "var(--info)", text: "var(--info-text)" },
  { key: "customer", label: "Customer", color: "var(--primary)", text: "var(--primary-text)" },
];
export const STATUS = Object.fromEntries(STATUSES.map((s) => [s.key, s])) as Record<Status, (typeof STATUSES)[number]>;

export const ACTIVITY_TYPES: Record<ActivityType, { label: string; color: string }> = {
  note: { label: "Note", color: "var(--ink)" },
  call: { label: "Call", color: "var(--primary-text)" },
  email: { label: "Email", color: "var(--info-text)" },
  stage_change: { label: "Stage change", color: "var(--ink)" },
};

export function followUpLabel(
  state: FollowUpState,
  followUpDate: string | null,
  dayMonth: (iso: string) => string,
): string | null {
  if (!state || !followUpDate) return null;
  if (state === "done") return "Done";
  if (state === "overdue") return "Overdue";
  return `Follow up ${dayMonth(followUpDate)}`;
}
