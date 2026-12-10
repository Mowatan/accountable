import { createColumnHelper } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { impactPath, useDeleteOrganization, useOrganizations } from "../api/hooks";
import type { Organization } from "../api/types";
import { ConfirmDelete, type DeleteTarget } from "../components/dialogs/ConfirmDelete";
import { OrganizationForm } from "../components/forms/OrganizationForm";
import { Muted } from "../components/record/Record";
import { PageHeader } from "../components/shell/AppShell";
import { useListSearch } from "../components/shell/search";
import { DataTable } from "../components/table/DataTable";
import { Button } from "../components/ui/Button";
import { organizationMessage } from "../lib/deleteMessages";
import { money } from "../lib/format";

const col = createColumnHelper<Organization>();
const columns = [
  col.accessor("name", { header: "Name", cell: (c) => <span className="font-medium">{c.getValue()}</span> }),
  col.accessor((o) => o.industry ?? undefined, {
    id: "industry",
    header: "Industry",
    sortUndefined: "last",
    cell: (c) => c.getValue() ?? <Muted>None</Muted>,
  }),
  col.accessor((o) => o.website ?? undefined, {
    id: "website",
    header: "Website",
    sortUndefined: "last",
    cell: (c) =>
      c.getValue() ? (
        <a
          href={c.getValue()}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="text-info-text hover:underline"
        >
          {c.getValue()!.replace(/^https?:\/\/(www\.)?/, "")}
        </a>
      ) : (
        <Muted>None</Muted>
      ),
  }),
  col.accessor("contact_count", { header: "Contacts", meta: { numeric: true } }),
  col.accessor("open_deal_count", { header: "Open deals", meta: { numeric: true } }),
  col.accessor("open_pipeline_cents", {
    header: "Open pipeline",
    meta: { numeric: true },
    cell: (c) => money(c.getValue()),
  }),
];

export function Organizations() {
  const orgs = useOrganizations();
  const remove = useDeleteOrganization();
  const navigate = useNavigate();
  const { query, clear } = useListSearch("Search organizations");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Organization | null>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);

  return (
    <>
      <PageHeader
        title="Organizations"
        hint="The companies you do business with."
        actions={
          <Button icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>
            Add organization
          </Button>
        }
      />
      {orgs.data ? (
        <DataTable
          data={orgs.data}
          columns={columns}
          searchText={(o) => [o.name, o.industry, o.website]}
          query={query}
          onClearSearch={clear}
          onOpen={(o) => navigate(`/organizations/${o.id}`)}
          onEdit={setEditing}
          onDelete={(o) =>
            setDeleting({
              name: o.name,
              impactPath: impactPath.organization(o.id),
              describe: organizationMessage,
              onConfirm: () => remove.mutateAsync(o.id),
            })
          }
          rowName={(o) => o.name}
          noun="organizations"
          addLabel="Add the first organization"
          onAdd={() => setAdding(true)}
          initialSort={[{ id: "name", desc: false }]}
        />
      ) : (
        <p className="p-8 text-center text-ink-muted">{orgs.isError ? (orgs.error as Error).message : "Loading…"}</p>
      )}
      {adding && <OrganizationForm onClose={() => setAdding(false)} />}
      {editing && <OrganizationForm organization={editing} onClose={() => setEditing(null)} />}
      <ConfirmDelete target={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}
