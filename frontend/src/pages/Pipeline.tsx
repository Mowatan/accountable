import { Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useDeals, useMoveDeal } from "../api/hooks";
import type { Stage } from "../api/types";
import { DealForm } from "../components/forms/DealForm";
import { Board } from "../components/pipeline/Board";
import { useListSearch } from "../components/shell/search";
import { AnimatedNumber } from "../components/ui/AnimatedNumber";
import { Button } from "../components/ui/Button";
import { boardFigures } from "../lib/board";
import { money, todayIso } from "../lib/format";
import { STAGE } from "../lib/stages";

export function Pipeline() {
  const deals = useDeals();
  const move = useMoveDeal(todayIso());
  const { query } = useListSearch("Search the pipeline");
  const [adding, setAdding] = useState<Stage | null>(null);
  const figures = boardFigures(deals.data ?? []);

  const onMove = (id: number, stage: Stage, index: number) => {
    const deal = deals.data?.find((d) => d.id === id);
    move.mutate(
      { id, stage, index },
      {
        onSuccess: () => {
          if (deal && deal.stage !== stage) toast.success(`Moved ${deal.name} to ${STAGE[stage].label}`);
        },
        onError: () => toast.error(`Couldn't move ${deal?.name ?? "the deal"}. It's back where it was.`),
      },
    );
  };

  return (
    <>
      <div className="mb-5 grid grid-cols-[1fr_auto] items-end gap-6">
        <div>
          <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.01em]">Pipeline</h1>
          <div className="mt-1 text-ink-muted">Drag a card to change its stage or its place in the column.</div>
        </div>
        <div className="flex items-center gap-3">
          <Tile label="Open pipeline" testId="board-open">
            <AnimatedNumber value={figures.openValueCents} format={money} />
          </Tile>
          <Tile label="Expected revenue" testId="board-expected">
            <AnimatedNumber value={figures.expectedCents} format={money} />
          </Tile>
          <Tile label="Running late" testId="board-late" alert>
            {figures.late}
          </Tile>
          <Button icon={<Plus className="size-4" />} onClick={() => setAdding("new")}>
            Add deal
          </Button>
        </div>
      </div>
      {deals.data ? (
        <Board deals={deals.data} query={query} onMove={onMove} onNewDeal={setAdding} />
      ) : (
        <p className="p-8 text-center text-ink-muted">{deals.isError ? (deals.error as Error).message : "Loading…"}</p>
      )}
      {adding && <DealForm stage={adding} onClose={() => setAdding(null)} />}
    </>
  );
}

function Tile({
  label,
  children,
  alert = false,
  testId,
}: {
  label: string;
  children: React.ReactNode;
  alert?: boolean;
  testId: string;
}) {
  return (
    <div className="rounded-[14px] bg-panel px-[18px] py-3 shadow-panel">
      <div className="text-xs text-ink-muted">{label}</div>
      <div className={`num text-xl font-semibold ${alert ? "text-alert-text" : ""}`} data-testid={testId}>
        {children}
      </div>
    </div>
  );
}
