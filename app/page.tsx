import { Suspense } from "react";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Lock, Store } from "lucide-react";
import ShapeGrid from "@/components/ShapeGrid";
import { StaffLoginForm } from "@/app/staff-login-form";
import { createClient } from "@/utils/supabase/server";
import { getAppRole, normalizeRole, ROLE_HOME } from "@/utils/supabase/roles";

interface RootLoginPageProps {
  searchParams: Promise<{ error?: string }>;
}

async function LoginCardContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await io();
  const supabase = await createClient(await cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile || profile.is_active !== false) {
      const role = getAppRole(user) ?? normalizeRole(profile?.role);
      if (role) {
        redirect(ROLE_HOME[role]);
      }
    }
  }

  const params = await searchParams;

  return <StaffLoginForm queryError={params.error} />;
}

export default function StaffLoginPage({ searchParams }: RootLoginPageProps) {
  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-black text-white">
      {/* ReactBits ShapeGrid Background — Square cells, localized click area, B&W + Pink */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <ShapeGrid
          shape="square"
          cellSize={46}
          lineWidth={1}
          direction="diagonal"
          speed={0.35}
          lineColor="#222226"
          hoverColor="#f472b6"
          hoverFillColor="#ec4899"
          fillOpacity={0.2}
          glow={0.38}
          fade={0.85}
          clickCascade={true}
          cascadeReach={4.5}
          intro={true}
        />
      </div>

      {/* Subtle radial vignette for crisp contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(circle_at_center,transparent_0%,rgba(0,0,0,0.68)_68%,rgba(0,0,0,0.92)_100%)]"
      />

      {/* Foreground Content */}
      <div className="relative z-10 flex min-h-screen flex-col justify-between px-4 py-6 sm:px-6">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
          <div className="flex items-center gap-2.5 text-xs font-semibold tracking-wide text-zinc-300">
            <span className="h-2 w-2 rounded-full bg-pink-400" />
            Save for Less
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-zinc-950/75 px-3 py-1 text-xs font-medium text-zinc-200 backdrop-blur-md">
            <Lock className="h-3 w-3 text-pink-400" />
            Employee Use Only
          </span>
        </div>

        <main className="mx-auto my-8 w-full max-w-md">
          <div className="rounded-3xl border border-white/15 bg-zinc-950/88 p-7 shadow-2xl shadow-black/70 backdrop-blur-xl sm:p-8">
            <div className="mb-7 flex flex-col items-center text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-pink-400/30 bg-pink-500/12 text-pink-400">
                <Store className="h-6 w-6" />
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                Save for Less
              </h1>
              <p className="mt-1.5 text-sm text-zinc-400">
                Sign in with your staff account to open your workspace
              </p>
            </div>

            <Suspense
              fallback={
                <div className="space-y-4 py-6 text-center text-sm text-zinc-400">
                  Loading staff login...
                </div>
              }
            >
              <LoginCardContent searchParams={searchParams} />
            </Suspense>
          </div>
        </main>

        <footer className="text-center text-xs text-zinc-500">
          Save for Less Grocery Store &middot; Internal POS &amp; Inventory
        </footer>
      </div>
    </div>
  );
}
