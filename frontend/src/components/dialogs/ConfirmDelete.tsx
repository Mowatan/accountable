import * as Dialog from "@radix-ui/react-dialog";
import { toast } from "sonner";
import { useImpact, type Impact } from "../../api/hooks";
import { ApiError } from "../../api/client";
import { Button } from "../ui/Button";

export interface DeleteTarget<T extends Impact = Impact> {
  name: string;
  /** The delete-impact endpoint, for the real counts. Left out when nothing can be linked. */
  impactPath?: string;
  /**
   * The impact is undefined when there's no impactPath. A method, so a target for one kind of record
   * still counts as a DeleteTarget.
   */
  describe(impact: T | undefined): string;
  onConfirm: () => Promise<unknown>;
  /** Called once the record is gone, to leave its page for example. */
  onDeleted?: () => void;
}

/** Asks before deleting, naming the record and saying what happens to what's linked to it. */
export function ConfirmDelete({ target, onClose }: { target: DeleteTarget | null; onClose: () => void }) {
  const impact = useImpact(target?.impactPath ?? null);
  const needsImpact = Boolean(target?.impactPath);
  const ready = !needsImpact || impact.data !== undefined;

  const confirm = async () => {
    if (!target) return;
    try {
      await target.onConfirm();
      toast.success(`Deleted ${target.name}`);
      onClose();
      target.onDeleted?.();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't delete. Try again.");
    }
  };

  return (
    <Dialog.Root open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay fixed inset-0 z-40 bg-ink/30" />
        <Dialog.Content className="dialog-content fixed top-1/2 left-1/2 z-50 w-[480px] -translate-x-1/2 -translate-y-1/2 rounded-[18px] bg-panel p-6 shadow-lift">
          <Dialog.Title className="text-lg font-semibold">Delete {target?.name}?</Dialog.Title>
          <Dialog.Description className="mt-2 min-h-10 text-ink-muted">
            {target && ready
              ? target.describe(impact.data)
              : impact.isError
                ? "Couldn't check what's linked to it."
                : "Checking what's linked to it…"}
          </Dialog.Description>
          <div className="mt-6 flex justify-end gap-2">
            {/* Radix moves focus to Cancel, the first button, when the dialog opens. */}
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirm} disabled={!ready}>
              Delete
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
