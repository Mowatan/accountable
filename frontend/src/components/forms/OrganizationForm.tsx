import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useSaveOrganization } from "../../api/hooks";
import type { Organization } from "../../api/types";
import { organizationSchema, textOrNull, withScheme, type OrganizationForm as Values } from "../../lib/validation";
import { FormActions, FormDialog } from "../dialogs/FormDialog";
import { Field, Input, TextArea } from "./Field";
import { showServerErrors } from "./serverErrors";

export function OrganizationForm({
  organization,
  onClose,
  onSaved,
}: {
  organization?: Organization;
  onClose: () => void;
  onSaved?: (org: Organization) => void;
}) {
  const save = useSaveOrganization();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useForm<Values>({
    resolver: zodResolver(organizationSchema),
    defaultValues: {
      name: organization?.name ?? "",
      website: organization?.website ?? "",
      industry: organization?.industry ?? "",
      notes: organization?.notes ?? "",
    },
  });

  const submit = handleSubmit(async (v) => {
    try {
      const saved = await save.mutateAsync({
        id: organization?.id,
        body: {
          name: v.name.trim(),
          website: textOrNull(withScheme(v.website)),
          industry: textOrNull(v.industry),
          notes: textOrNull(v.notes),
        },
      });
      toast.success(organization ? `Saved ${saved.name}` : `Added ${saved.name}`);
      onClose();
      onSaved?.(saved);
    } catch (err) {
      showServerErrors(err, setError);
    }
  });

  return (
    <FormDialog open onClose={onClose} title={organization ? "Edit organization" : "Add organization"} dirty={isDirty}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="Name" error={errors.name?.message}>
          {(a) => <Input {...a} {...register("name")} data-autofocus placeholder="Acme Corp" />}
        </Field>
        <Field label="Website" error={errors.website?.message}>
          {(a) => <Input {...a} {...register("website")} placeholder="www.company.com" />}
        </Field>
        <Field label="Industry" error={errors.industry?.message}>
          {(a) => <Input {...a} {...register("industry")} placeholder="Retail" />}
        </Field>
        <Field label="Notes" error={errors.notes?.message}>
          {(a) => <TextArea {...a} {...register("notes")} />}
        </Field>
        <FormActions saving={save.isPending} saveLabel={organization ? "Save" : "Add organization"} />
      </form>
    </FormDialog>
  );
}
