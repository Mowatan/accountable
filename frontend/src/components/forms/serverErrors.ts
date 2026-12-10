import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { toast } from "sonner";
import { ApiError } from "../../api/client";

/**
 * Shows the server's validation errors under the matching fields, or a toast for anything else.
 * `rename` maps API field names to form field names, such as value_cents to value.
 */
export function showServerErrors<T extends FieldValues>(
  err: unknown,
  setError: UseFormSetError<T>,
  rename: Record<string, string> = {},
) {
  if (err instanceof ApiError && err.status === 422 && Object.keys(err.fieldErrors).length) {
    for (const [field, message] of Object.entries(err.fieldErrors)) {
      setError((rename[field] ?? field) as Path<T>, { type: "server", message }, { shouldFocus: true });
    }
    return;
  }
  toast.error(err instanceof ApiError ? err.message : "Couldn't save. Try again.");
}
