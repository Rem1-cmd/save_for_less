
import { Suspense } from "react";
import { requireRole } from "../../utils/supabase/roles";

export default function Page() {
  return (
    <Suspense fallback={<main aria-busy="true" className="min-h-screen" />}>
      <StaffInventory />
    </Suspense>
  );
}

async function StaffInventory() {
  await requireRole(["admin", "stock-clerk"]);

  return (
    <main className="min-h-screen bg-[#f7f8f4] px-6 py-12 text-[#173c2f]">
      <section className="mx-auto max-w-5xl">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#728078]">
          Save for Less
        </p>
        <h1 className="mt-2 text-3xl font-semibold">Inventory</h1>
        <p className="mt-3 text-[#748078]">
          Inventory workspace for stock counts and receiving.
        </p>
      </section>
    </main>
  );
}