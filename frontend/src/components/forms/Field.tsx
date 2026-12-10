import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

export const INPUT =
  "w-full rounded-lg bg-panel px-3 py-2 text-ink shadow-[inset_0_0_0_1px_var(--line)] outline-none placeholder:text-ink-faint focus:shadow-[inset_0_0_0_2px_var(--primary)] aria-[invalid=true]:shadow-[inset_0_0_0_1.5px_var(--alert)]";

/** A labelled field with its error underneath, in plain words. */
export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: (props: { id: string; "aria-invalid": boolean; "aria-describedby"?: string }) => ReactNode;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium">
        {label}
      </label>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": error ? errorId : undefined })}
      {error ? (
        <p id={errorId} className="text-xs font-medium text-alert-text">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-ink-muted">{hint}</p>
      )}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className = "", ...props },
  ref,
) {
  return <input ref={ref} className={`${INPUT} ${className}`} {...props} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className = "", ...props },
  ref,
) {
  return <select ref={ref} className={`${INPUT} ${className}`} {...props} />;
});

/**
 * A select whose options come from the server. Until they arrive it's disabled and says "Loading…". The real
 * select is only rendered once they exist, so it can show the chosen one.
 */
export const LoadedSelect = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement> & { loaded: boolean; "aria-invalid"?: boolean }
>(function LoadedSelect({ loaded, children, ...props }, ref) {
  if (!loaded) {
    return (
      <Select id={props.id} aria-invalid={props["aria-invalid"]} aria-describedby={props["aria-describedby"]} disabled>
        <option>Loading…</option>
      </Select>
    );
  }
  return (
    <Select ref={ref} {...props}>
      {children}
    </Select>
  );
});

/** Records sorted by name, for pickers. */
export function byName<T extends { name: string }>(records: T[] | undefined): T[] {
  return (records ?? []).slice().sort((a, b) => a.name.localeCompare(b.name));
}

export const TextArea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function TextArea(
  { className = "", ...props },
  ref,
) {
  return <textarea ref={ref} rows={3} className={`${INPUT} resize-y ${className}`} {...props} />;
});
