import { Suspense } from "react";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import {
  DashboardTabs,
  type ActivityLogRow,
  type DeliveryRow,
  type InventoryMovementRow,
  type LowStockAlertRow,
  type ProductRow,
  type ProfileRow,
  type SaleItemDetail,
  type SaleRow,
  type StockAdjustmentRow,
} from "@/app/dashboard/dashboard-tabs";
import { ROLE_LABELS, requireRole } from "@/utils/supabase/roles";

function getAdminDataClient() {
  return createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}

async function DashboardContent() {
  const { user, role, fullName } = await requireRole(["admin", "manager"]);
  const db = getAdminDataClient();

  const [
    profilesRes,
    categoriesRes,
    productsRes,
    alertsRes,
    movementsRes,
    deliveriesRes,
    deliveryItemsRes,
    salesRes,
    saleItemsRes,
    paymentsRes,
    adjustmentsRes,
    adjustmentItemsRes,
    logsRes,
  ] = await Promise.all([
    db
      .from("profiles")
      .select("id, full_name, email, role, is_active, created_at")
      .order("created_at", { ascending: false }),
    db.from("categories").select("id, name"),
    db
      .from("products")
      .select(
        "id, category_id, code, name, price, quantity, low_stock_threshold, is_active",
      )
      .order("name", { ascending: true })
      .limit(100),
    db
      .from("low_stock_alerts")
      .select(
        "id, product_id, alert_type, status, quantity_at_alert, threshold_at_alert, created_at",
      )
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(50),
    db
      .from("inventory_movements")
      .select(
        "id, product_id, performed_by, movement_type, quantity_change, quantity_before, quantity_after, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(200),
    db
      .from("deliveries")
      .select(
        "id, reference_number, status, created_by, received_by, notes, received_at, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(50),
    db.from("delivery_items").select("delivery_id, quantity"),
    db
      .from("sales")
      .select(
        "id, transaction_number, cashier_id, total_amount, status, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(200),
    db
      .from("sale_items")
      .select("sale_id, product_name, product_code, quantity, unit_price, subtotal"),
    db.from("payments").select("sale_id, payment_method"),
    db
      .from("stock_adjustments")
      .select(
        "id, adjustment_number, submitted_by, reviewed_by, status, reason, submitted_at",
      )
      .order("submitted_at", { ascending: false })
      .limit(200),
    db.from("stock_adjustment_items").select("adjustment_id"),
    db
      .from("activity_logs")
      .select("id, user_id, action, entity_type, description, created_at")
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  const profiles: ProfileRow[] = profilesRes.data ?? [];
  const profileNameMap = new Map(profiles.map((p) => [p.id, p.full_name]));
  const categoryMap = new Map(
    (categoriesRes.data ?? []).map((c) => [c.id, c.name]),
  );
  const productMap = new Map(
    (productsRes.data ?? []).map((p) => [p.id, p]),
  );
  const categories = (categoriesRes.data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
  }));

  const products: ProductRow[] = (productsRes.data ?? []).map((p) => ({
    id: p.id,
    code: p.code,
    name: p.name,
    category_id: p.category_id,
    category_name: categoryMap.get(p.category_id) ?? "Uncategorized",
    price: Number(p.price ?? 0),
    quantity: Number(p.quantity ?? 0),
    low_stock_threshold: Number(p.low_stock_threshold ?? 0),
    is_active: Boolean(p.is_active),
  }));

  const alerts: LowStockAlertRow[] = (alertsRes.data ?? []).map((a) => {
    const prod = productMap.get(a.product_id);
    return {
      id: a.id,
      product_name: prod?.name ?? "Unknown Product",
      product_code: prod?.code ?? "—",
      alert_type: a.alert_type,
      status: a.status,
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
      performed_by_name: profileNameMap.get(m.performed_by) ?? "Staff",
      created_at: m.created_at,
    }),
  );

  const deliveryStats = new Map<string, { count: number; units: number }>();
  for (const item of deliveryItemsRes.data ?? []) {
    const cur = deliveryStats.get(item.delivery_id) ?? { count: 0, units: 0 };
    cur.count += 1;
    cur.units += Number(item.quantity ?? 0);
    deliveryStats.set(item.delivery_id, cur);
  }

  const deliveries: DeliveryRow[] = (deliveriesRes.data ?? []).map((d) => {
    const stats = deliveryStats.get(d.id) ?? { count: 0, units: 0 };
    return {
      id: d.id,
      reference_number: d.reference_number,
      status: d.status,
      created_by_name: profileNameMap.get(d.created_by) ?? "Staff",
      received_by_name: d.received_by
        ? (profileNameMap.get(d.received_by) ?? "Staff")
        : null,
      item_count: stats.count,
      total_units: stats.units,
      notes: d.notes,
      received_at: d.received_at,
      created_at: d.created_at,
    };
  });

  const saleItemCounts = new Map<string, number>();
  const saleItemsMap = new Map<string, SaleItemDetail[]>();
  for (const si of saleItemsRes.data ?? []) {
    const qty = Number(si.quantity ?? 0);
    saleItemCounts.set(si.sale_id, (saleItemCounts.get(si.sale_id) ?? 0) + qty);
    const list = saleItemsMap.get(si.sale_id) ?? [];
    list.push({
      product_name: si.product_name,
      product_code: si.product_code,
      quantity: qty,
      unit_price: Number(si.unit_price ?? 0),
      subtotal: Number(si.subtotal ?? 0),
    });
    saleItemsMap.set(si.sale_id, list);
  }

  const salePayments = new Map<string, Set<string>>();
  for (const pay of paymentsRes.data ?? []) {
    const set = salePayments.get(pay.sale_id) ?? new Set<string>();
    set.add(pay.payment_method);
    salePayments.set(pay.sale_id, set);
  }

  const sales: SaleRow[] = (salesRes.data ?? []).map((s) => ({
    id: s.id,
    transaction_number: s.transaction_number,
    cashier_name: profileNameMap.get(s.cashier_id) ?? "Cashier",
    total_amount: Number(s.total_amount ?? 0),
    status: s.status,
    payment_methods: Array.from(salePayments.get(s.id) ?? []).join(", "),
    item_count: saleItemCounts.get(s.id) ?? 0,
    items: saleItemsMap.get(s.id) ?? [],
    created_at: s.created_at,
  }));

  const adjItemCounts = new Map<string, number>();
  for (const ai of adjustmentItemsRes.data ?? []) {
    adjItemCounts.set(
      ai.adjustment_id,
      (adjItemCounts.get(ai.adjustment_id) ?? 0) + 1,
    );
  }

  const adjustments: StockAdjustmentRow[] = (adjustmentsRes.data ?? []).map(
    (a) => ({
      id: a.id,
      adjustment_number: a.adjustment_number,
      submitted_by_name: profileNameMap.get(a.submitted_by) ?? "Staff",
      reviewed_by_name: a.reviewed_by
        ? (profileNameMap.get(a.reviewed_by) ?? "Admin")
        : null,
      status: a.status,
      reason: a.reason,
      item_count: adjItemCounts.get(a.id) ?? 0,
      submitted_at: a.submitted_at,
    }),
  );

  const activityLogs: ActivityLogRow[] = (logsRes.data ?? []).map((l) => ({
    id: l.id,
    actor_name: l.user_id
      ? (profileNameMap.get(l.user_id) ?? "Staff")
      : "System",
    action: l.action,
    entity_type: l.entity_type,
    description: l.description,
    created_at: l.created_at,
  }));

  const totalRevenue = sales
    .filter((s) => s.status === "completed")
    .reduce((sum, s) => sum + s.total_amount, 0);
  const activeProductsCount = products.filter((p) => p.is_active).length;
  const activeAlertsCount = alerts.length;
  const pendingAdjustmentsCount = adjustments.filter(
    (a) => a.status === "pending",
  ).length;
  const activeStaffCount = profiles.filter((p) => p.is_active).length;

  return (
    <DashboardTabs
      currentUserId={user.id}
      userEmail={user.email ?? ""}
      fullName={fullName}
      roleLabel={ROLE_LABELS[role]}
      isAdmin={role === "admin"}
      totalRevenue={totalRevenue}
      activeProductsCount={activeProductsCount}
      activeAlertsCount={activeAlertsCount}
      pendingAdjustmentsCount={pendingAdjustmentsCount}
      activeStaffCount={activeStaffCount}
      profiles={profiles}
      categories={categories}
      products={products}
      alerts={alerts}
      movements={movements}
      deliveries={deliveries}
      sales={sales}
      adjustments={adjustments}
      activityLogs={activityLogs}
    />
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-zinc-50 text-sm text-zinc-500">
          Loading Save for Less Admin Dashboard...
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
