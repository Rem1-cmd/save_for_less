import { Suspense } from "react";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import {
  InventoryWorkspace,
  type CategoryOption,
  type InventoryAdjustmentRow,
  type InventoryAlertRow,
  type InventoryDeliveryRow,
  type InventoryMovementRow,
  type InventoryProductRow,
} from "@/app/inventory/inventory-workspace";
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

  const [
    profilesRes,
    categoriesRes,
    productsRes,
    deliveriesRes,
    deliveryItemsRes,
    adjustmentsRes,
    adjustmentItemsRes,
    alertsRes,
    movementsRes,
  ] = await Promise.all([
    db.from("profiles").select("id, full_name"),
    db.from("categories").select("id, name").order("name", { ascending: true }),
  const [categoriesRes, productsRes, alertsRes] = await Promise.all([
    db.from("categories").select("id, name").order("name"),
    db
      .from("products")
      .select(
        "id, category_id, code, name, price, quantity, low_stock_threshold, is_active",
      )
      .order("name", { ascending: true })
      .limit(200),
    db
      .from("deliveries")
      .select(
        "id, reference_number, status, created_by, notes, received_at, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(50),
    db.from("delivery_items").select("delivery_id, quantity"),
    db
      .from("stock_adjustments")
      .select("id, adjustment_number, submitted_by, status, reason, submitted_at")
      .order("submitted_at", { ascending: false })
      .limit(50),
    db.from("stock_adjustment_items").select("adjustment_id"),
    db
      .from("low_stock_alerts")
      .select(
        "id, product_id, alert_type, quantity_at_alert, threshold_at_alert, created_at",
      )
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(50),
    db
      .from("inventory_movements")
      .select(
        "id, product_id, performed_by, movement_type, quantity_change, quantity_before, quantity_after, notes, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const profileMap = new Map(
    (profilesRes.data ?? []).map((p) => [p.id, p.full_name]),
  );
  const categories: CategoryOption[] = categoriesRes.data ?? [];
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const productMap = new Map(
    (productsRes.data ?? []).map((p) => [p.id, p]),
  );

  const products: InventoryProductRow[] = (productsRes.data ?? []).map((p) => ({
    id: p.id,
    category_id: p.category_id,
    category_name: categoryMap.get(p.category_id) ?? "Uncategorized",
    code: p.code,
    name: p.name,
    price: Number(p.price ?? 0),
    quantity: Number(p.quantity ?? 0),
    low_stock_threshold: Number(p.low_stock_threshold ?? 0),
    is_active: Boolean(p.is_active),
  }));

  const deliveryStats = new Map<string, { count: number; units: number }>();
  for (const item of deliveryItemsRes.data ?? []) {
    const cur = deliveryStats.get(item.delivery_id) ?? { count: 0, units: 0 };
    cur.count += 1;
    cur.units += Number(item.quantity ?? 0);
    deliveryStats.set(item.delivery_id, cur);
  }

  const deliveries: InventoryDeliveryRow[] = (deliveriesRes.data ?? []).map(
    (d) => {
      const stats = deliveryStats.get(d.id) ?? { count: 0, units: 0 };
      return {
        id: d.id,
        reference_number: d.reference_number,
        status: d.status,
        created_by_name: profileMap.get(d.created_by) ?? "Staff",
        item_count: stats.count,
        total_units: stats.units,
        notes: d.notes,
        received_at: d.received_at,
        created_at: d.created_at,
      };
    },
  );

  const adjItemCounts = new Map<string, number>();
  for (const ai of adjustmentItemsRes.data ?? []) {
    adjItemCounts.set(
      ai.adjustment_id,
      (adjItemCounts.get(ai.adjustment_id) ?? 0) + 1,
    );
  }

  const adjustments: InventoryAdjustmentRow[] = (adjustmentsRes.data ?? []).map(
    (a) => ({
      id: a.id,
      adjustment_number: a.adjustment_number,
      submitted_by_name: profileMap.get(a.submitted_by) ?? "Staff",
      status: a.status,
      reason: a.reason,
      item_count: adjItemCounts.get(a.id) ?? 0,
      submitted_at: a.submitted_at,
    }),
  );

  const alerts: InventoryAlertRow[] = (alertsRes.data ?? []).map((a) => {
    const prod = productMap.get(a.product_id);
    return {
      id: a.id,
      product_name: prod?.name ?? "Unknown Product",
      product_code: prod?.code ?? "—",
      alert_type: a.alert_type,
      quantity_at_alert: Number(a.quantity_at_alert ?? 0),
      threshold_at_alert: Number(a.threshold_at_alert ?? 0),
      created_at: a.created_at,
    };
  });

  const movements: InventoryMovementRow[] = (movementsRes.data ?? []).map(
    (m) => ({
      id: m.id,
      product_name: productMap.get(m.product_id)?.name ?? "Unknown Product",
      movement_type: m.movement_type,
      quantity_change: Number(m.quantity_change ?? 0),
      quantity_before: Number(m.quantity_before ?? 0),
      quantity_after: Number(m.quantity_after ?? 0),
      performed_by_name: profileMap.get(m.performed_by) ?? "Staff",
      notes: m.notes,
      created_at: m.created_at,
    }),
  );

  return (
    <InventoryWorkspace
      userEmail={user.email ?? ""}
      fullName={fullName}
      roleLabel={ROLE_LABELS[role]}
      canNavigateAll={role === "admin" || role === "manager"}
      categories={categories}
      products={products}
      deliveries={deliveries}
      adjustments={adjustments}
      alerts={alerts}
      movements={movements}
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
        <div className="flex min-h-screen items-center justify-center bg-zinc-50 text-sm text-zinc-500">
          Loading Save for Less Inventory...
        </div>
      }
    >
      <InventoryContent />
    </Suspense>
  );
}
