import type { User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "./server";

export const ROLE_HOME = {
  admin: "/dashboard",
  staff: "/pos",
  "stock-clerk": "/inventory",
} as const;

export type AppRole = keyof typeof ROLE_HOME;

export function getAppRole(user: User): AppRole | null {
  const role = user.app_metadata?.role;

  switch (role) {
    case "admin":
    case "staff":
    case "stock-clerk":
      return role;
    default:
      return null;
  }
}

export async function requireRole(allowedRoles: readonly AppRole[]) {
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

  const role = getAppRole(user);

  if (!role) {
    redirect("/");
  }

  if (!allowedRoles.includes(role)) {
    redirect(ROLE_HOME[role]);
  }

  return user;
}
