import { createColumnHelper } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { impactPath, useDeals, useDeleteDeal } from "../api/hooks";
import type { Deal } from "../api/types";
import { LateBadge, StageBadge } from "../components/badges/Badges";
import { ConfirmDelete, type DeleteTarget } from "../components/dialogs/ConfirmDelete";
import { DealForm } from "../components/forms/DealForm";
import { Muted, RecordLink } from "../components/record/Record";
import { PageHeader } from "../components/shell/AppShell";
import { useListSearch } from "../components/shell/search";
import { DataTable } from "../components/table/DataTable";
import { Button } from "../components/ui/Button";
import { dealMessage } from "../lib/deleteMessages";
import { date, money, percent } from "../lib/format";
import { STAGE, STAGES } from "../lib/stages";

const col = createColumnHelper<Deal>();
const columns = [
  col.accessor("name", { header: "Name", cell: (c) => <span className="font-medium">{c.getValue()}</span> }),
  col.accessor((d) => d.organization_name ?? undefined, {
    id: "organization",
    header: "Organization",
    sortUndefined: "last",
    cell: (c) =>
      c.row.original.organization_id ? (
        <RecordLink to={`/organizations/${c.row.original.organization_id}`}>{c.getValue()}</RecordLink>
      ) : (
        <Muted>No organization</Muted>
      ),
  }),
  col.accessor((d) => d.contact_name ?? undefined, {
    id: "contact",
    header: "Main contact",
    sortUndefined: "last",
    cell: (c) =>
      c.row.original.contact_id ? (
        <RecordLink to={`/contacts/${c.row.original.contact_id}`}>{c.getValue()}</RecordLink>
      ) : (
        <Muted>None</Muted>
      ),
  }),
  col.accessor((d) => STAGES.findIndex((s) => s.key === d.stage), {
    id: "stage",
    header: "Stage",
    cell: (c) => <StageBadge stage={c.row.original.stage} />,
  }),
  col.accessor("value_cents", { header: "Value", meta: { numeric: true }, cell: (c) => money(c.getValue()) }),
  col.accessor("probability", { header: "Probability", meta: { numeric: true }, cell: (c) => percent(c.getValue()) }),
  col.accessor("expected_cents", {
    header: "Expected revenue",
    meta: { numeric: true },
    cell: (c) => (STAGE[c.row.original.stage].open ? money(c.getValue()) : <Muted>Closed</Muted>),
  }),
  col.accessor((d) => d.close_date ?? undefined, {
    id: "close_date",
    header: "Close date",
    sortUndefined: "last",
    cell: (c) => (
      <span className="inline-flex items-center gap-2 whitespace-nowrap">
        <span className="num">{date(c.getValue())}</span>
        {c.row.original.late && <LateBadge />}
      </span>
    ),
  }),
];

export function Deals() {
  const deals = useDeals();
  const remove = useDeleteDeal();
  const navigate = useNavigate();
  const { query, clear } = useListSearch("Search deals");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Deal | null>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);

  return (
    <>
      <PageHeader
        title="Deals"
        hint="Your potential sales, open and closed."
        actions={
          <Button icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>
            Add deal
          </Button>
        }
      />
      {deals.data ? (
        <DataTable
          data={deals.data}
          columns={columns}
          searchText={(d) => [
            d.name,
            d.organization_name ?? "No organization",
            d.contact_name,
            STAGE[d.stage].label,
            d.late ? "Late" : null,
          ]}
          query={query}
          onClearSearch={clear}
          onOpen={(d) => navigate(`/deals/${d.id}`)}
          onEdit={setEditing}
          onDelete={(d) =>
            setDeleting({
              name: d.name,
              impactPath: impactPath.deal(d.id),
              describe: dealMessage,
              onConfirm: () => remove.mutateAsync(d.id),
            })
          }
          rowName={(d) => d.name}
          noun="deals"
          addLabel="Add the first deal"
          onAdd={() => setAdding(true)}
          initialSort={[{ id: "stage", desc: false }]}
        />
      ) : (
        <p className="p-8 text-center text-ink-muted">{deals.isError ? (deals.error as Error).message : "Loading…"}</p>
      )}
      {adding && <DealForm onClose={() => setAdding(false)} />}
      {editing && <DealForm deal={editing} onClose={() => setEditing(null)} />}
      <ConfirmDelete target={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}
