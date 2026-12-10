import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import type { Deal, Stage } from "../../api/types";
import type { Figures } from "../../lib/board";
import { money, moneyShort } from "../../lib/format";
import { STAGE } from "../../lib/stages";
import { AnimatedNumber } from "../ui/AnimatedNumber";
import { SortableDealCard } from "./DealCard";

/**
 * One stage of the board. `cards` are the cards shown (a search can hide some); `figures` always
 * count every deal in the column.
 */
export function Column({
  stage,
  cards,
  figures,
  searching,
  onNewDeal,
}: {
  stage: Stage;
  cards: Deal[];
  figures: Figures;
  searching: boolean;
  onNewDeal: (stage: Stage) => void;
}) {
  const info = STAGE[stage];
  const { setNodeRef, isOver } = useDroppable({ id: `column:${stage}`, data: { stage } });

  return (
    <section
      aria-label={`${info.label} column`}
      className={`flex min-h-[620px] flex-col rounded-[18px] p-3 transition-colors ${info.open ? "bg-panel shadow-panel" : "bg-panel/55"} ${isOver ? "ring-2 ring-primary/40" : ""}`}
    >
      <header>
        <div
          className="flex items-center justify-between rounded-xl px-3 py-2.5 font-semibold"
          style={{ background: info.color, color: info.onColor }}
        >
          <h2>{info.label}</h2>
          <span className="num text-xs" data-testid="column-count">
            {searching ? `${cards.length} of ${figures.count} shown` : figures.count}
          </span>
        </div>
        <div className="flex items-baseline justify-between px-1 pt-2.5 pb-3 text-xs text-ink-muted">
          <b className="num text-[13px] text-ink" data-testid="column-value">
            <AnimatedNumber value={figures.valueCents} format={money} />
          </b>
          {info.open && (
            <span data-testid="column-expected">
              <span className="num">
                <AnimatedNumber value={figures.expectedCents} format={moneyShort} />
              </span>{" "}
              exp.
            </span>
          )}
        </div>
      </header>
      <SortableContext id={stage} items={cards.map((c) => c.id)} strategy={verticalListSortingStrategy}>
        {/* "New deal" follows the last card, as in the mockup; the list keeps some height to drop into when empty. */}
        <ol ref={setNodeRef} className="min-h-12" aria-label={`${info.label} deals`}>
          {cards.map((deal) => (
            <SortableDealCard key={deal.id} deal={deal} />
          ))}
        </ol>
      </SortableContext>
      <button
        type="button"
        onClick={() => onNewDeal(stage)}
        aria-label={`New deal in ${info.label}`}
        className="mt-1 flex items-center justify-center gap-1.5 rounded-xl p-2.5 text-[13px] font-medium text-ink-muted shadow-[inset_0_0_0_1.5px_rgb(7_59_76/0.12)] transition hover:bg-wash hover:text-ink"
      >
        <Plus className="size-4" aria-hidden />
        New deal
      </button>
    </section>
  );
}
