"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Admins can add auditors, edit anyone, reset anyone's password and change
 * roles. An auditor can only edit their own name/email and password. These
 * use the service-role client (it bypasses RLS), so every action re-checks
 * who is calling before doing anything.
 */
async function caller() {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  return me;
}

export async function createAuditor(formData: FormData) {
  const me = await caller();
  if (me.role !== "admin") redirect(`/team?error=${encodeURIComponent("Only an admin can add auditors.")}`);

  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const fullName = String(formData.get("fullName") ?? "").trim();
  const role = formData.get("role") === "admin" ? "admin" : "auditor";

  if (!email || !password || !fullName) {
    redirect(`/team?error=${encodeURIComponent("Email, password, and name are all required")}`);
  }
  if (password.length < 6) {
    redirect(`/team?error=${encodeURIComponent("Password must be at least 6 characters")}`);
  }

  const admin = createAdminClient();
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (createError || !created.user) {
    redirect(`/team?error=${encodeURIComponent(createError?.message ?? "Couldn't create the login")}`);
  }

  const { error: profileError } = await admin
    .from("profiles")
    .insert({ id: created.user.id, full_name: fullName, role });
  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id);
    redirect(`/team?error=${encodeURIComponent("Couldn't save the profile: " + profileError.message)}`);
  }

  revalidatePath("/team");
  redirect(`/team?added=${encodeURIComponent(fullName)}`);
}

/** Updates a person's name and email together (admin: anyone; auditor: themselves). */
export async function updateAuditor(formData: FormData) {
  const me = await caller();
  const id = String(formData.get("id") ?? "");
  const fullName = String(formData.get("fullName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  if (!id) return;
  if (me.role !== "admin" && id !== me.id) {
    redirect(`/team?error=${encodeURIComponent("You can only edit your own profile.")}`);
  }

  if (!fullName || !email) {
    redirect(`/team?edit=${id}&error=${encodeURIComponent("Name and email are both required")}`);
  }

  const admin = createAdminClient();
  const { error: emailError } = await admin.auth.admin.updateUserById(id, { email, email_confirm: true });
  if (emailError) redirect(`/team?edit=${id}&error=${encodeURIComponent(emailError.message)}`);

  const { error: profileError } = await admin.from("profiles").update({ full_name: fullName }).eq("id", id);
  if (profileError) redirect(`/team?edit=${id}&error=${encodeURIComponent(profileError.message)}`);

  revalidatePath("/team");
  redirect(`/team?updated=${encodeURIComponent(fullName)}`);
}

/** Sets a new password (admin: anyone; auditor: themselves). */
export async function resetAuditorPassword(formData: FormData) {
  const me = await caller();
  const id = String(formData.get("id") ?? "");
  const password = String(formData.get("password") ?? "");
  if (!id) return;
  if (me.role !== "admin" && id !== me.id) {
    redirect(`/team?error=${encodeURIComponent("You can only change your own password.")}`);
  }
  if (password.length < 6) {
    redirect(`/team?edit=${id}&error=${encodeURIComponent("Password must be at least 6 characters")}`);
  }

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(id, { password });
  if (error) redirect(`/team?edit=${id}&error=${encodeURIComponent(error.message)}`);

  redirect(`/team?passwordReset=1`);
}

/** Admin only: promote an auditor to admin or step an admin back down. Keeps at least one admin. */
export async function setUserRole(formData: FormData) {
  const me = await caller();
  if (me.role !== "admin") redirect(`/team?error=${encodeURIComponent("Only an admin can change roles.")}`);

  const id = String(formData.get("id") ?? "");
  const role = formData.get("role") === "admin" ? "admin" : "auditor";
  if (!id) return;

  const admin = createAdminClient();
  if (role === "auditor") {
    const { count } = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin");
    if ((count ?? 0) <= 1) {
      redirect(`/team?error=${encodeURIComponent("There must be at least one admin.")}`);
    }
  }
  const { error } = await admin.from("profiles").update({ role }).eq("id", id);
  if (error) redirect(`/team?error=${encodeURIComponent(error.message)}`);

  revalidatePath("/team");
  redirect(`/team?updated=${encodeURIComponent(role === "admin" ? "Now an admin" : "Now an auditor")}`);
}
