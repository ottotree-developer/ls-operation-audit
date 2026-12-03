import { Fragment } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import type { OutletRow } from "@/types/audit";
import { createOutlet, updateOutletName, toggleOutletActive, deleteOutlet } from "./actions";

export default async function OutletsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; added?: string; updated?: string; edit?: string; del?: string; deleted?: string }>;
}) {
  const { error: errorParam, added, updated, edit, del, deleted } = await searchParams;
  if (!(await requireAdmin())) redirect("/");

  const supabase = await createClient();
  const { data: outlets, error } = await supabase
    .from("outlets")
    .select("*")
    .order("code")
    .returns<OutletRow[]>();
  const { data: auditRows } = await supabase.from("audits").select("id, outlet_id, inspection_date");
  const auditsByOutlet: Record<string, { count: number; latest: string | null }> = {};
  for (const a of (auditRows ?? []) as { outlet_id: string; inspection_date: string | null }[]) {
    const e = (auditsByOutlet[a.outlet_id] ??= { count: 0, latest: null });
    e.count += 1;
    if (a.inspection_date && (!e.latest || a.inspection_date > e.latest)) e.latest = a.inspection_date;
  }

  return (
    <div className="flex-1 px-4 py-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold">Outlets</h1>
        <p className="text-sm text-neutral-500">Every outlet available to audit. Admin only.</p>
      </div>

      {errorParam && <p className="text-sm text-fail">{errorParam}</p>}
      {added && (
        <p className="text-sm text-ok">
          Outlet &quot;{added}&quot; added — it&apos;s ready to audit from the Main Page.
        </p>
      )}
      {updated && <p className="text-sm text-ok">&quot;{updated}&quot; was updated.</p>}
      {deleted && <p className="text-sm text-ok">Deleted {deleted}.</p>}

      {error && <p className="text-sm text-fail">Couldn&apos;t load outlets: {error.message}</p>}

      <div className="rounded-lg border border-border overflow-hidden overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-border bg-sunk text-[12.5px] font-medium text-muted">
              <th className="text-left font-semibold px-3 py-2.5">Code</th>
              <th className="text-left font-semibold px-3 py-2.5">Outlet Location</th>
              <th className="px-3 py-2.5 w-20"></th>
              <th className="px-3 py-2.5 w-20"></th>
            </tr>
          </thead>
          <tbody>
            {(outlets ?? []).map((outlet) => {
              const isEditing = edit === outlet.id;
              const isDeleting = del === outlet.id;
              const stats = auditsByOutlet[outlet.id] ?? { count: 0, latest: null };
              return (
                <Fragment key={outlet.id}>
                  <tr className="border-b border-border last:border-b-0 bg-surface">
                    <td className="px-3 py-2.5 font-mono font-bold whitespace-nowrap">
                      {outlet.code}
                    </td>
                    <td className="px-3 py-2.5 text-neutral-500 whitespace-nowrap">
                      {outlet.name || <span className="italic">Unnamed</span>}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <form action={toggleOutletActive}>
                        <input type="hidden" name="id" value={outlet.id} />
                        <input type="hidden" name="isActive" value={String(outlet.is_active)} />
                        <button
                          type="submit"
                          className={`text-xs font-semibold px-2 py-1 rounded-full ${
                            outlet.is_active
                              ? "bg-ok-bg text-ok"
                              : "bg-neutral-200 text-neutral-600"
                          }`}
                        >
                          {outlet.is_active ? "Active" : "Inactive"}
                        </button>
                      </form>
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      {isEditing || isDeleting ? (
                        <Link href="/outlets" className="text-xs font-medium text-neutral-500">
                          Cancel
                        </Link>
                      ) : (
                        <span className="inline-flex items-center gap-3">
                          <Link
                            href={`/outlets?edit=${outlet.id}`}
                            className="text-xs font-semibold text-brand"
                          >
                            Edit
                          </Link>
                          <Link
                            href={`/outlets?del=${outlet.id}`}
                            className="text-xs font-semibold text-fail"
                          >
                            Delete
                          </Link>
                        </span>
                      )}
                    </td>
                  </tr>
                  {isEditing && (
                    <tr className="border-b border-border bg-neutral-50">
                      <td colSpan={4} className="px-3 py-3">
                        <form action={updateOutletName} className="flex items-end gap-2">
                          <input type="hidden" name="id" value={outlet.id} />
                          <label className="flex-1 block text-xs">
                            <span className="text-neutral-500">Outlet Location</span>
                            <input
                              name="name"
                              defaultValue={outlet.name ?? ""}
                              placeholder="Outlet location"
                              className="mt-0.5 w-full rounded-md border border-border px-2 py-1.5 text-sm"
                            />
                          </label>
                          <button
                            type="submit"
                            className="shrink-0 text-xs font-semibold text-white bg-foreground rounded-md px-3 py-1.5"
                          >
                            Save Changes
                          </button>
                        </form>
                      </td>
                    </tr>
                  )}
                  {isDeleting && (
                    <tr className="border-b border-border bg-fail/5">
                      <td colSpan={4} className="px-3 py-3">
                        <form
                          action={deleteOutlet}
                          className="space-y-3 sticky left-3 w-[calc(100vw-4rem)] max-w-xl whitespace-normal"
                        >
                          <input type="hidden" name="id" value={outlet.id} />
                          <div>
                            <p className="text-sm font-bold text-fail">
                              Delete {outlet.code}
                              {outlet.name ? ` · ${outlet.name}` : ""} permanently?
                            </p>
                            <p className="text-xs text-neutral-600 mt-1">
                              {stats.count > 0 ? (
                                <>
                                  This outlet has <b>{stats.count} audit{stats.count === 1 ? "" : "s"}</b>
                                  {stats.latest ? <> (latest {stats.latest})</> : null}. They will be deleted
                                  with it, including every finding and photo, on every device and the
                                  dashboard. This can&apos;t be undone — download any reports you need first.
                                  To just hide the outlet, set it to Inactive instead.
                                </>
                              ) : (
                                <>This outlet has no audits. It will be removed from the outlet list. This can&apos;t be undone.</>
                              )}
                            </p>
                          </div>
                          {stats.count > 0 && (
                            <label className="block text-xs">
                              <span className="text-neutral-500">Reason (required, kept in the deletion log)</span>
                              <input
                                name="reason"
                                required
                                placeholder="e.g. Outlet closed down"
                                className="mt-0.5 w-full rounded-md border border-border px-2 py-1.5 text-sm bg-surface"
                              />
                            </label>
                          )}
                          <div className="flex flex-col sm:flex-row sm:items-end gap-2">
                            <label className="flex-1 block text-xs">
                              <span className="text-neutral-500">
                                Type <b className="font-mono">{outlet.code}</b> to confirm
                              </span>
                              <input
                                name="confirmCode"
                                required
                                autoComplete="off"
                                placeholder={outlet.code}
                                className="mt-0.5 w-full rounded-md border border-border px-2 py-1.5 text-sm font-mono uppercase bg-surface"
                              />
                            </label>
                            <button
                              type="submit"
                              className="shrink-0 text-xs font-semibold text-white bg-fail rounded-md px-3 py-2"
                            >
                              Delete Permanently
                            </button>
                          </div>
                        </form>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="card p-4">
        <h2 className="text-sm font-semibold mb-3">Add New Outlet</h2>
        <form action={createOutlet} className="flex flex-col sm:flex-row gap-2">
          <input
            name="code"
            placeholder="Code (e.g. NEW)"
            required
            maxLength={10}
            className="w-full sm:w-28 rounded-md border border-border px-3 py-2 text-sm font-mono uppercase"
          />
          <input
            name="name"
            placeholder="Outlet location (optional — can add later)"
            className="flex-1 rounded-md border border-border px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="shrink-0 rounded-md bg-brand text-white font-semibold px-4 py-2 text-sm"
          >
            Add Outlet
          </button>
        </form>
      </div>
    </div>
  );
}
