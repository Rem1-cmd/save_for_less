import type { User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "./server";

export const ROLE_HOME = {
  admin: "/dashboard",
  manager: "/dashboard",
  stock_clerk: "/inventory",
  "stock-clerk": "/inventory",
  cashier: "/pos",
  staff: "/pos",
} as const;

export type AppRole = keyof typeof ROLE_HOME;

export const ROLE_LABELS: Record<AppRole, string> = {
  admin: "Administrator",
  manager: "Store Manager",
  stock_clerk: "Stock Clerk",
  "stock-clerk": "Stock Clerk",
  cashier: "Cashier",
  staff: "Cashier / Staff",
};

export function normalizeRole(value: unknown): AppRole | null {
  if (typeof value !== "string") return null;
  if (value in ROLE_HOME) {
    return value as AppRole;
  }
  return null;
}

export function getAppRole(user: User): AppRole | null {
  return normalizeRole(user.app_metadata?.role);
}

export interface StaffSession {
  user: User;
  role: AppRole;
  fullName: string;
}

export async function requireRole(
  allowedRoles: readonly AppRole[],
): Promise<StaffSession> {
  await io();
  const supabase = await createClient(await cookies());
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error && error.name !== "AuthSessionMissingError") {
    throw error;
  }

  if (!user) {
    redirect("/");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (profile && profile.is_active === false) {
    await supabase.auth.signOut();
    redirect("/?error=inactive");
  }

  const role = getAppRole(user) ?? normalizeRole(profile?.role);

  if (!role) {
    await supabase.auth.signOut();
    redirect("/?error=unassigned");
  }

  if (!allowedRoles.includes(role)) {
    redirect(ROLE_HOME[role]);
  }

  const fullName =
    profile?.full_name ||
    (typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : null) ||
    user.email ||
    "Staff Member";

  return { user, role, fullName };
}
