import { Suspense } from "react";
import { Boxes, LogOut } from "lucide-react";
import { signOutStaff } from "@/app/actions/auth";
import { ROLE_LABELS, requireRole } from "@/utils/supabase/roles";

async function InventoryContent() {
  const { user, role, fullName } = await requireRole([
    "admin",
    "manager",
    "stock_clerk",
    "stock-clerk",
  ]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-600 text-white">
              <Boxes className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">
                Save for Less &middot; Inventory Control
              </p>
              <p className="text-xs text-slate-500">
                {fullName} ({user.email}) &middot; {ROLE_LABELS[role]}
              </p>
            </div>
          </div>

          <form action={signOutStaff}>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </form>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
          <h1 className="text-xl font-bold text-slate-900">
            Inventory Management Workspace
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Signed in and authorized for stock, deliveries, and adjustment
            operations. Inventory modules will be connected here next.
          </p>
        </div>
      </main>
    </div>
  );
}

export default function InventoryPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
          Verifying staff session...
        </div>
      }
    >
      <InventoryContent />
    </Suspense>
  );
}
