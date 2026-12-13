import { Suspense } from "react";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import {
  PosWorkspace,
  type PosCategory,
  type PosProduct,
  type PosSaleRow,
} from "@/app/pos/pos-workspace";
import { ROLE_LABELS, requireRole } from "@/utils/supabase/roles";

function getAdminDataClient() {
  return createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}

async function PosContent() {
  const { user, role, fullName } = await requireRole([
    "admin",
    "manager",
    "cashier",
    "staff",
  ]);
  const db = getAdminDataClient();

  const [
    profilesRes,
    categoriesRes,
    productsRes,
    salesRes,
    saleItemsRes,
    paymentsRes,
  ] = await Promise.all([
    db.from("profiles").select("id, full_name"),
    db.from("categories").select("id, name").order("name", { ascending: true }),
    db
      .from("products")
      .select("id, category_id, code, name, price, quantity")
      .eq("is_active", true)
      .order("name", { ascending: true })
      .limit(200),
    db
      .from("sales")
      .select("id, transaction_number, cashier_id, total_amount, status, created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    db.from("sale_items").select("sale_id, quantity"),
    db.from("payments").select("sale_id, payment_method"),
  ]);

  const profileMap = new Map(
    (profilesRes.data ?? []).map((p) => [p.id, p.full_name]),
  );
  const categories: PosCategory[] = categoriesRes.data ?? [];
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

  const products: PosProduct[] = (productsRes.data ?? []).map((p) => ({
    id: p.id,
    category_id: p.category_id,
    category_name: categoryMap.get(p.category_id) ?? "Uncategorized",
    code: p.code,
    name: p.name,
    price: Number(p.price ?? 0),
    quantity: Number(p.quantity ?? 0),
  }));

  const saleItemCounts = new Map<string, number>();
  for (const si of saleItemsRes.data ?? []) {
    saleItemCounts.set(
      si.sale_id,
      (saleItemCounts.get(si.sale_id) ?? 0) + Number(si.quantity ?? 0),
    );
  }

  const salePayments = new Map<string, Set<string>>();
  for (const pay of paymentsRes.data ?? []) {
    const set = salePayments.get(pay.sale_id) ?? new Set<string>();
    set.add(pay.payment_method);
    salePayments.set(pay.sale_id, set);
  }

  const recentSales: PosSaleRow[] = (salesRes.data ?? []).map((s) => ({
    id: s.id,
    transaction_number: s.transaction_number,
    cashier_name: profileMap.get(s.cashier_id) ?? "Cashier",
    total_amount: Number(s.total_amount ?? 0),
    status: s.status,
    payment_methods: Array.from(salePayments.get(s.id) ?? []).join(", "),
    item_count: saleItemCounts.get(s.id) ?? 0,
    created_at: s.created_at,
  }));

  return (
    <PosWorkspace
      userEmail={user.email ?? ""}
      fullName={fullName}
      roleLabel={ROLE_LABELS[role]}
      canNavigateAll={role === "admin" || role === "manager"}
      categories={categories}
      products={products}
      recentSales={recentSales}
    />
  );
}

export default function PosPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-zinc-50 text-sm text-zinc-500">
          Loading Save for Less POS Terminal...
        </div>
      }
    >
      <PosContent />
    </Suspense>
  );
}
