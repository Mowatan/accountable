import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { impactPath, useDeleteOrganization, useOrganization } from "../api/hooks";
import type { OrganizationDetail } from "../api/types";
import { LateBadge, StageBadge, StatusBadge } from "../components/badges/Badges";
import { ConfirmDelete, type DeleteTarget } from "../components/dialogs/ConfirmDelete";
import { ContactForm } from "../components/forms/ContactForm";
import { DealForm } from "../components/forms/DealForm";
import { OrganizationForm } from "../components/forms/OrganizationForm";
import { LinkedList, Loaded, Muted, RecordHeader, useIdParam } from "../components/record/Record";
import { BackLink, Panel } from "../components/shell/AppShell";
import { Button } from "../components/ui/Button";
import { organizationMessage } from "../lib/deleteMessages";
import { date, money } from "../lib/format";
import { STAGE, STAGES } from "../lib/stages";

export function OrganizationPage() {
  const id = useIdParam();
  const org = useOrganization(id);
  return (
    <Loaded query={org} what="Organization">
      {(o) => <OrganizationView org={o} />}
    </Loaded>
  );
}

function OrganizationView({ org }: { org: OrganizationDetail }) {
  const navigate = useNavigate();
  const remove = useDeleteOrganization();
  const [editing, setEditing] = useState(false);
  const [addingContact, setAddingContact] = useState(false);
  const [addingDeal, setAddingDeal] = useState(false);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
  const stageOrder = (stage: string) => STAGES.findIndex((s) => s.key === stage);
  const deals = org.deals.slice().sort((a, b) => stageOrder(a.stage) - stageOrder(b.stage) || a.position - b.position);

  return (
    <>
      <RecordHeader
        back={<BackLink to="/organizations">Organizations</BackLink>}
        title={org.name}
        facts={[
          { label: "Industry", value: org.industry ?? <Muted>None</Muted> },
          {
            label: "Website",
            value: org.website ? (
              <a href={org.website} target="_blank" rel="noreferrer" className="text-info-text hover:underline">
                {org.website.replace(/^https?:\/\/(www\.)?/, "")}
              </a>
            ) : (
              <Muted>None</Muted>
            ),
          },
          { label: "Open deals", value: <span className="num">{org.open_deal_count}</span> },
          { label: "Open pipeline", value: <span className="num">{money(org.open_pipeline_cents)}</span> },
          { label: "Revenue won", value: <span className="num">{money(org.won_cents)}</span> },
        ]}
        actions={
          <>
            <Button variant="ghost" icon={<Pencil className="size-4" />} onClick={() => setEditing(true)}>
              Edit
            </Button>
            <Button
              variant="ghost"
              icon={<Trash2 className="size-4" />}
              onClick={() =>
                setDeleting({
                  name: org.name,
                  impactPath: impactPath.organization(org.id),
                  describe: organizationMessage,
                  onConfirm: () => remove.mutateAsync(org.id),
                  onDeleted: () => navigate("/organizations"),
                })
              }
            >
              Delete
            </Button>
          </>
        }
      >
        {org.notes && <p className="mt-5 max-w-3xl rounded-xl bg-page p-3.5 whitespace-pre-line">{org.notes}</p>}
      </RecordHeader>

      <div className="grid grid-cols-2 gap-4">
        <Panel
          title="Contacts"
          sub={`${org.contacts.length} ${org.contacts.length === 1 ? "person" : "people"}`}
          actions={
            <Button variant="ghost" icon={<Plus className="size-4" />} onClick={() => setAddingContact(true)}>
              Add contact
            </Button>
          }
        >
          <LinkedList
            items={org.contacts}
            empty="No contacts yet."
            to={(c) => `/contacts/${c.id}`}
            title={(c) => c.name}
            detail={(c) => [c.job_title, c.email].filter(Boolean).join(" · ") || "No details yet"}
            aside={(c) => <StatusBadge status={c.status} />}
          />
        </Panel>
        <Panel
          title="Deals"
          sub={`${deals.length} ${deals.length === 1 ? "deal" : "deals"}`}
          actions={
            <Button variant="ghost" icon={<Plus className="size-4" />} onClick={() => setAddingDeal(true)}>
              Add deal
            </Button>
          }
        >
          <LinkedList
            items={deals}
            empty="No deals yet."
            to={(d) => `/deals/${d.id}`}
            title={(d) => d.name}
            detail={(d) =>
              `${d.contact_name ?? "No main contact"} · ${STAGE[d.stage].open ? "closes" : "closed"} ${date(d.close_date)}`
            }
            aside={(d) => (
              <>
                {d.late && <LateBadge />}
                <StageBadge stage={d.stage} />
                <span className="num w-24 text-right font-semibold">{money(d.value_cents)}</span>
              </>
            )}
          />
        </Panel>
      </div>

      {editing && <OrganizationForm organization={org} onClose={() => setEditing(false)} />}
      {addingContact && <ContactForm organizationId={org.id} onClose={() => setAddingContact(false)} />}
      {addingDeal && <DealForm organizationId={org.id} onClose={() => setAddingDeal(false)} />}
      <ConfirmDelete target={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}
