import { createClient } from "@/lib/supabase/server";

export async function getSessionUser() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user;
  } catch {
    // Supabase not reachable/configured yet — treat as signed out rather than crashing.
    return null;
  }
}

export async function getProfile() {
  const supabase = await createClient();
  const user = await getSessionUser();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  return data;
}

export type CurrentUser = { id: string; email: string | null; name: string; role: "admin" | "auditor" };

/** Signed-in user plus their profile name and role (role falls back to auditor). */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const user = await getSessionUser();
  if (!user) return null;
  let profile: { full_name?: string; role?: string } | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
    profile = data;
  } catch {
    profile = null;
  }
  return {
    id: user.id,
    email: user.email ?? null,
    name: profile?.full_name || user.email || "Auditor",
    role: profile?.role === "admin" ? "admin" : "auditor",
  };
}

/** For server actions / pages that only admins may use. */
export async function requireAdmin(): Promise<CurrentUser | null> {
  const me = await getCurrentUser();
  return me && me.role === "admin" ? me : null;
}
