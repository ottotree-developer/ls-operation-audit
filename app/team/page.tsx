import { Fragment } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/auth";
import { createAuditor, resetAuditorPassword, setUserRole, updateAuditor } from "./actions";
import type { ProfileRow } from "@/types/audit";

export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    added?: string;
    updated?: string;
    passwordReset?: string;
    edit?: string;
  }>;
}) {
  const { error: errorParam, added, updated, passwordReset, edit } = await searchParams;

  const [caller, { data: allProfiles, error }] = await Promise.all([
    getCurrentUser(),
    (await createClient())
      .from("profiles")
      .select("*")
      .order("full_name", { ascending: true })
      .returns<ProfileRow[]>(),
  ]);

  // Email lives on auth.users, not profiles — the admin client can see both
  // so the list can show which login goes with which name.
  const isAdmin = caller?.role === "admin";
  // Auditors only ever see and edit themselves.
  const profiles = (allProfiles ?? []).filter((p) => isAdmin || p.id === caller?.id);
  const admin = createAdminClient();
  const { data: authData } = await admin.auth.admin.listUsers();
  const emailById = new Map(
    (authData?.users ?? [])
      .filter((u) => isAdmin || u.id === caller?.id)
      .map((u) => [u.id, u.email ?? ""])
  );

  return (
    <div className="flex-1 px-4 py-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold">{isAdmin ? "Auditors" : "My Profile"}</h1>
        <p className="text-sm text-neutral-500">
          {isAdmin ? "Everyone who currently has a login. Admins can add and edit auditors." : "You can edit your own name, email and password."}
        </p>
      </div>

      {errorParam && <p className="text-sm text-fail">{errorParam}</p>}
      {added && (
        <p className="text-sm text-ok">
          &quot;{added}&quot; can now sign in with the email and password you set.
        </p>
      )}
      {updated && <p className="text-sm text-ok">&quot;{updated}&quot; was updated.</p>}
      {passwordReset && <p className="text-sm text-ok">Password updated.</p>}

      {error && <p className="text-sm text-fail">Couldn&apos;t load auditors: {error.message}</p>}

      <div className="rounded-lg border border-border overflow-hidden overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-border bg-sunk text-[12.5px] font-medium text-muted">
              <th className="text-left font-semibold px-3 py-2.5">Name</th>
              <th className="text-left font-semibold px-3 py-2.5">Email</th>
              <th className="text-left font-semibold px-3 py-2.5">Role</th>
              <th className="px-3 py-2.5 w-20"></th>
            </tr>
          </thead>
          <tbody>
            {profiles.map((profile) => {
              const isEditing = edit === profile.id;
              const email = emailById.get(profile.id) || "—";
              return (
                <Fragment key={profile.id}>
                  <tr className="border-b border-border last:border-b-0 bg-surface">
                    <td className="px-3 py-2.5 font-medium whitespace-nowrap">
                      {profile.full_name}
                      {profile.id === caller?.id && (
                        <span className="ml-1.5 text-[10px] font-semibold text-neutral-400">
                          YOU
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-neutral-500 whitespace-nowrap">{email}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span className={`chip ${profile.role === "admin" ? "bg-brand-bg text-brand" : "bg-sunk text-neutral-500"}`}>
                        {profile.role === "admin" ? "Admin" : "Auditor"}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      {isEditing ? (
                        <Link href="/team" className="text-xs font-medium text-neutral-500">
                          Cancel
                        </Link>
                      ) : (
                        <Link
                          href={`/team?edit=${profile.id}`}
                          className="text-xs font-semibold text-brand"
                        >
                          Edit
                        </Link>
                      )}
                    </td>
                  </tr>
                  {isEditing && (
                    <tr className="border-b border-border bg-neutral-50">
                      <td colSpan={4} className="px-3 py-3 space-y-3">
                        <form action={updateAuditor} className="space-y-2">
                          <input type="hidden" name="id" value={profile.id} />
                          <label className="block text-xs">
                            <span className="text-neutral-500">Name</span>
                            <input
                              name="fullName"
                              defaultValue={profile.full_name}
                              required
                              className="mt-0.5 w-full rounded-md border border-border px-2 py-1.5 text-sm"
                            />
                          </label>
                          <label className="block text-xs">
                            <span className="text-neutral-500">Email</span>
                            <input
                              name="email"
                              type="email"
                              defaultValue={email === "—" ? "" : email}
                              required
                              className="mt-0.5 w-full rounded-md border border-border px-2 py-1.5 text-sm"
                            />
                          </label>
                          <button
                            type="submit"
                            className="text-xs font-semibold text-white bg-foreground rounded-md px-3 py-1.5"
                          >
                            Save Changes
                          </button>
                        </form>

                        {isAdmin && (
                          <form action={setUserRole} className="flex items-center gap-2 text-xs">
                            <input type="hidden" name="id" value={profile.id} />
                            <input type="hidden" name="role" value={profile.role === "admin" ? "auditor" : "admin"} />
                            <span className="text-neutral-500">Role: {profile.role === "admin" ? "Admin" : "Auditor"}</span>
                            <button type="submit" className="font-semibold text-brand">
                              {profile.role === "admin" ? "Make auditor" : "Make admin"}
                            </button>
                          </form>
                        )}

                        <details className="text-xs">
                          <summary className="cursor-pointer font-medium text-neutral-500">
                            Change Password
                          </summary>
                          <form
                            action={resetAuditorPassword}
                            className="flex items-center gap-2 mt-2"
                          >
                            <input type="hidden" name="id" value={profile.id} />
                            <input
                              name="password"
                              type="password"
                              placeholder="New password (min. 6 characters)"
                              required
                              minLength={6}
                              className="flex-1 rounded-md border border-border px-2 py-1.5 text-xs"
                            />
                            <button
                              type="submit"
                              className="shrink-0 text-xs font-semibold text-white bg-foreground rounded-md px-3 py-1.5"
                            >
                              Update
                            </button>
                          </form>
                        </details>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {isAdmin && (
      <div className="card p-4 space-y-3">
        <h2 className="text-sm font-semibold">Add New Auditor</h2>
        <form action={createAuditor} className="space-y-2">
          <input
            name="fullName"
            placeholder="Full name"
            required
            className="w-full rounded-md border border-border px-3 py-2 text-sm"
          />
          <input
            name="email"
            type="email"
            placeholder="Email"
            required
            className="w-full rounded-md border border-border px-3 py-2 text-sm"
          />
          <input
            name="password"
            type="password"
            placeholder="Password (min. 6 characters)"
            required
            minLength={6}
            className="w-full rounded-md border border-border px-3 py-2 text-sm"
          />
          <select name="role" defaultValue="auditor" className="w-full rounded-md border border-border px-3 py-2 text-sm">
            <option value="auditor">Auditor — own audits only</option>
            <option value="admin">Admin — full access</option>
          </select>
          <p className="text-[11px] text-neutral-500">
            Share this password with them directly — there&apos;s no self-signup, so this is the
            only way they get access.
          </p>
          <button
            type="submit"
            className="w-full rounded-md bg-brand text-white font-semibold py-2.5 text-sm"
          >
            Add Auditor
          </button>
        </form>
      </div>
      )}
    </div>
  );
}
