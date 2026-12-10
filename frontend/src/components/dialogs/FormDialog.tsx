import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "../ui/Button";

/** Lets the form's Cancel button go through the same "discard changes?" check as Escape. */
const RequestClose = createContext<() => void>(() => {});

/**
 * A centred dialog for adding or editing a record. Escape, Cancel and the close button all close it,
 * but if anything was changed it asks first.
 */
export function FormDialog({
  open,
  onClose,
  title,
  wide = false,
  dirty,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  wide?: boolean;
  dirty: boolean;
  children: ReactNode;
}) {
  const [confirming, setConfirming] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const keepEditing = useRef<HTMLButtonElement>(null);

  // Asking "Discard your changes?" moves focus to its safe answer.
  useEffect(() => {
    if (confirming) keepEditing.current?.focus();
  }, [confirming]);

  const requestClose = () => {
    if (dirty) setConfirming(true);
    else onClose();
  };

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && requestClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay fixed inset-0 z-40 bg-ink/30" />
        <Dialog.Content
          ref={content}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            // Start in the field the form marks with data-autofocus, rather than on the close button.
            const field = content.current?.querySelector<HTMLElement>("[data-autofocus]");
            if (field) {
              event.preventDefault();
              field.focus();
            }
          }}
          className={`dialog-content fixed top-1/2 left-1/2 z-50 max-h-[calc(100vh-48px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[18px] bg-panel p-6 shadow-lift ${wide ? "w-[560px]" : "w-[480px]"}`}
        >
          <div className="mb-5 flex items-start justify-between">
            <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
            <button
              type="button"
              aria-label="Close"
              onClick={requestClose}
              className="rounded-md p-1 text-ink-muted hover:bg-wash hover:text-ink"
            >
              <X className="size-5" />
            </button>
          </div>
          <RequestClose.Provider value={requestClose}>{children}</RequestClose.Provider>
          {confirming && (
            <div
              role="alertdialog"
              aria-label="Discard changes?"
              className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-page p-3"
            >
              <span className="font-medium">Discard your changes?</span>
              <div className="flex gap-2">
                <Button ref={keepEditing} variant="ghost" onClick={() => setConfirming(false)}>
                  Keep editing
                </Button>
                <Button
                  variant="danger"
                  onClick={() => {
                    setConfirming(false);
                    onClose();
                  }}
                >
                  Discard
                </Button>
              </div>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function FormActions({ saving, saveLabel = "Save" }: { saving: boolean; saveLabel?: string }) {
  const requestClose = useContext(RequestClose);
  return (
    <div className="mt-6 flex justify-end gap-2">
      <Button variant="ghost" onClick={requestClose}>
        Cancel
      </Button>
      <Button type="submit" disabled={saving}>
        {saving ? "Saving…" : saveLabel}
      </Button>
    </div>
  );
}
