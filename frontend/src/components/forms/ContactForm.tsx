import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useOrganizations, useSaveContact } from "../../api/hooks";
import type { Contact } from "../../api/types";
import { STATUSES } from "../../lib/stages";
import { contactSchema, idOrNull, textOrNull, type ContactForm as Values } from "../../lib/validation";
import { FormActions, FormDialog } from "../dialogs/FormDialog";
import { Field, Input, Select } from "./Field";
import { showServerErrors } from "./serverErrors";

export function ContactForm({
  contact,
  organizationId,
  onClose,
  onSaved,
}: {
  contact?: Contact;
  /** Preselects the organization when adding a contact from its page. */
  organizationId?: number;
  onClose: () => void;
  onSaved?: (contact: Contact) => void;
}) {
  const save = useSaveContact();
  const orgs = useOrganizations();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useForm<Values>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: contact?.name ?? "",
      email: contact?.email ?? "",
      phone: contact?.phone ?? "",
      job_title: contact?.job_title ?? "",
      organization_id: String(contact?.organization_id ?? organizationId ?? ""),
      status: contact?.status ?? "lead",
    },
  });

  const submit = handleSubmit(async (v) => {
    try {
      const saved = await save.mutateAsync({
        id: contact?.id,
        body: {
          name: v.name.trim(),
          email: textOrNull(v.email),
          phone: textOrNull(v.phone),
          job_title: textOrNull(v.job_title),
          organization_id: idOrNull(v.organization_id),
          status: v.status,
        },
      });
      toast.success(contact ? `Saved ${saved.name}` : `Added ${saved.name}`);
      onClose();
      onSaved?.(saved);
    } catch (err) {
      showServerErrors(err, setError);
    }
  });

  return (
    <FormDialog open onClose={onClose} title={contact ? "Edit contact" : "Add contact"} dirty={isDirty}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="Name" error={errors.name?.message}>
          {(a) => <Input {...a} {...register("name")} autoFocus placeholder="Jo Park" />}
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Email" error={errors.email?.message}>
            {(a) => <Input {...a} {...register("email")} type="email" placeholder="name@company.com" />}
          </Field>
          <Field label="Phone" error={errors.phone?.message}>
            {(a) => <Input {...a} {...register("phone")} type="tel" />}
          </Field>
        </div>
        <Field label="Job title" error={errors.job_title?.message}>
          {(a) => <Input {...a} {...register("job_title")} />}
        </Field>
        <Field label="Organization" error={errors.organization_id?.message}>
          {(a) =>
            // Rendered once the options exist, so the select can show the chosen one.
            orgs.data ? (
              <Select {...a} {...register("organization_id")}>
                <option value="">No organization</option>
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
        <Field label="Status" error={errors.status?.message}>
          {(a) => (
            <Select {...a} {...register("status")}>
              {STATUSES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <FormActions saving={save.isPending} saveLabel={contact ? "Save" : "Add contact"} />
      </form>
    </FormDialog>
  );
}
