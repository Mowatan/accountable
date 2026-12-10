import { createColumnHelper } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { impactPath, useContacts, useDeleteContact } from "../api/hooks";
import type { Contact, Status } from "../api/types";
import { StatusBadge } from "../components/badges/Badges";
import { ConfirmDelete, type DeleteTarget } from "../components/dialogs/ConfirmDelete";
import { ContactForm } from "../components/forms/ContactForm";
import { Muted, RecordLink } from "../components/record/Record";
import { PageHeader } from "../components/shell/AppShell";
import { useListSearch } from "../components/shell/search";
import { DataTable } from "../components/table/DataTable";
import { Button } from "../components/ui/Button";
import { contactMessage } from "../lib/deleteMessages";
import { STATUSES } from "../lib/stages";

const STATUS_ORDER: Record<Status, number> = { lead: 0, qualified: 1, customer: 2 };

const col = createColumnHelper<Contact>();
const columns = [
  col.accessor("name", { header: "Name", cell: (c) => <span className="font-medium">{c.getValue()}</span> }),
  col.accessor((c) => STATUS_ORDER[c.status], {
    id: "status",
    header: "Status",
    cell: (c) => <StatusBadge status={c.row.original.status} />,
  }),
  col.accessor((c) => c.organization_name ?? undefined, {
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
  col.accessor((c) => c.job_title ?? undefined, {
    id: "job_title",
    header: "Job title",
    sortUndefined: "last",
    cell: (c) => c.getValue() ?? <Muted>None</Muted>,
  }),
  col.accessor((c) => c.email ?? undefined, {
    id: "email",
    header: "Email",
    sortUndefined: "last",
    cell: (c) => c.getValue() ?? <Muted>None</Muted>,
  }),
  col.accessor((c) => c.phone ?? undefined, {
    id: "phone",
    header: "Phone",
    sortUndefined: "last",
    cell: (c) => (c.getValue() ? <span className="num">{c.getValue()}</span> : <Muted>None</Muted>),
  }),
];

type Filter = Status | "all";

export function Contacts() {
  const contacts = useContacts();
  const remove = useDeleteContact();
  const navigate = useNavigate();
  const { query, clear } = useListSearch("Search contacts");
  const [params, setParams] = useSearchParams();
  const filter = (params.get("status") as Filter | null) ?? "all";
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);

  const all = contacts.data ?? [];
  const shown = filter === "all" ? all : all.filter((c) => c.status === filter);
  const options: { key: Filter; label: string; count: number }[] = [
    { key: "all", label: "All", count: all.length },
    ...STATUSES.map((s) => ({
      key: s.key as Filter,
      label: s.key === "lead" ? "Leads" : s.key === "qualified" ? "Qualified" : "Customers",
      count: all.filter((c) => c.status === s.key).length,
    })),
  ];

  const filterBar = (
    <div role="radiogroup" aria-label="Filter by status" className="flex gap-1 p-3 pb-1">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="radio"
          aria-checked={filter === o.key}
          onClick={() => setParams(o.key === "all" ? {} : { status: o.key }, { replace: true })}
          className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 font-medium transition ${filter === o.key ? "bg-ink text-white" : "text-ink-muted hover:bg-wash hover:text-ink"}`}
        >
          {o.label}
          <span className={`num text-xs ${filter === o.key ? "text-mist" : "text-ink-muted"}`}>{o.count}</span>
        </button>
      ))}
    </div>
  );

  return (
    <>
      <PageHeader
        title="Contacts"
        hint="The people you deal with: leads, qualified contacts and customers."
        actions={
          <Button icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>
            Add contact
          </Button>
        }
      />
      {contacts.data ? (
        <DataTable
          above={filterBar}
          data={shown}
          columns={columns}
          searchText={(c) => [
            c.name,
            STATUSES.find((s) => s.key === c.status)?.label,
            c.organization_name,
            c.job_title,
            c.email,
            c.phone,
          ]}
          query={query}
          onClearSearch={clear}
          onOpen={(c) => navigate(`/contacts/${c.id}`)}
          onEdit={setEditing}
          onDelete={(c) =>
            setDeleting({
              name: c.name,
              impactPath: impactPath.contact(c.id),
              describe: contactMessage,
              onConfirm: () => remove.mutateAsync(c.id),
            })
          }
          rowName={(c) => c.name}
          noun={filter === "all" ? "contacts" : `${options.find((o) => o.key === filter)!.label.toLowerCase()}`}
          addLabel="Add a contact"
          onAdd={() => setAdding(true)}
          initialSort={[{ id: "name", desc: false }]}
        />
      ) : (
        <p className="p-8 text-center text-ink-muted">
          {contacts.isError ? (contacts.error as Error).message : "Loading…"}
        </p>
      )}
      {adding && <ContactForm onClose={() => setAdding(false)} />}
      {editing && <ContactForm contact={editing} onClose={() => setEditing(null)} />}
      <ConfirmDelete target={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}
