import { Link } from "react-router-dom";

export function NotFound({ what = "Page" }: { what?: string }) {
  return (
    <div className="panel mx-auto mt-16 max-w-md p-10 text-center">
      <h1 className="text-[28px] font-semibold">{what} not found</h1>
      <p className="mt-2 text-ink-muted">The address may be wrong, or the record may have been deleted.</p>
      <Link to="/" className="mt-6 inline-block rounded-lg bg-primary px-3.5 py-2 text-[13px] font-semibold">
        Go to the dashboard
      </Link>
    </div>
  );
}
