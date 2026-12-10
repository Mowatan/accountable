import { zodResolver } from "@hookform/resolvers/zod";
import { format, parseISO } from "date-fns";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { useContacts, useDeals, useSaveActivity } from "../../api/hooks";
import type { Activity } from "../../api/types";
import { activitySchema, idOrNull, type ActivityForm as Values } from "../../lib/validation";
import { ActivityIcon } from "../badges/Badges";
import { FormActions, FormDialog } from "../dialogs/FormDialog";
import { byName, Field, Input, LoadedSelect, TextArea } from "./Field";
import { showServerErrors } from "./serverErrors";

const TYPES = [
  { key: "note", label: "Note" },
  { key: "call", label: "Call" },
  { key: "email", label: "Email" },
] as const;

function defaultsFor(activity: Activity | undefined, contactId?: number | null, dealId?: number | null): Values {
  const toInput = (d: Date) => format(d, "yyyy-MM-dd'T'HH:mm");
  if (!activity) {
    return {
      type: "note",
      contact_id: String(contactId ?? ""),
      deal_id: String(dealId ?? ""),
      description: "",
      occurred_at: toInput(new Date()),
      follow_up_date: "",
      done: false,
    };
  }
  return {
    type: activity.type === "stage_change" ? "note" : activity.type,
    contact_id: String(activity.contact_id ?? contactId ?? ""),
    deal_id: String(activity.deal_id ?? dealId ?? ""),
    description: activity.description,
    occurred_at: toInput(parseISO(activity.occurred_at)),
    follow_up_date: activity.follow_up_date ?? "",
    done: activity.done,
  };
}

/** Log or edit a note, call or email, optionally with a follow-up date. */
export function ActivityForm({
  activity,
  contactId,
  dealId,
  onClose,
}: {
  activity?: Activity;
  contactId?: number | null;
  dealId?: number | null;
  onClose: () => void;
}) {
  const save = useSaveActivity();
  const contacts = useContacts();
  const deals = useDeals();
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isDirty },
  } = useForm<Values>({
    resolver: zodResolver(activitySchema),
    defaultValues: defaultsFor(activity, contactId, dealId),
  });
  const followUp = useWatch({ control, name: "follow_up_date" });

  const submit = handleSubmit(async (v) => {
    try {
      await save.mutateAsync({
        id: activity?.id,
        body: {
          type: v.type,
          contact_id: idOrNull(v.contact_id),
          deal_id: idOrNull(v.deal_id),
          description: v.description.trim(),
          occurred_at: `${v.occurred_at}:00`,
          follow_up_date: v.follow_up_date || null,
          done: v.follow_up_date ? v.done : false,
        },
      });
      toast.success(activity ? "Activity saved" : "Activity logged");
      onClose();
    } catch (err) {
      showServerErrors(err, setError);
    }
  });

  return (
    <FormDialog open onClose={onClose} title={activity ? "Edit activity" : "Log activity"} dirty={isDirty}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <fieldset>
          <legend className="mb-1.5 text-[13px] font-medium">Type</legend>
          <div className="flex gap-2">
            {TYPES.map((t) => (
              <label
                key={t.key}
                className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 font-medium shadow-[inset_0_0_0_1px_var(--line)] has-checked:bg-ink has-checked:text-white has-checked:shadow-none has-focus-visible:ring-2 has-focus-visible:ring-primary"
              >
                <input type="radio" value={t.key} {...register("type")} className="sr-only" />
                <ActivityIcon type={t.key} />
                {t.label}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Contact" error={errors.contact_id?.message}>
            {(a) => (
              <LoadedSelect {...a} {...register("contact_id")} loaded={Boolean(contacts.data)}>
                <option value="">No contact</option>
                {byName(contacts.data).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </LoadedSelect>
            )}
          </Field>
          <Field label="Deal" error={errors.deal_id?.message}>
            {(a) => (
              <LoadedSelect {...a} {...register("deal_id")} loaded={Boolean(deals.data)}>
                <option value="">No deal</option>
                {byName(deals.data).map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                    {d.organization_name ? ` (${d.organization_name})` : ""}
                  </option>
                ))}
              </LoadedSelect>
            )}
          </Field>
        </div>
        <Field label="What happened" error={errors.description?.message}>
          {(a) => (
            <TextArea
              {...a}
              {...register("description")}
              data-autofocus
              placeholder="Agreed payment terms, legal to review"
            />
          )}
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="When" error={errors.occurred_at?.message}>
            {(a) => <Input {...a} {...register("occurred_at")} type="datetime-local" className="num" />}
          </Field>
          <Field label="Follow up on" error={errors.follow_up_date?.message} hint="Optional">
            {(a) => <Input {...a} {...register("follow_up_date")} type="date" className="num" />}
          </Field>
        </div>
        {followUp && (
          <label className="flex items-center gap-2 font-medium">
            <input type="checkbox" {...register("done")} className="size-4 accent-[var(--won)]" />
            Follow-up done
          </label>
        )}
        <FormActions saving={save.isPending} saveLabel={activity ? "Save" : "Log activity"} />
      </form>
    </FormDialog>
  );
}
