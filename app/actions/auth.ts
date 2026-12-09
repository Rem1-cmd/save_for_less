"use server";

import { createClient as createAdminClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import {
  getAppRole,
  normalizeRole,
  ROLE_HOME,
  type AppRole,
} from "@/utils/supabase/roles";

export interface AuthActionState {
  error?: string;
}

export interface CreateStaffState {
  error?: string;
  success?: string;
}

const ASSIGNABLE_ROLES = new Set<AppRole>([
  "admin",
  "manager",
  "stock_clerk",
  "cashier",
]);

export async function signInStaff(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Please enter both your staff email and password." };
  }

  const supabase = await createClient(await cookies());
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    return {
      error: "Invalid staff credentials. Please check your email and password.",
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profile && profile.is_active === false) {
    await supabase.auth.signOut();
    return {
      error:
        "This staff account is currently deactivated. Contact an administrator.",
    };
  }

  const role = getAppRole(data.user) ?? normalizeRole(profile?.role);

  if (!role) {
    await supabase.auth.signOut();
    return {
      error:
        "Your account does not have a store role assigned yet. Contact an administrator.",
    };
  }

  redirect(ROLE_HOME[role]);
}

export async function signOutStaff() {
  const supabase = await createClient(await cookies());
  await supabase.auth.signOut();
  redirect("/");
}

export async function createStaffAccount(
  _prevState: CreateStaffState,
  formData: FormData,
): Promise<CreateStaffState> {
  const supabase = await createClient(await cookies());
  const {
    data: { user: caller },
  } = await supabase.auth.getUser();

  if (!caller) {
    return { error: "You must be signed in as an administrator." };
  }

  const { data: callerProfile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", caller.id)
    .maybeSingle();

  const callerRole =
    getAppRole(caller) ?? normalizeRole(callerProfile?.role);

  if (callerRole !== "admin") {
    return {
      error: "Only store administrators can create accounts and assign roles.",
    };
  }

  const fullName = String(formData.get("fullName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const rawRole = String(formData.get("role") ?? "").trim();
  const role = normalizeRole(rawRole);

  if (!fullName || !email || !password) {
    return { error: "Full name, email, and temporary password are required." };
  }

  if (password.length < 8) {
    return { error: "Temporary password must be at least 8 characters long." };
  }

  if (!role || !ASSIGNABLE_ROLES.has(role)) {
    return { error: "Please select a valid staff role." };
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secretKey) {
    return {
      error: "Server configuration is missing Supabase admin credentials.",
    };
  }

  const supabaseAdmin = createAdminClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: created, error: createError } =
    await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      app_metadata: { role },
      user_metadata: { full_name: fullName },
    });

  if (createError || !created.user) {
    return {
      error: createError?.message ?? "Failed to create staff account.",
    };
  }

  const { error: profileError } = await supabaseAdmin.from("profiles").upsert({
    id: created.user.id,
    full_name: fullName,
    email,
    role,
    is_active: true,
  });

  if (profileError) {
    return {
      error: `Account created in Auth, but profile sync failed: ${profileError.message}`,
    };
  }

  await supabaseAdmin.from("activity_logs").insert({
    user_id: caller.id,
    action: "staff.created",
    entity_type: "profile",
    entity_id: created.user.id,
    description: `Created ${role} account for ${fullName} (${email})`,
    metadata: { role, email },
  });

  revalidatePath("/dashboard");

  return {
    success: `Staff account created for ${fullName} (${email}) with role "${role}".`,
  };
}
