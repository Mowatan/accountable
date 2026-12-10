import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useDeleteActivity, useSaveActivity } from "../../api/hooks";
import type { Activity } from "../../api/types";
import { date, relativeTime } from "../../lib/format";
import { ACTIVITY_TYPES } from "../../lib/stages";
import { ActivityIcon, FollowUpChip } from "../badges/Badges";
import { ConfirmDelete, type DeleteTarget } from "../dialogs/ConfirmDelete";
import { ActivityForm } from "../forms/ActivityForm";
import { IconButton } from "../ui/Button";

/** Everything that happened with a contact or deal, newest first. */
export function Timeline({ activities, showDeal = false }: { activities: Activity[]; showDeal?: boolean }) {
  const [editing, setEditing] = useState<Activity | null>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
  const remove = useDeleteActivity();

  if (activities.length === 0) {
    return (
      <p className="py-6 text-center text-ink-muted">
        Nothing logged yet. Log a note, call or email to start the timeline.
      </p>
    );
  }

  return (
    <>
      <ol className="flex flex-col gap-2" aria-label="Timeline">
        {activities.map((a) => (
          <li key={a.id} className="group grid grid-cols-[28px_1fr_auto] gap-3 rounded-xl bg-page p-3">
            <span className="mt-0.5 grid size-7 place-items-center rounded-lg bg-panel">
              <ActivityIcon type={a.type} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                <span className="font-semibold text-ink">{ACTIVITY_TYPES[a.type].label}</span>
                <time dateTime={a.occurred_at} title={date(a.occurred_at.slice(0, 10))}>
                  {relativeTime(a.occurred_at)}
                </time>
                {showDeal && a.deal_id && a.deal_name && (
                  <span>
                    on{" "}
                    <Link to={`/deals/${a.deal_id}`} className="font-medium text-info-text hover:underline">
                      {a.deal_name}
                    </Link>
                  </span>
                )}
                <FollowUpChip state={a.follow_up_state} date={a.follow_up_date} />
              </div>
              <p className="mt-1 font-medium break-words">{a.description}</p>
            </div>
            <div className="flex items-start gap-0.5">
              {a.follow_up_state && a.follow_up_state !== "done" && <MarkDone activity={a} />}
              {a.type !== "stage_change" && (
                <div className="flex opacity-60 transition group-hover:opacity-100 focus-within:opacity-100">
                  <IconButton label="Edit activity" onClick={() => setEditing(a)}>
                    <Pencil className="size-4" />
                  </IconButton>
                  <IconButton
                    label="Delete activity"
                    tone="danger"
                    onClick={() =>
                      setDeleting({
                        name: `this ${ACTIVITY_TYPES[a.type].label.toLowerCase()}`,
                        describe: () => "It will be removed from every timeline and from recent activity.",
                        onConfirm: () => remove.mutateAsync(a.id),
                      })
                    }
                  >
                    <Trash2 className="size-4" />
                  </IconButton>
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
      {editing && <ActivityForm activity={editing} onClose={() => setEditing(null)} />}
      <ConfirmDelete target={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}

/** One click marks a follow-up done. */
export function MarkDone({ activity }: { activity: Activity }) {
  const save = useSaveActivity();
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={false}
      aria-label={`Mark done: ${activity.description}`}
      title="Mark done"
      disabled={save.isPending}
      onClick={async (e) => {
        e.stopPropagation();
        try {
          await save.mutateAsync({ id: activity.id, body: { done: true } });
          toast.success("Follow-up marked done");
        } catch {
          toast.error("Couldn't mark it done. Try again.");
        }
      }}
      className="m-1 grid size-[22px] place-items-center rounded-[7px] bg-panel shadow-[inset_0_0_0_1.5px_rgb(7_59_76/0.3)] transition hover:shadow-[inset_0_0_0_2px_var(--won)] disabled:opacity-50"
    />
  );
}
