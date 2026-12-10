import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { useContacts, useOrganizations, useSaveDeal, type Payload } from "../../api/hooks";
import type { Deal, Stage } from "../../api/types";
import { toCents, toDollarsInput } from "../../lib/format";
import { STAGE, STAGES } from "../../lib/stages";
import { dealSchema, idOrNull, type DealForm as Values } from "../../lib/validation";
import { FormActions, FormDialog } from "../dialogs/FormDialog";
import { byName, Field, Input, LoadedSelect, Select } from "./Field";
import { showServerErrors } from "./serverErrors";

function defaultsFor(deal: Deal | undefined, stage: Stage, organizationId: number | undefined): Values {
  if (!deal) {
    return {
      name: "",
      organization_id: String(organizationId ?? ""),
      contact_id: "",
      stage,
      value: "",
      probability: String(STAGE[stage].probability),
      close_date: "",
    };
  }
  return {
    name: deal.name,
    organization_id: String(deal.organization_id ?? organizationId ?? ""),
    contact_id: String(deal.contact_id ?? ""),
    stage: deal.stage,
    value: toDollarsInput(deal.value_cents),
    probability: String(deal.probability),
    close_date: deal.close_date ?? "",
  };
}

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
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors, isDirty, dirtyFields },
  } = useForm<Values>({
    resolver: zodResolver(dealSchema),
    defaultValues: defaultsFor(deal, stage, organizationId),
  });

  // A deal takes its new stage's usual probability, unless one was typed in this edit (spec Decision 8).
  // Typing is tracked here rather than with dirtyFields, which also counts a probability filled in from
  // a stage once it differs from the starting value.
  const [typedProbability, setTypedProbability] = useState(false);
  const chosenStage = useWatch({ control, name: "stage" });
  const chosenOrg = useWatch({ control, name: "organization_id" });
  useEffect(() => {
    if (!typedProbability) {
      const usual = chosenStage === deal?.stage ? deal.probability : STAGE[chosenStage].probability;
      setValue("probability", String(usual), { shouldDirty: false });
    }
  }, [chosenStage, typedProbability, deal, setValue]);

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
    // When editing, send only what changed, so the server's stage rules fill in the rest. The probability
    // is sent only if it was typed.
    const sentKey: Record<string, keyof Values> = { value_cents: "value" };
    const body = deal
      ? Object.fromEntries(Object.entries(all).filter(([key]) => dirtyFields[(sentKey[key] ?? key) as keyof Values]))
      : { ...all };
    if (!typedProbability) delete body.probability;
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
  const sortedContacts = byName(contacts.data);
  const atOrg = sortedContacts.filter((c) => c.organization_id === orgId);
  const others = sortedContacts.filter((c) => c.organization_id !== orgId);
  const orgName = byName(orgs.data).find((o) => o.id === orgId)?.name;
  const closed = chosenStage === "won" || chosenStage === "lost";
  const [title, saveLabel] = deal ? ["Edit deal", "Save"] : ["Add deal", "Add deal"];

  return (
    <FormDialog open onClose={onClose} title={title} wide dirty={isDirty}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="Name" error={errors.name?.message}>
          {(a) => <Input {...a} {...register("name")} data-autofocus placeholder="Annual contract" />}
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Organization" error={errors.organization_id?.message}>
            {(a) => (
              <LoadedSelect {...a} {...register("organization_id")} loaded={Boolean(orgs.data)}>
                <option value="">Choose an organization</option>
                {byName(orgs.data).map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </LoadedSelect>
            )}
          </Field>
          <Field label="Main contact" error={errors.contact_id?.message}>
            {(a) => (
              <LoadedSelect {...a} {...register("contact_id")} loaded={Boolean(contacts.data)}>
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
              </LoadedSelect>
            )}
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
            {(a) => (
              <Input
                {...a}
                {...register("probability", { onChange: () => setTypedProbability(true) })}
                inputMode="numeric"
                className="num"
              />
            )}
          </Field>
        </div>
        <Field
          label={closed ? "Close date" : "Expected close date"}
          error={errors.close_date?.message}
          hint={!deal && closed ? "Leave empty to use today" : undefined}
        >
          {(a) => <Input {...a} {...register("close_date")} type="date" className="num" />}
        </Field>
        <FormActions saving={save.isPending} saveLabel={saveLabel} />
      </form>
    </FormDialog>
  );
}
