import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { impactPath, useContact, useDeleteContact } from "../api/hooks";
import type { ContactDetail } from "../api/types";
import { LateBadge, StageBadge, StatusBadge } from "../components/badges/Badges";
import { ConfirmDelete, type DeleteTarget } from "../components/dialogs/ConfirmDelete";
import { ActivityForm } from "../components/forms/ActivityForm";
import { ContactForm } from "../components/forms/ContactForm";
import { LinkedList, Loaded, Muted, RecordHeader, RecordLink, useIdParam } from "../components/record/Record";
import { BackLink, Panel } from "../components/shell/AppShell";
import { Timeline } from "../components/timeline/Timeline";
import { Button } from "../components/ui/Button";
import { contactMessage } from "../lib/deleteMessages";
import { money } from "../lib/format";

export function ContactPage() {
  const id = useIdParam();
  const contact = useContact(id);
  return (
    <Loaded query={contact} what="Contact">
      {(c) => <ContactView contact={c} />}
    </Loaded>
  );
}

function ContactView({ contact }: { contact: ContactDetail }) {
  const navigate = useNavigate();
  const remove = useDeleteContact();
  const [editing, setEditing] = useState(false);
  const [logging, setLogging] = useState(false);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);

  return (
    <>
      <RecordHeader
        back={<BackLink to="/contacts">Contacts</BackLink>}
        title={contact.name}
        badges={<StatusBadge status={contact.status} />}
        facts={[
          {
            label: "Organization",
            value: contact.organization_id ? (
              <RecordLink to={`/organizations/${contact.organization_id}`}>{contact.organization_name}</RecordLink>
            ) : (
              <Muted>No organization</Muted>
            ),
          },
          { label: "Job title", value: contact.job_title ?? <Muted>None</Muted> },
          {
            label: "Email",
            value: contact.email ? (
              <a href={`mailto:${contact.email}`} className="text-info-text hover:underline">
                {contact.email}
              </a>
            ) : (
              <Muted>None</Muted>
            ),
          },
          { label: "Phone", value: contact.phone ? <span className="num">{contact.phone}</span> : <Muted>None</Muted> },
        ]}
        actions={
          <>
            <Button icon={<Plus className="size-4" />} onClick={() => setLogging(true)}>
              Log activity
            </Button>
            <Button variant="ghost" icon={<Pencil className="size-4" />} onClick={() => setEditing(true)}>
              Edit
            </Button>
            <Button
              variant="ghost"
              icon={<Trash2 className="size-4" />}
              onClick={() =>
                setDeleting({
                  name: contact.name,
                  impactPath: impactPath.contact(contact.id),
                  describe: contactMessage,
                  onConfirm: () => remove.mutateAsync(contact.id),
                  onDeleted: () => navigate("/contacts"),
                })
              }
            >
              Delete
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-start gap-4">
        <Panel title="Deals" sub="Where they're the main contact">
          <LinkedList
            items={contact.deals}
            empty="Not the main contact on any deal."
            to={(d) => `/deals/${d.id}`}
            title={(d) => d.name}
            detail={(d) => d.organization_name ?? "No organization"}
            aside={(d) => (
              <>
                {d.late && <LateBadge />}
                <StageBadge stage={d.stage} />
                <span className="num font-semibold">{money(d.value_cents)}</span>
              </>
            )}
          />
        </Panel>
        <Panel title="Timeline" sub="Their activities, and those on their deals, newest first">
          <Timeline activities={contact.timeline} showDeal />
        </Panel>
      </div>

      {editing && <ContactForm contact={contact} onClose={() => setEditing(false)} />}
      {logging && <ActivityForm contactId={contact.id} onClose={() => setLogging(false)} />}
      <ConfirmDelete target={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}
