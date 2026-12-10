import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CalendarDays } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import type { Deal } from "../../api/types";
import { money, shortDate } from "../../lib/format";
import { STAGE } from "../../lib/stages";
import { LateBadge } from "../badges/Badges";

/** The probability of close as a ring in the stage color, with the percentage in the middle. */
export function ProbabilityRing({ value, color }: { value: number; color: string }) {
  const r = 14;
  const c = 2 * Math.PI * r;
  return (
    <svg
      viewBox="0 0 34 34"
      width="34"
      height="34"
      role="img"
      aria-label={`${value}% probability`}
      className="shrink-0"
    >
      <circle cx="17" cy="17" r={r} fill="none" stroke="rgb(7 59 76 / 0.1)" strokeWidth="3" />
      <circle
        cx="17"
        cy="17"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray={`${(value / 100) * c} ${c}`}
        transform="rotate(-90 17 17)"
      />
      <text
        x="17"
        y="20.5"
        textAnchor="middle"
        fontSize="9"
        fontWeight="600"
        fontFamily="JetBrains Mono"
        fill="#073B4C"
      >
        {value}
      </text>
    </svg>
  );
}

export function CardBody({ deal, lifted = false }: { deal: Deal; lifted?: boolean }) {
  const stage = STAGE[deal.stage];
  return (
    <div
      className={`rounded-xl p-3 transition-shadow ${lifted ? "-translate-y-0.5 -rotate-[1.5deg] bg-panel shadow-lift" : "bg-page"}`}
      data-testid="deal-card"
    >
      <div className="grid grid-cols-[1fr_34px] items-start gap-2">
        <div className="min-w-0">
          <Link
            to={`/deals/${deal.id}`}
            className="block text-[13px] leading-snug font-semibold hover:underline"
            onClick={(e) => e.stopPropagation()}
            draggable={false}
          >
            {deal.name}
          </Link>
          <div className="mt-0.5 truncate text-xs text-ink-muted">{deal.organization_name ?? "No organization"}</div>
        </div>
        <ProbabilityRing value={deal.probability} color={stage.color} />
      </div>
      <div className="mt-3 flex items-center justify-between text-xs">
        <span className="num text-[13px] font-semibold">{money(deal.value_cents)}</span>
        <span className="inline-flex items-center gap-1 text-ink-muted">
          <CalendarDays className="size-[13px]" aria-hidden />
          <span className="num">{deal.close_date ? shortDate(deal.close_date) : "No date"}</span>
        </span>
      </div>
      {deal.late && deal.close_date && (
        <div className="mt-2.5">
          <LateBadge closeDate={deal.close_date} />
        </div>
      )}
    </div>
  );
}

export function SortableDealCard({ deal }: { deal: Deal }) {
  const navigate = useNavigate();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
    data: { stage: deal.stage },
  });
  const open = () => navigate(`/deals/${deal.id}`);

  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} className="mb-2">
      <div
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        role="button"
        tabIndex={0}
        aria-roledescription="Deal card. Press enter to open, space to pick up, arrows to move, space to drop."
        aria-label={`${deal.name}, ${deal.organization_name ?? "no organization"}, ${money(deal.value_cents)}`}
        onClick={open}
        onKeyDown={(event) => {
          // Enter opens the deal, as a click does. Other keys go to the keyboard drag and drop.
          if (event.key === "Enter" && !isDragging) open();
          else listeners?.onKeyDown?.(event);
        }}
        className="cursor-grab touch-none rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-primary active:cursor-grabbing"
      >
        {isDragging ? (
          // Where the card will land: a line in a slot the card's size, so nothing shifts while dragging.
          <div className="relative">
            <div className="invisible">
              <CardBody deal={deal} />
            </div>
            <div
              className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-primary"
              data-testid="drop-line"
            />
          </div>
        ) : (
          <CardBody deal={deal} />
        )}
      </div>
    </li>
  );
}
