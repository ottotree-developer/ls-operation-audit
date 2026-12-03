"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { v4 as uuid } from "uuid";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";

async function adminOnly() {
  if (!(await requireAdmin())) redirect(`/outlets?error=${encodeURIComponent("Only an admin can change outlets.")}`);
}

export async function createOutlet(formData: FormData) {
  await adminOnly();
  const code = String(formData.get("code") ?? "")
    .trim()
    .toUpperCase();
  const name = String(formData.get("name") ?? "").trim();

  if (!code) {
    redirect(`/outlets?error=${encodeURIComponent("Outlet code is required")}`);
  }

  const supabase = await createClient();
  const { error } = await supabase.from("outlets").insert({ code, name: name || null });

  if (error) {
    const message = error.code === "23505" ? `Outlet code "${code}" already exists` : error.message;
    redirect(`/outlets?error=${encodeURIComponent(message)}`);
  }

  revalidatePath("/outlets");
  revalidatePath("/");
  redirect("/outlets?added=" + encodeURIComponent(code));
}

export async function updateOutletName(formData: FormData) {
  await adminOnly();
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!id) return;

  const supabase = await createClient();
  const { error } = await supabase.from("outlets").update({ name: name || null }).eq("id", id);
  if (error) {
    redirect(`/outlets?edit=${id}&error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/outlets");
  revalidatePath("/");
  redirect(`/outlets?updated=${encodeURIComponent(name || "Outlet")}`);
}

export async function toggleOutletActive(formData: FormData) {
  await adminOnly();
  const id = String(formData.get("id") ?? "");
  const isActive = formData.get("isActive") === "true";
  if (!id) return;

  const supabase = await createClient();
  await supabase.from("outlets").update({ is_active: !isActive }).eq("id", id);
  revalidatePath("/outlets");
}

/**
 * Permanently deletes an outlet. If it has audits on record they go too —
 * along with their items, findings and photos — so this asks for the outlet
 * code to be typed back and, when there are audits, a reason. Each removed
 * audit is still written to the audit_deletions log (migration 0004) so
 * there's a durable record of what went and why; since the outlet row is
 * gone afterwards, the log keeps the outlet code in the reason text instead
 * of the outlet_id foreign key.
 */
type OutletAudit = {
  id: string;
  inspection_date: string | null;
  overall_result: string | null;
  pass_rate: number | null;
  inspector_id: string;
  inspected_by_signature_path: string | null;
  verified_by_signature_path: string | null;
};

export async function deleteOutlet(formData: FormData) {
  await adminOnly();
  const id = String(formData.get("id") ?? "");
  const typed = String(formData.get("confirmCode") ?? "").trim().toUpperCase();
  const reason = String(formData.get("reason") ?? "").trim();
  if (!id) return;
  const back = (msg: string) =>
    redirect(`/outlets?del=${id}&error=${encodeURIComponent(msg)}`);

  const supabase = await createClient();
  const { data: outlet } = await supabase.from("outlets").select("*").eq("id", id).single();
  if (!outlet) redirect(`/outlets?error=${encodeURIComponent("That outlet no longer exists.")}`);
  const code = String(outlet.code);
  if (typed !== code.toUpperCase()) back(`Type ${code} to confirm.`);

  const { data: audits, error: auditsError } = await supabase
    .from("audits")
    .select("id, inspection_date, overall_result, pass_rate, inspector_id, inspected_by_signature_path, verified_by_signature_path")
    .eq("outlet_id", id)
    .returns<OutletAudit[]>();
  if (auditsError) back(auditsError.message);
  const list = audits ?? [];
  if (list.length > 0 && !reason) back("Give a reason: this outlet's audits will be deleted too.");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const tag = `[Outlet ${code} deleted]`;

  // Older deletion-log rows that point at this outlet keep their history but lose the FK.
  const { data: oldLogs } = await supabase.from("audit_deletions").select("id, reason").eq("outlet_id", id);
  for (const log of oldLogs ?? []) {
    const { error } = await supabase
      .from("audit_deletions")
      .update({ outlet_id: null, reason: `${tag} ${log.reason ?? ""}`.trim() })
      .eq("id", log.id);
    if (error) back(error.message);
  }

  if (list.length > 0) {
    const { error: logError } = await supabase.from("audit_deletions").insert(
      list.map((a) => ({
        id: uuid(),
        audit_id: a.id,
        outlet_id: null,
        inspection_date: a.inspection_date,
        overall_result: a.overall_result,
        pass_rate: a.pass_rate,
        deleted_by: user?.id ?? a.inspector_id,
        reason: `${tag} ${reason}`,
      }))
    );
    if (logError) back(logError.message);

    // Storage objects aren't covered by the database cascade, so clear them explicitly.
    for (const a of list) {
      const { data: files } = await supabase.storage.from("photos").list(a.id);
      if (files && files.length > 0) {
        await supabase.storage.from("photos").remove(files.map((f) => `${a.id}/${f.name}`));
      }
      const sigs = [a.inspected_by_signature_path, a.verified_by_signature_path].filter((x): x is string => !!x);
      if (sigs.length > 0) await supabase.storage.from("signatures").remove(sigs);
    }

    const ids = list.map((a) => a.id);
    // audit_items / audit_findings cascade from audits; deleting them first is harmless.
    await supabase.from("audit_findings").delete().in("audit_id", ids);
    await supabase.from("audit_items").delete().in("audit_id", ids);
    const { error: delError } = await supabase.from("audits").delete().in("id", ids);
    if (delError) back(delError.message);
  }

  const { error } = await supabase.from("outlets").delete().eq("id", id);
  if (error) back(error.message);

  revalidatePath("/outlets");
  revalidatePath("/");
  revalidatePath("/dashboard");
  redirect(
    "/outlets?deleted=" +
      encodeURIComponent(list.length ? `${code} and its ${list.length} audit${list.length === 1 ? "" : "s"}` : code)
  );
}
