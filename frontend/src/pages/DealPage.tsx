import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { impactPath, useChangeStage, useDeal, useDeleteDeal } from "../api/hooks";
import type { DealDetail, Stage } from "../api/types";
import { LateBadge, StageBadge } from "../components/badges/Badges";
import { ConfirmDelete, type DeleteTarget } from "../components/dialogs/ConfirmDelete";
import { ActivityForm } from "../components/forms/ActivityForm";
import { DealForm } from "../components/forms/DealForm";
import { LinkedList, Loaded, Muted, RecordHeader, RecordLink, useIdParam } from "../components/record/Record";
import { BackLink, Panel } from "../components/shell/AppShell";
import { Timeline } from "../components/timeline/Timeline";
import { Button } from "../components/ui/Button";
import { dealMessage } from "../lib/deleteMessages";
import { date, money, percent } from "../lib/format";
import { STAGE, STAGES } from "../lib/stages";

export function DealPage() {
  const id = useIdParam();
  const deal = useDeal(id);
  return (
    <Loaded query={deal} what="Deal">
      {(d) => <DealView deal={d} />}
    </Loaded>
  );
}

function DealView({ deal }: { deal: DealDetail }) {
  const navigate = useNavigate();
  const changeStage = useChangeStage();
  const remove = useDeleteDeal();
  const [editing, setEditing] = useState(false);
  const [logging, setLogging] = useState(false);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);

  const moveTo = async (stage: Stage) => {
    if (stage === deal.stage || changeStage.isPending) return;
    try {
      await changeStage.mutateAsync({ id: deal.id, stage });
      toast.success(`Moved ${deal.name} to ${STAGE[stage].label}`);
    } catch {
      toast.error("Couldn't change the stage. Try again.");
    }
  };

  return (
    <>
      <RecordHeader
        back={<BackLink to="/deals">Deals</BackLink>}
        title={deal.name}
        badges={<StageBadge stage={deal.stage} />}
        facts={[
          {
            label: "Organization",
            value: deal.organization_id ? (
              <RecordLink to={`/organizations/${deal.organization_id}`}>{deal.organization_name}</RecordLink>
            ) : (
              <Muted>No organization</Muted>
            ),
          },
          {
            label: "Main contact",
            value: deal.contact_id ? (
              <RecordLink to={`/contacts/${deal.contact_id}`}>{deal.contact_name}</RecordLink>
            ) : (
              <Muted>None</Muted>
            ),
          },
          { label: "Value", value: <span className="num">{money(deal.value_cents)}</span> },
          { label: "Probability", value: <span className="num">{percent(deal.probability)}</span> },
          {
            label: "Expected revenue",
            value: STAGE[deal.stage].open ? (
              <span className="num">{money(deal.expected_cents)}</span>
            ) : (
              <Muted>Closed</Muted>
            ),
          },
          {
            label: STAGE[deal.stage].open ? "Expected close" : "Closed on",
            value: (
              <span className="inline-flex flex-wrap items-center gap-2">
                <span className="num">{date(deal.close_date)}</span>
                {deal.late && <LateBadge />}
              </span>
            ),
          },
        ]}
        actions={
          <>
            <Button icon={<Plus className="size-4" />} onClick={() => setLogging(true)}>
              Log activity
            </Button>
            {deal.stage !== "won" && (
              <Button variant="ghost" icon={<Check className="size-4" />} onClick={() => moveTo("won")}>
                Mark won
              </Button>
            )}
            {deal.stage !== "lost" && (
              <Button variant="ghost" icon={<X className="size-4" />} onClick={() => moveTo("lost")}>
                Mark lost
              </Button>
            )}
            <Button variant="ghost" icon={<Pencil className="size-4" />} onClick={() => setEditing(true)}>
              Edit
            </Button>
            <Button
              variant="ghost"
              icon={<Trash2 className="size-4" />}
              onClick={() =>
                setDeleting({
                  name: deal.name,
                  impactPath: impactPath.deal(deal.id),
                  describe: dealMessage,
                  onConfirm: () => remove.mutateAsync(deal.id),
                  onDeleted: () => navigate("/deals"),
                })
              }
            >
              Delete
            </Button>
          </>
        }
      >
        {!deal.organization_id && (
          <p className="mt-4 rounded-xl bg-page p-3 text-ink-muted">
            This deal&apos;s organization was deleted. Edit the deal to give it one.
          </p>
        )}
        <StageStepper current={deal.stage} onChoose={moveTo} busy={changeStage.isPending} />
      </RecordHeader>

      <div className="grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-start gap-4">
        <Panel title="Linked records" sub="The organization and the main contact">
          <LinkedList
            items={[
              ...(deal.organization_id
                ? [
                    {
                      to: `/organizations/${deal.organization_id}`,
                      title: deal.organization_name!,
                      detail: "Organization",
                    },
                  ]
                : []),
              ...(deal.contact_id
                ? [{ to: `/contacts/${deal.contact_id}`, title: deal.contact_name!, detail: "Main contact" }]
                : []),
            ]}
            empty="No organization or main contact. Edit the deal to add them."
            to={(r) => r.to}
            title={(r) => r.title}
            detail={(r) => r.detail}
          />
        </Panel>
        <Panel title="Timeline" sub="Notes, calls, emails and stage changes, newest first">
          <Timeline activities={deal.timeline} />
        </Panel>
      </div>

      {editing && <DealForm deal={deal} onClose={() => setEditing(false)} />}
      {logging && <ActivityForm dealId={deal.id} contactId={deal.contact_id} onClose={() => setLogging(false)} />}
      <ConfirmDelete target={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}

/** Six steps, the current one filled in its stage color. Clicking a step moves the deal there. */
function StageStepper({
  current,
  onChoose,
  busy,
}: {
  current: Stage;
  onChoose: (stage: Stage) => void;
  busy: boolean;
}) {
  return (
    <ol className="mt-6 grid grid-cols-6 gap-2" aria-label="Stage">
      {STAGES.map((s) => {
        const active = s.key === current;
        return (
          <li key={s.key}>
            <button
              type="button"
              disabled={busy}
              aria-current={active ? "step" : undefined}
              onClick={() => onChoose(s.key)}
              className={`w-full rounded-xl px-3 py-2.5 text-left font-semibold transition ${active ? "" : "bg-page text-ink-muted hover:bg-line hover:text-ink"}`}
              style={active ? { background: s.color, color: s.onColor } : undefined}
            >
              <span className="block">{s.label}</span>
              <span className={`num text-xs font-medium ${active ? "opacity-80" : "text-ink-muted"}`}>
                {percent(s.probability)}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
