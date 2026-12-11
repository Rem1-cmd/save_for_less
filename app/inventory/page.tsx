import { Suspense } from "react";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { InventoryWorkspace } from "@/app/inventory/inventory-workspace";
import { ROLE_LABELS, requireRole } from "@/utils/supabase/roles";

function getAdminDataClient() {
  return createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}

async function InventoryContent() {
  const { user, role, fullName } = await requireRole([
    "admin",
    "manager",
    "stock_clerk",
    "stock-clerk",
  ]);
  const db = getAdminDataClient();

  const [categoriesRes, productsRes, alertsRes] = await Promise.all([
    db.from("categories").select("id, name").order("name"),
    db
      .from("products")
      .select(
        "id, category_id, code, name, price, quantity, low_stock_threshold, is_active",
      )
      .order("name")
      .limit(200),
    db
      .from("low_stock_alerts")
      .select("id, product_id, alert_type, status")
      .eq("status", "active"),
  ]);

  const categoryMap = new Map(
    (categoriesRes.data ?? []).map((category) => [category.id, category.name]),
  );
  const activeLowStockIds = new Set(
    (alertsRes.data ?? []).map((alert) => alert.product_id),
  );

  const products = (productsRes.data ?? []).map((product) => ({
    id: product.id,
    code: product.code,
    name: product.name,
    category: categoryMap.get(product.category_id) ?? "Uncategorized",
    price: Number(product.price ?? 0),
    quantity: Number(product.quantity ?? 0),
    threshold: Number(product.low_stock_threshold ?? 0),
    isActive: Boolean(product.is_active),
    hasLowStockAlert: activeLowStockIds.has(product.id),
  }));

  const categories = (categoriesRes.data ?? []).map((category) => ({
    id: category.id,
    name: category.name,
  }));

  return (
    <InventoryWorkspace
      fullName={fullName}
      email={user.email ?? ""}
      roleLabel={ROLE_LABELS[role]}
      categories={categories}
      products={products}
    />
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
