import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useMemo, useState } from "react";
import type { Deal, Stage } from "../../api/types";
import { column, columnFigures, matchesSearch } from "../../lib/board";
import { STAGE, STAGES } from "../../lib/stages";
import { Column } from "./Column";
import { CardBody } from "./DealCard";

type Layout = Record<Stage, number[]>;

function layoutOf(deals: Deal[], query: string): Layout {
  return Object.fromEntries(
    STAGES.map((s) => [
      s.key,
      column(deals, s.key)
        .filter((d) => matchesSearch(d, query))
        .map((d) => d.id),
    ]),
  ) as Layout;
}

function stageOf(layout: Layout, id: UniqueIdentifier): Stage | undefined {
  if (typeof id === "string" && id.startsWith("column:")) return id.slice(7) as Stage;
  return STAGES.find((s) => layout[s.key].includes(Number(id)))?.key;
}

/**
 * Where to put the card in the whole column, given where it landed among the cards shown.
 * With a search on, hidden cards keep their places around it.
 */
function fullIndex(deals: Deal[], stage: Stage, shownOrder: number[], id: number): number {
  const full = column(deals, stage)
    .filter((d) => d.id !== id)
    .map((d) => d.id);
  const at = shownOrder.indexOf(id);
  const next = shownOrder[at + 1];
  if (next !== undefined) return full.indexOf(next);
  const prev = shownOrder[at - 1];
  return prev !== undefined ? full.indexOf(prev) + 1 : 0;
}

/**
 * Left and right arrows jump to the next column, landing beside the card at about the same height.
 * Up and down move within the column. dnd-kit's default treats anything slightly to the right as
 * "right", which can pick a card in the same column.
 */
const boardKeyboardCoordinates: KeyboardCoordinateGetter = (event, args) => {
  const right = event.code === "ArrowRight";
  if (!right && event.code !== "ArrowLeft") return sortableKeyboardCoordinates(event, args);
  event.preventDefault();
  const { active, collisionRect, droppableRects, droppableContainers } = args.context;
  if (!active || !collisionRect) return undefined;
  const centre = collisionRect.left + collisionRect.width / 2;
  const targets = droppableContainers
    .getEnabled()
    .map((entry) => ({ id: String(entry.id), rect: droppableRects.get(entry.id) }))
    .filter((t): t is { id: string; rect: NonNullable<typeof t.rect> } => {
      if (!t.rect) return false;
      const x = t.rect.left + t.rect.width / 2;
      return right ? x > centre + collisionRect.width / 2 : x < centre - collisionRect.width / 2;
    });
  if (!targets.length) return undefined;
  const xOf = (t: (typeof targets)[number]) => t.rect.left + t.rect.width / 2;
  const nearestX = targets.reduce(
    (best, t) => (Math.abs(xOf(t) - centre) < Math.abs(best - centre) ? xOf(t) : best),
    xOf(targets[0]),
  );
  const inColumn = targets.filter((t) => Math.abs(xOf(t) - nearestX) < 20);
  const cards = inColumn.filter((t) => !t.id.startsWith("column:"));
  const pool = cards.length ? cards : inColumn;
  const target = pool.reduce((best, t) =>
    Math.abs(t.rect.top - collisionRect.top) < Math.abs(best.rect.top - collisionRect.top) ? t : best,
  );
  return { x: target.rect.left, y: target.rect.top };
};

export function Board({
  deals,
  query,
  onMove,
  onNewDeal,
}: {
  deals: Deal[];
  query: string;
  onMove: (id: number, stage: Stage, index: number) => void;
  onNewDeal: (stage: Stage) => void;
}) {
  const sensors = useSensors(
    // A short drag threshold, so a click still opens the deal.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: boardKeyboardCoordinates }),
  );
  const [dragging, setDragging] = useState<{ id: number; layout: Layout } | null>(null);
  // Holds the dropped layout until the deals update, so the card doesn't jump back for a frame.
  const [dropped, setDropped] = useState<{ layout: Layout; deals: Deal[] } | null>(null);
  const settled = useMemo(() => layoutOf(deals, query), [deals, query]);
  const layout = dragging?.layout ?? (dropped?.deals === deals ? dropped.layout : null) ?? settled;
  const byId = useMemo(() => new Map(deals.map((d) => [d.id, d])), [deals]);
  const active = dragging ? byId.get(dragging.id) : undefined;

  const onDragStart = ({ active }: DragStartEvent) => setDragging({ id: Number(active.id), layout: settled });

  // While dragging, the card moves between columns in this local layout, so the others make room for it.
  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over || !dragging) return;
    const from = stageOf(dragging.layout, active.id);
    const to = stageOf(dragging.layout, over.id);
    if (!from || !to || from === to) return;
    const id = Number(active.id);
    const target = dragging.layout[to];
    const overIndex = target.indexOf(Number(over.id));
    const index = overIndex === -1 ? target.length : overIndex;
    setDragging({
      id,
      layout: {
        ...dragging.layout,
        [from]: dragging.layout[from].filter((x) => x !== id),
        [to]: [...target.slice(0, index), id, ...target.slice(index)],
      },
    });
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const current = dragging;
    setDragging(null);
    if (!over || !current) return;
    const id = Number(active.id);
    const stage = stageOf(current.layout, active.id);
    if (!stage) return;
    let order = current.layout[stage];
    const overIndex = order.indexOf(Number(over.id));
    const fromIndex = order.indexOf(id);
    if (overIndex !== -1 && overIndex !== fromIndex) order = arrayMove(order, fromIndex, overIndex);
    const deal = byId.get(id)!;
    const index = fullIndex(deals, stage, order, id);
    const unchanged = deal.stage === stage && column(deals, stage).findIndex((d) => d.id === id) === index;
    if (!unchanged) {
      setDropped({ layout: { ...current.layout, [stage]: order }, deals });
      onMove(id, stage, index);
    }
  };

  const name = (id: UniqueIdentifier) => byId.get(Number(id))?.name ?? "The deal";
  const where = (id: UniqueIdentifier | undefined) => {
    if (id === undefined) return "outside the board";
    const stage = stageOf(dragging?.layout ?? settled, id);
    return stage ? `the ${STAGE[stage].label} column` : "the board";
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${name(active.id)}.`,
    onDragOver: ({ active, over }) => `${name(active.id)} is over ${where(over?.id)}.`,
    onDragEnd: ({ active, over }) =>
      over ? `${name(active.id)} dropped in ${where(over.id)}.` : `${name(active.id)} put back.`,
    onDragCancel: ({ active }) => `Cancelled. ${name(active.id)} is back where it was.`,
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDragging(null)}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            "Press space to pick up a deal. Use the arrow keys to move it, space to drop it, or escape to cancel.",
        },
      }}
    >
      <div className="overflow-x-auto pb-2">
        <div className="grid min-w-[1180px] grid-cols-6 items-start gap-3.5">
          {STAGES.map((s) => (
            <Column
              key={s.key}
              stage={s.key}
              cards={layout[s.key].map((id) => byId.get(id)!).filter(Boolean)}
              figures={columnFigures(deals, s.key)}
              searching={query.trim() !== ""}
              onNewDeal={onNewDeal}
            />
          ))}
        </div>
      </div>
      <DragOverlay dropAnimation={{ duration: 180, easing: "ease-out" }}>
        {active ? <CardBody deal={active} lifted /> : null}
      </DragOverlay>
    </DndContext>
  );
}
