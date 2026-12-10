import type { Deal, Stage } from "../api/types";
import { expectedCents, isLate, isOpen, STAGE } from "./stages";

// The board's figures and card moves, worked out in the browser so they change the moment a card
// is dropped. They follow the backend's rules (rules.py and the move endpoint) exactly.

export function column(deals: Deal[], stage: Stage): Deal[] {
  return deals.filter((d) => d.stage === stage).sort((a, b) => a.position - b.position || a.id - b.id);
}

export function moveDeal(deals: Deal[], id: number, stage: Stage, index: number, todayIso: string): Deal[] {
  const deal = deals.find((d) => d.id === id);
  if (!deal) return deals;
  let moved: Deal = { ...deal, stage };
  if (stage !== deal.stage) {
    moved.probability = STAGE[stage].probability;
    if (!isOpen(stage)) moved.close_date = todayIso;
  }
  moved = {
    ...moved,
    expected_cents: expectedCents(moved.value_cents, moved.stage, moved.probability),
    late: isLate(moved.stage, moved.close_date, todayIso),
  };

  const target = column(deals, stage).filter((d) => d.id !== id);
  target.splice(Math.min(index, target.length), 0, moved);
  const positions = new Map<number, number>(target.map((d, i) => [d.id, i]));
  if (stage !== deal.stage)
    column(deals, deal.stage)
      .filter((d) => d.id !== id)
      .forEach((d, i) => positions.set(d.id, i));

  return deals.map((d) => {
    const base = d.id === id ? moved : d;
    const position = positions.get(d.id);
    return position === undefined || position === base.position ? base : { ...base, position };
  });
}

export interface Figures {
  count: number;
  valueCents: number;
  expectedCents: number;
}

export function columnFigures(deals: Deal[], stage: Stage): Figures {
  const inColumn = deals.filter((d) => d.stage === stage);
  return {
    count: inColumn.length,
    valueCents: inColumn.reduce((sum, d) => sum + d.value_cents, 0),
    expectedCents: inColumn.reduce((sum, d) => sum + d.expected_cents, 0),
  };
}

export function boardFigures(deals: Deal[]): { openValueCents: number; expectedCents: number; late: number } {
  const open = deals.filter((d) => isOpen(d.stage));
  return {
    openValueCents: open.reduce((sum, d) => sum + d.value_cents, 0),
    expectedCents: open.reduce((sum, d) => sum + d.expected_cents, 0),
    late: open.filter((d) => d.late).length,
  };
}

/** Case-insensitive match on the text a card shows. */
export function matchesSearch(deal: Deal, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [deal.name, deal.organization_name, deal.contact_name].some((v) => v?.toLowerCase().includes(q));
}
