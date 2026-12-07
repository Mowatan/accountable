import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { useContacts, useOrganizations, useSaveDeal, type Payload } from "../../api/hooks";
import type { Deal, Stage } from "../../api/types";
import { toCents, toDollarsInput } from "../../lib/format";
import { STAGE, STAGES } from "../../lib/stages";
import { dealSchema, idOrNull, type DealForm as Values } from "../../lib/validation";
import { FormActions, FormDialog } from "../dialogs/FormDialog";
import { Field, Input, Select } from "./Field";
import { showServerErrors } from "./serverErrors";

export function DealForm({
  deal,
  stage = "new",
  organizationId,
  onClose,
  onSaved,
}: {
  deal?: Deal;
  /** The stage for a new deal, such as the pipeline column it was added from. */
  stage?: Stage;
  organizationId?: number;
  onClose: () => void;
  onSaved?: (deal: Deal) => void;
}) {
  const save = useSaveDeal();
  const orgs = useOrganizations();
  const contacts = useContacts();
  const startStage = deal?.stage ?? stage;
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors, isDirty, dirtyFields },
  } = useForm<Values>({
    resolver: zodResolver(dealSchema),
    defaultValues: {
      name: deal?.name ?? "",
      organization_id: String(deal?.organization_id ?? organizationId ?? ""),
      contact_id: String(deal?.contact_id ?? ""),
      stage: startStage,
      value: deal ? toDollarsInput(deal.value_cents) : "",
      probability: String(deal?.probability ?? STAGE[startStage].probability),
      close_date: deal?.close_date ?? "",
    },
  });

  // A deal takes its new stage's usual probability, unless one was typed in this edit (spec Concern 8).
  const chosenStage = useWatch({ control, name: "stage" });
  const chosenOrg = useWatch({ control, name: "organization_id" });
  useEffect(() => {
    if (!dirtyFields.probability) {
      const usual = chosenStage === deal?.stage ? deal.probability : STAGE[chosenStage].probability;
      setValue("probability", String(usual), { shouldDirty: false });
    }
  }, [chosenStage, dirtyFields.probability, deal, setValue]);

  const submit = handleSubmit(async (v) => {
    const all: Payload = {
      name: v.name.trim(),
      organization_id: idOrNull(v.organization_id),
      contact_id: idOrNull(v.contact_id),
      stage: v.stage,
      value_cents: toCents(v.value) ?? 0,
      probability: Number(v.probability),
      close_date: v.close_date || null,
    };
    // When editing, send only what changed, so the server's stage rules fill in the rest.
    const sentKey: Record<string, keyof Values> = { value_cents: "value" };
    const body = deal
      ? Object.fromEntries(Object.entries(all).filter(([key]) => dirtyFields[(sentKey[key] ?? key) as keyof Values]))
      : Object.fromEntries(Object.entries(all).filter(([key]) => key !== "probability" || dirtyFields.probability));
    if (deal && !("organization_id" in body)) body.organization_id = all.organization_id;
    try {
      const saved = await save.mutateAsync({ id: deal?.id, body });
      toast.success(deal ? `Saved ${saved.name}` : `Added ${saved.name}`);
      onClose();
      onSaved?.(saved);
    } catch (err) {
      showServerErrors(err, setError, { value_cents: "value" });
    }
  });

  const orgId = Number(chosenOrg);
  const sortedContacts = (contacts.data ?? []).slice().sort((a, b) => a.name.localeCompare(b.name));
  const atOrg = sortedContacts.filter((c) => c.organization_id === orgId);
  const others = sortedContacts.filter((c) => c.organization_id !== orgId);
  const orgName = orgs.data?.find((o) => o.id === orgId)?.name;

  return (
    <FormDialog open onClose={onClose} title={deal ? "Edit deal" : "Add deal"} wide dirty={isDirty}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="Name" error={errors.name?.message}>
          {(a) => <Input {...a} {...register("name")} autoFocus placeholder="Annual contract" />}
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Organization" error={errors.organization_id?.message}>
            {(a) =>
              orgs.data ? (
                <Select {...a} {...register("organization_id")}>
                  <option value="">Choose an organization</option>
                  {orgs.data
                    .slice()
                    .sort((x, y) => x.name.localeCompare(y.name))
                    .map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                </Select>
              ) : (
                <Select {...a} disabled>
                  <option>Loading…</option>
                </Select>
              )
            }
          </Field>
          <Field label="Main contact" error={errors.contact_id?.message}>
            {(a) =>
              contacts.data ? (
                <Select {...a} {...register("contact_id")}>
                  <option value="">No main contact</option>
                  {atOrg.length > 0 && (
                    <optgroup label={`At ${orgName}`}>
                      {atOrg.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label={atOrg.length ? "Everyone else" : "Contacts"}>
                    {others.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.organization_name ? ` (${c.organization_name})` : ""}
                      </option>
                    ))}
                  </optgroup>
                </Select>
              ) : (
                <Select {...a} disabled>
                  <option>Loading…</option>
                </Select>
              )
            }
          </Field>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <Field label="Stage" error={errors.stage?.message}>
            {(a) => (
              <Select {...a} {...register("stage")}>
                {STAGES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Value (US$)" error={errors.value?.message}>
            {(a) => <Input {...a} {...register("value")} inputMode="decimal" placeholder="25,000" className="num" />}
          </Field>
          <Field label="Probability (%)" error={errors.probability?.message}>
            {(a) => <Input {...a} {...register("probability")} inputMode="numeric" className="num" />}
          </Field>
        </div>
        <Field
          label={chosenStage === "won" || chosenStage === "lost" ? "Close date" : "Expected close date"}
          error={errors.close_date?.message}
          hint={!deal && (chosenStage === "won" || chosenStage === "lost") ? "Leave empty to use today" : undefined}
        >
          {(a) => <Input {...a} {...register("close_date")} type="date" className="num" />}
        </Field>
        <FormActions saving={save.isPending} saveLabel={deal ? "Save" : "Add deal"} />
      </form>
    </FormDialog>
  );
}
