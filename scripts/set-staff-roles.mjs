import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
const userId = process.argv[2];
const role = process.argv[3] ?? "staff";
const allowedRoles = ["admin", "staff", "stock-clerk"];

if (!url || !secretKey || !userId || !allowedRoles.includes(role)) {
  throw new Error(
    `Usage: node --env-file=.env.local .\\scripts\\set-staff-roles.mjs <user-id> <${allowedRoles.join("|")}>`,
  );
}

const supabase = createClient(url, secretKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const { data, error } = await supabase.auth.admin.updateUserById(userId, {
  app_metadata: { role },
  email_confirm: true,
});

if (error) throw error;
console.log(`Assigned ${role} role to ${data.user.email}`);