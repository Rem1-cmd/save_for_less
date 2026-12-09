"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "../../utils/supabase/server";
import { getAppRole, ROLE_HOME } from "../../utils/supabase/roles";

export type LoginState = {
  message: string;
};

export async function signInUser(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = formData.get("email");
  const password = formData.get("password");

  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email.trim() ||
    !password
  ) {
    return { message: "Enter your staff email and password." };
  }

  const supabase = await createClient(await cookies());
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error || !data.user) {
    return {
      message: "We couldn't verify those credentials. Please try again.",
    };
  }

  const role = getAppRole(data.user);

  if (!role) {
    const { error: signOutError } = await supabase.auth.signOut();

    if (signOutError) {
      throw new Error(`Failed to end unauthorized session: ${signOutError.message}`);
    }

    return {
      message: "This account doesn't have an assigned role. Please contact your administrator.",
    };
  }

  redirect(ROLE_HOME[role]);
}

