"use server";

import { createClient as createAdminClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { normalizeRole, requireRole, type AppRole } from "@/utils/supabase/roles";

const ASSIGNABLE_ROLES = new Set<AppRole>([
  "admin",
  "manager",
  "stock_clerk",
  "cashier",
]);

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secretKey) {
    throw new Error("Missing Supabase admin environment variables.");
  }

  return createAdminClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function updateStaffProfile(formData: FormData) {
  const { user: caller } = await requireRole(["admin"]);

  const userId = String(formData.get("userId") ?? "").trim();
  const role = normalizeRole(String(formData.get("role") ?? "").trim());
  const isActive = String(formData.get("isActive") ?? "true") === "true";

  if (!userId || !role || !ASSIGNABLE_ROLES.has(role)) {
    return;
  }

  // Prevent admin from locking themselves out
  if (userId === caller.id && (!isActive || role !== "admin")) {
    return;
  }

  const supabaseAdmin = getAdminClient();

  const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(
    userId,
    { app_metadata: { role } },
  );

  if (authError) {
    throw new Error(authError.message);
  }

  const { error: profileError } = await supabaseAdmin
    .from("profiles")
    .update({ role, is_active: isActive })
    .eq("id", userId);

  if (profileError) {
    throw new Error(profileError.message);
  }

  await supabaseAdmin.from("activity_logs").insert({
    user_id: caller.id,
    action: "staff.updated",
    entity_type: "profile",
    entity_id: userId,
    description: `Updated staff role to ${role} (${isActive ? "active" : "inactive"})`,
    metadata: { role, is_active: isActive },
  });

  revalidatePath("/dashboard");
}

export async function reviewStockAdjustment(formData: FormData) {
  const { user: caller } = await requireRole(["admin", "manager"]);

  const adjustmentId = String(formData.get("adjustmentId") ?? "").trim();
  const decision = String(formData.get("decision") ?? "").trim();
  const reviewNote = String(formData.get("reviewNote") ?? "").trim();

  if (
    !adjustmentId ||
    (decision !== "approved" && decision !== "rejected")
  ) {
    return;
  }

  const supabaseAdmin = getAdminClient();

  const { error } = await supabaseAdmin
    .from("stock_adjustments")
    .update({
      status: decision,
      reviewed_by: caller.id,
      reviewed_at: new Date().toISOString(),
      review_note: reviewNote || null,
    })
    .eq("id", adjustmentId)
    .eq("status", "pending");

  if (error) {
    throw new Error(error.message);
  }

  await supabaseAdmin.from("activity_logs").insert({
    user_id: caller.id,
    action: `stock_adjustment.${decision}`,
    entity_type: "stock_adjustment",
    entity_id: adjustmentId,
    description: `${decision === "approved" ? "Approved" : "Rejected"} stock adjustment`,
    metadata: { review_note: reviewNote || null },
  });

  revalidatePath("/dashboard");
}
