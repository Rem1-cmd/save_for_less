"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Boxes,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  Pencil,
  Plus,
  Receipt,
  ShoppingCart,
  Store,
  Truck,
  Users,
  X,
} from "lucide-react";
import { signOutStaff } from "@/app/actions/auth";
import { CreateStaffForm } from "@/app/dashboard/create-staff-form";
import {
  reviewStockAdjustment,
  updateStaffProfile,
} from "@/app/dashboard/actions";
import {
  insertProduct,
  saveCategory,
  updateProductCategory,
  updateProductStock,
} from "@/app/inventory/actions";
import {
  DatePeriodFilter,
  matchesDatePeriod,
  type DatePeriod,
} from "@/lib/date-filter";

export interface ProfileRow {
  id: string;
  full_name: string;
  email: string;
  role: string;
  is_active: boolean;
  created_at: string;
}

export interface CategoryRow {
  id: string;
  name: string;
}

export interface ProductRow {
  id: string;
  code: string;
  name: string;
  category_id: string;
  category_name: string;
  price: number;
  quantity: number;
  low_stock_threshold: number;
  is_active: boolean;
}

export interface LowStockAlertRow {
  id: string;
  product_name: string;
  product_code: string;
  alert_type: string;
  status: string;
  quantity_at_alert: number;
  threshold_at_alert: number;
  created_at: string;
}

export interface InventoryMovementRow {
  id: string;
  product_name: string;
  movement_type: string;
  quantity_change: number;
  quantity_before: number;
  quantity_after: number;
  performed_by_name: string;
  created_at: string;
}

export interface DeliveryRow {
  id: string;
  reference_number: string;
  status: string;
  created_by_name: string;
  received_by_name: string | null;
  item_count: number;
  total_units: number;
  notes: string | null;
  received_at: string | null;
  created_at: string;
}

export interface SaleItemDetail {
  product_name: string;
  product_code: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

export interface SaleRow {
  id: string;
  transaction_number: string;
  cashier_name: string;
  total_amount: number;
  status: string;
  payment_methods: string;
  item_count: number;
  items: SaleItemDetail[];
  created_at: string;
}

export interface StockAdjustmentRow {
  id: string;
  adjustment_number: string;
  submitted_by_name: string;
  reviewed_by_name: string | null;
  status: string;
  reason: string;
  item_count: number;
  submitted_at: string;
}

export interface ActivityLogRow {
  id: string;
  actor_name: string;
  action: string;
  entity_type: string;
  description: string;
  created_at: string;
}

interface DashboardTabsProps {
  currentUserId: string;
  userEmail: string;
  fullName: string;
  roleLabel: string;
  isAdmin: boolean;
  totalRevenue: number;
  activeProductsCount: number;
  activeAlertsCount: number;
  pendingAdjustmentsCount: number;
  activeStaffCount: number;
  profiles: ProfileRow[];
  categories: CategoryRow[];
  products: ProductRow[];
  alerts: LowStockAlertRow[];
  movements: InventoryMovementRow[];
  deliveries: DeliveryRow[];
  sales: SaleRow[];
  adjustments: StockAdjustmentRow[];
  activityLogs: ActivityLogRow[];
}

type TabId =
  | "overview"
  | "staff"
  | "inventory"
  | "deliveries"
  | "sales"
  | "adjustments";

const TABS: {
  id: TabId;
  label: string;
  subtitle: string;
  icon: typeof LayoutDashboard;
}[] = [
  {
    id: "overview",
    label: "Overview",
    subtitle: "Store-wide summary across sales, stock, and staff activity",
    icon: LayoutDashboard,
  },
  {
    id: "staff",
    label: "Staff & Roles",
    subtitle: "Create employee accounts, assign roles, and manage access",
    icon: Users,
  },
  {
    id: "inventory",
    label: "Inventory",
    subtitle: "Products, stock thresholds, and movement ledger",
    icon: Boxes,
  },
  {
    id: "deliveries",
    label: "Deliveries",
    subtitle: "Incoming stock deliveries and receiving history",
    icon: Truck,
  },
  {
    id: "sales",
    label: "Sales",
    subtitle: "POS transactions, payment methods, and order status",
    icon: Receipt,
  },
  {
    id: "adjustments",
    label: "Adjustments & Logs",
    subtitle: "Review stock count adjustments and store audit logs",
    icon: ClipboardCheck,
  },
];

function formatMoney(amount: number) {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }).format(amount);
}

function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

function StatusBadge({ status }: { status: string }) {
  const s = status.toLowerCase();
  if (
    s === "active" ||
    s === "completed" ||
    s === "approved" ||
    s === "received"
  ) {
    return (
      <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
        {status}
      </span>
    );
  }
  if (s === "pending" || s === "draft" || s === "low_stock") {
    return (
      <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
        {status.replaceAll("_", " ")}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
      {status.replaceAll("_", " ")}
    </span>
  );
}

export function DashboardTabs({
  currentUserId,
  userEmail,
  fullName,
  roleLabel,
  isAdmin,
  totalRevenue,
  activeProductsCount,
  activeAlertsCount,
  pendingAdjustmentsCount,
  activeStaffCount,
  profiles,
  categories,
  products,
  alerts,
  movements,
  deliveries,
  sales,
  adjustments,
  activityLogs,
}: DashboardTabsProps) {
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [movementsPeriod, setMovementsPeriod] = useState<DatePeriod>("all");
  const [salesPeriod, setSalesPeriod] = useState<DatePeriod>("all");
  const [adjustmentsPeriod, setAdjustmentsPeriod] = useState<DatePeriod>("all");
  const [logsPeriod, setLogsPeriod] = useState<DatePeriod>("all");
  const [editingCategory, setEditingCategory] = useState<CategoryRow | null>(null);
  const [editingStockProduct, setEditingStockProduct] = useState<ProductRow | null>(null);
  const [formError, setFormError] = useState("");
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showProductModal, setShowProductModal] = useState(false);

  const filteredMovements = useMemo(
    () => movements.filter((m) => matchesDatePeriod(m.created_at, movementsPeriod)),
    [movements, movementsPeriod],
  );
  const filteredSales = useMemo(
    () => sales.filter((s) => matchesDatePeriod(s.created_at, salesPeriod)),
    [sales, salesPeriod],
  );
  const filteredAdjustments = useMemo(
    () =>
      adjustments.filter((a) =>
        matchesDatePeriod(a.submitted_at, adjustmentsPeriod),
      ),
    [adjustments, adjustmentsPeriod],
  );
  const filteredLogs = useMemo(
    () =>
      activityLogs.filter((l) => matchesDatePeriod(l.created_at, logsPeriod)),
    [activityLogs, logsPeriod],
  );

  const currentTabMeta = TABS.find((t) => t.id === activeTab) ?? TABS[0];

  const handleSelectTab = (id: TabId) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
  };

  const badgeCountFor = (id: TabId): number | null => {
    if (id === "inventory" && activeAlertsCount > 0) return activeAlertsCount;
    if (id === "adjustments" && pendingAdjustmentsCount > 0)
      return pendingAdjustmentsCount;
    if (id === "staff") return profiles.length;
    return null;
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-zinc-950 text-white">
      <div className="space-y-6 p-5">
        {/* Brand */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-pink-400/30 bg-pink-500/15 text-pink-400">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-white">
                Save for Less
              </p>
              <p className="text-[11px] font-medium text-zinc-400">
                Admin Dashboard
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <div className="space-y-1.5">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            Dashboard
          </p>
          <nav aria-label="Dashboard sections" className="space-y-1">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              const badge = badgeCountFor(tab.id);
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${
                    active
                      ? "bg-white text-zinc-950 shadow-sm"
                      : "text-zinc-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 ${
                        active ? "text-pink-600" : "text-zinc-400"
                      }`}
                    />
                    {tab.label}
                  </span>
                  {badge !== null ? (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        active
                          ? "bg-pink-100 text-pink-700"
                          : "bg-white/10 text-zinc-300"
                      }`}
                    >
                      {badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Workspace Switcher */}
        <div className="space-y-1.5 border-t border-white/10 pt-5">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            Workspaces
          </p>
          <div className="space-y-1">
            <Link
              href="/pos"
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white"
            >
              <ShoppingCart className="h-4 w-4 text-zinc-400" />
              POS Terminal
            </Link>
            <Link
              href="/inventory"
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white"
            >
              <Boxes className="h-4 w-4 text-zinc-400" />
              Inventory Control
            </Link>
          </div>
        </div>
      </div>

      {/* Staff User & Sign Out */}
      <div className="border-t border-white/10 p-4">
        <div className="mb-3 rounded-xl bg-white/[0.05] p-3">
          <p className="truncate text-sm font-semibold text-white">
            {fullName}
          </p>
          <p className="truncate text-xs text-zinc-400">{userEmail}</p>
          <span className="mt-2 inline-flex items-center rounded-full border border-pink-400/30 bg-pink-500/15 px-2 py-0.5 text-[11px] font-semibold text-pink-300">
            {roleLabel}
          </span>
        </div>

        <form action={signOutStaff}>
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/10"
          >
            <LogOut className="h-3.5 w-3.5 text-pink-400" />
            Sign Out
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-zinc-50 text-zinc-950">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-zinc-200 lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/95 backdrop-blur-sm">
          <div className="flex items-center justify-between gap-4 px-5 py-4 sm:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-xl border border-zinc-200 bg-white p-2 text-zinc-700 hover:bg-zinc-100 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-zinc-950">
                  {currentTabMeta.label}
                </h1>
                <p className="text-xs text-zinc-500">
                  {currentTabMeta.subtitle}
                </p>
              </div>
            </div>

            <div className="hidden items-center gap-2 sm:flex">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700">
                <span className="h-2 w-2 rounded-full bg-pink-500" />
                {roleLabel}
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 space-y-6 px-5 py-6 sm:px-8 sm:py-8">
{/*       KPI STRIP
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                <span>Completed Sales</span>
                <DollarSign className="h-4 w-4 text-pink-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-zinc-950">
                {formatMoney(totalRevenue)}
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                <span>Active Products</span>
                <Boxes className="h-4 w-4 text-zinc-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-zinc-950">
                {activeProductsCount}
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                <span>Low Stock Alerts</span>
                <AlertTriangle className="h-4 w-4 text-pink-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-zinc-950">
                {activeAlertsCount}
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                <span>Pending Adjustments</span>
                <ClipboardCheck className="h-4 w-4 text-zinc-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-zinc-950">
                {pendingAdjustmentsCount}
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                <span>Active Staff</span>
                <Users className="h-4 w-4 text-pink-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-zinc-950">
                {activeStaffCount}
              </p>
            </div>
          </section>
*/}
          
          {activeTab === "overview" ? (
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-zinc-950">
                    Recent Sales
                  </h2>
                  <button
                    type="button"
                    onClick={() => handleSelectTab("sales")}
                    className="text-xs font-semibold text-pink-600 hover:text-pink-700"
                  >
                    View all
                  </button>
                </div>
                {sales.length === 0 ? (
                  <p className="py-6 text-center text-sm text-zinc-500">
                    No sales transactions recorded yet.
                  </p>
                ) : (
                  <div className="divide-y divide-zinc-100">
                    {sales.slice(0, 5).map((sale) => (
                      <div
                        key={sale.id}
                        className="flex items-center justify-between py-3 text-sm"
                      >
                        <div>
                          <p className="font-semibold text-zinc-900">
                            {sale.transaction_number}
                          </p>
                          <p className="text-xs text-zinc-500">
                            {sale.cashier_name} &middot;{" "}
                            {formatDate(sale.created_at)}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <StatusBadge status={sale.status} />
                          <span className="font-semibold text-zinc-950">
                            {formatMoney(sale.total_amount)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-zinc-950">
                    <AlertTriangle className="h-4 w-4 text-pink-500" />
                    Active Low Stock Alerts
                  </h2>
                  <button
                    type="button"
                    onClick={() => handleSelectTab("inventory")}
                    className="text-xs font-semibold text-pink-600 hover:text-pink-700"
                  >
                    View inventory
                  </button>
                </div>
                {alerts.length === 0 ? (
                  <p className="py-6 text-center text-sm text-zinc-500">
                    All products are above their stock thresholds.
                  </p>
                ) : (
                  <div className="divide-y divide-zinc-100">
                    {alerts.slice(0, 5).map((alert) => (
                      <div
                        key={alert.id}
                        className="flex items-center justify-between py-3 text-sm"
                      >
                        <div>
                          <p className="font-semibold text-zinc-900">
                            {alert.product_name}
                          </p>
                          <p className="text-xs text-zinc-500">
                            SKU {alert.product_code} &middot; Threshold{" "}
                            {alert.threshold_at_alert}
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="text-xs font-semibold text-zinc-700">
                            Qty: {alert.quantity_at_alert}
                          </span>
                          <StatusBadge status={alert.alert_type} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-zinc-950">
                    Stock Adjustments
                  </h2>
                  <button
                    type="button"
                    onClick={() => handleSelectTab("adjustments")}
                    className="text-xs font-semibold text-pink-600 hover:text-pink-700"
                  >
                    Review all
                  </button>
                </div>
                {adjustments.length === 0 ? (
                  <p className="py-6 text-center text-sm text-zinc-500">
                    No stock adjustments submitted yet.
                  </p>
                ) : (
                  <div className="divide-y divide-zinc-100">
                    {adjustments.slice(0, 5).map((adj) => (
                      <div
                        key={adj.id}
                        className="flex items-center justify-between py-3 text-sm"
                      >
                        <div>
                          <p className="font-semibold text-zinc-900">
                            {adj.adjustment_number}
                          </p>
                          <p className="text-xs text-zinc-500">
                            By {adj.submitted_by_name} &middot; {adj.item_count}{" "}
                            items
                          </p>
                        </div>
                        <StatusBadge status={adj.status} />
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-zinc-950">
                    <Activity className="h-4 w-4 text-pink-500" />
                    Recent Activity Logs
                  </h2>
                  <button
                    type="button"
                    onClick={() => handleSelectTab("adjustments")}
                    className="text-xs font-semibold text-pink-600 hover:text-pink-700"
                  >
                    View logs
                  </button>
                </div>
                {activityLogs.length === 0 ? (
                  <p className="py-6 text-center text-sm text-zinc-500">
                    No store activity logged yet.
                  </p>
                ) : (
                  <div className="divide-y divide-zinc-100">
                    {activityLogs.slice(0, 6).map((log) => (
                      <div key={log.id} className="py-2.5 text-sm">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-zinc-900">
                            {log.description}
                          </span>
                          <span className="text-xs text-zinc-400">
                            {formatDate(log.created_at)}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-500">
                          {log.actor_name} &middot; {log.action}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          ) : null}

          {/* STAFF & ROLES TAB */}
          {activeTab === "staff" ? (
            <div className="space-y-6">
              {isAdmin ? (
                <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
                  <div className="mb-5 border-b border-zinc-100 pb-4">
                    <h2 className="text-base font-bold text-zinc-950">
                      Create Staff Account &amp; Assign Role
                    </h2>
                    <p className="text-xs text-zinc-500">
                      Creates the Supabase Auth login and syncs the staff
                      profile table.
                    </p>
                  </div>
                  <CreateStaffForm />
                </section>
              ) : null}

              <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-zinc-950">
                      Staff Profiles ({profiles.length})
                    </h2>
                    <p className="text-xs text-zinc-500">
                      All employee accounts registered in the store database.
                    </p>
                  </div>
                </div>

                {profiles.length === 0 ? (
                  <p className="py-8 text-center text-sm text-zinc-500">
                    No profiles found in `profiles` yet. Create your first staff
                    account above.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
                        <tr>
                          <th className="py-3 pr-4">Staff Member</th>
                          <th className="py-3 pr-4">Email</th>
                          <th className="py-3 pr-4">Role</th>
                          <th className="py-3 pr-4">Status</th>
                          <th className="py-3 pr-4">Created</th>
                          {isAdmin ? <th className="py-3">Manage</th> : null}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {profiles.map((p) => {
                          const isSelf = p.id === currentUserId;
                          return (
                            <tr key={p.id}>
                              <td className="py-3.5 pr-4 font-semibold text-zinc-900">
                                {p.full_name}
                                {isSelf ? (
                                  <span className="ml-2 rounded-full bg-pink-50 px-2 py-0.5 text-[11px] font-semibold text-pink-700">
                                    You
                                  </span>
                                ) : null}
                              </td>
                              <td className="py-3.5 pr-4 text-zinc-600">
                                {p.email}
                              </td>
                              <td className="py-3.5 pr-4 capitalize text-zinc-800">
                                {p.role.replace("_", " ")}
                              </td>
                              <td className="py-3.5 pr-4">
                                <StatusBadge
                                  status={p.is_active ? "active" : "inactive"}
                                />
                              </td>
                              <td className="py-3.5 pr-4 text-xs text-zinc-500">
                                {formatDate(p.created_at)}
                              </td>
                              {isAdmin ? (
                                <td className="py-3.5">
                                  {isSelf ? (
                                    <span className="text-xs text-zinc-400">
                                      Current session
                                    </span>
                                  ) : (
                                    <form
                                      key={`${p.id}-${p.role}-${p.is_active}`}
                                      action={updateStaffProfile}
                                      className="flex flex-wrap items-center gap-2"
                                    >
                                      <input
                                        type="hidden"
                                        name="userId"
                                        value={p.id}
                                      />
                                      <select
                                        name="role"
                                        defaultValue={p.role}
                                        className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs text-zinc-900"
                                      >
                                        <option value="cashier">Cashier</option>
                                        <option value="stock_clerk">
                                          Stock Clerk
                                        </option>
                                        <option value="manager">Manager</option>
                                        <option value="admin">Admin</option>
                                      </select>
                                      <select
                                        name="isActive"
                                        defaultValue={
                                          p.is_active ? "true" : "false"
                                        }
                                        className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs text-zinc-900"
                                      >
                                        <option value="true">Active</option>
                                        <option value="false">Inactive</option>
                                      </select>
                                      <button
                                        type="submit"
                                        className="rounded-lg bg-zinc-950 px-3 py-1 text-xs font-semibold text-white hover:bg-zinc-800"
                                      >
                                        Save
                                      </button>
                                    </form>
                                  )}
                                </td>
                              ) : null}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          ) : null}

          {/* INVENTORY TAB */}
          {activeTab === "inventory" ? (
            <div className="space-y-6">
              <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-bold text-zinc-950">
                    Product Inventory ({products.length})
                  </h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCategory(null);
                        setFormError("");
                        setShowCategoryModal(true);
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-300 px-3 text-xs font-bold text-zinc-700 hover:bg-zinc-50"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit Categories
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFormError("");
                        setShowProductModal(true);
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-950 px-3 text-xs font-bold text-white hover:bg-zinc-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Product
                    </button>
                  </div>
                </div>
                {products.length === 0 ? (
                  <p className="py-8 text-center text-sm text-zinc-500">
                    No products in the database yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
                        <tr>
                          <th className="py-3 pr-4">Code</th>
                          <th className="py-3 pr-4">Product</th>
                          <th className="py-3 pr-4">Category</th>
                          <th className="py-3 pr-4">Price</th>
                          <th className="py-3 pr-4">Stock</th>
                          <th className="py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {products.map((prod) => {
                          const isOut = prod.quantity <= 0;
                          const isLow =
                            !isOut && prod.quantity <= prod.low_stock_threshold;
                          return (
                            <tr key={prod.id}>
                              <td className="py-3 pr-4 font-mono text-xs text-zinc-500">
                                {prod.code}
                              </td>
                              <td className="py-3 pr-4 font-semibold text-zinc-900">
                                {prod.name}
                              </td>
                              <td className="py-3 pr-4 text-zinc-600">
                                <form
                                  action={async (formData) => {
                                    await updateProductCategory(formData);
                                  }}
                                >
                                  <input
                                    type="hidden"
                                    name="productId"
                                    value={prod.id}
                                  />
                                  <select
                                    name="categoryId"
                                    defaultValue={prod.category_id}
                                    onChange={(event) =>
                                      event.currentTarget.form?.requestSubmit()
                                    }
                                    className="h-8 max-w-[150px] rounded-lg border border-zinc-200 bg-white px-2 text-xs font-semibold text-zinc-700 outline-none focus:border-pink-400"
                                  >
                                    {categories.map((item) => (
                                      <option key={item.id} value={item.id}>
                                        {item.name}
                                      </option>
                                    ))}
                                  </select>
                                </form>
                              </td>
                              <td className="py-3 pr-4 font-medium text-zinc-900">
                                {formatMoney(prod.price)}
                              </td>
                              <td className="py-3 pr-4 font-semibold text-zinc-900">
                                <div className="flex items-center gap-2">
                                  <span>{prod.quantity}</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingStockProduct(prod);
                                      setFormError("");
                                    }}
                                    className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-200 px-2 text-[11px] font-bold text-zinc-600 hover:bg-zinc-50"
                                  >
                                    <Pencil className="h-3 w-3" />
                                    Edit Stock
                                  </button>
                                </div>
                              </td>
                              <td className="py-3">
                                {isOut ? (
                                  <StatusBadge status="out_of_stock" />
                                ) : isLow ? (
                                  <StatusBadge status="low_stock" />
                                ) : (
                                  <StatusBadge
                                    status={
                                      prod.is_active ? "active" : "inactive"
                                    }
                                  />
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-bold text-zinc-950">
                    Inventory Movement Ledger ({filteredMovements.length})
                  </h2>
                  <DatePeriodFilter
                    value={movementsPeriod}
                    onChange={setMovementsPeriod}
                  />
                </div>
                {filteredMovements.length === 0 ? (
                  <p className="py-6 text-center text-sm text-zinc-500">
                    No inventory movements found for this period.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
                        <tr>
                          <th className="py-3 pr-4">Product</th>
                          <th className="py-3 pr-4">Type</th>
                          <th className="py-3 pr-4">Change</th>
                          <th className="py-3 pr-4">Before &rarr; After</th>
                          <th className="py-3 pr-4">By</th>
                          <th className="py-3">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {filteredMovements.map((m) => (
                          <tr key={m.id}>
                            <td className="py-3 pr-4 font-semibold text-zinc-900">
                              {m.product_name}
                            </td>
                            <td className="py-3 pr-4 capitalize text-zinc-600">
                              {m.movement_type.replace("_", " ")}
                            </td>
                            <td className="py-3 pr-4 font-semibold text-zinc-900">
                              {m.quantity_change > 0
                                ? `+${m.quantity_change}`
                                : m.quantity_change}
                            </td>
                            <td className="py-3 pr-4 text-zinc-600">
                              {m.quantity_before} &rarr; {m.quantity_after}
                            </td>
                            <td className="py-3 pr-4 text-zinc-600">
                              {m.performed_by_name}
                            </td>
                            <td className="py-3 text-xs text-zinc-500">
                              {formatDate(m.created_at)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          ) : null}

          {/* DELIVERIES TAB */}
          {activeTab === "deliveries" ? (
            <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
              <h2 className="mb-4 text-base font-bold text-zinc-950">
                Deliveries ({deliveries.length})
              </h2>
              {deliveries.length === 0 ? (
                <p className="py-8 text-center text-sm text-zinc-500">
                  No deliveries recorded yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
                      <tr>
                        <th className="py-3 pr-4">Reference #</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3 pr-4">Items / Units</th>
                        <th className="py-3 pr-4">Created By</th>
                        <th className="py-3 pr-4">Received By</th>
                        <th className="py-3">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {deliveries.map((d) => (
                        <tr key={d.id}>
                          <td className="py-3 pr-4 font-semibold text-zinc-900">
                            {d.reference_number}
                          </td>
                          <td className="py-3 pr-4">
                            <StatusBadge status={d.status} />
                          </td>
                          <td className="py-3 pr-4 text-zinc-700">
                            {d.item_count} SKUs ({d.total_units} units)
                          </td>
                          <td className="py-3 pr-4 text-zinc-600">
                            {d.created_by_name}
                          </td>
                          <td className="py-3 pr-4 text-zinc-600">
                            {d.received_by_name ?? "—"}
                          </td>
                          <td className="py-3 text-xs text-zinc-500">
                            {formatDate(d.received_at ?? d.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ) : null}

          {/* SALES TAB */}
          {activeTab === "sales" ? (
            <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-zinc-950">
                  Sales Transactions ({filteredSales.length})
                </h2>
                <DatePeriodFilter
                  value={salesPeriod}
                  onChange={setSalesPeriod}
                />
              </div>
              {filteredSales.length === 0 ? (
                <p className="py-8 text-center text-sm text-zinc-500">
                  No sales transactions found for this period.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
                      <tr>
                        <th className="py-3 pr-4">Transaction #</th>
                        <th className="py-3 pr-4">Cashier</th>
                        <th className="py-3 pr-4">Payment</th>
                        <th className="py-3 pr-4">Items</th>
                        <th className="py-3 pr-4">Price</th>
                        <th className="py-3 pr-4">Total</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {filteredSales.map((s) => (
                        <tr key={s.id}>
                          <td className="py-3 pr-4 font-semibold text-zinc-900">
                            {s.transaction_number}
                          </td>
                          <td className="py-3 pr-4 text-zinc-600">
                            {s.cashier_name}
                          </td>
                          <td className="py-3 pr-4 text-xs font-medium uppercase text-zinc-600">
                            {s.payment_methods || "—"}
                          </td>
                          <td className="py-3 pr-4 text-zinc-700">
                            {s.items.length > 0 ? (
                              <ul className="mt-1 space-y-0.5 text-xs text-zinc-500">
                                {s.items.map((item, idx) => (
                                  <li key={`${s.id}-${item.product_code}-${idx}`}>
                                    {item.quantity}&times; {item.product_name}
                                  </li>
                                ))}
                              </ul>
                            ) : null}
                          </td>
                          <td className="py-3 pr-4 text-zinc-700">
                            <ul className="mt-1 space-y-0.5 text-xs text-zinc-500">
                              {s.items.map((item, idx) => (
                                <li key={`${s.id}-${item.product_code}-${idx}`}>
                                    {formatMoney(item.unit_price)}
                                </li>
                              ))}
                            </ul>
                            
                          </td>
                          <td className="py-3 pr-4 font-semibold text-zinc-950">
                            {formatMoney(s.total_amount)}
                          </td>
                          <td className={`py-3 pr-4`}>
                            <StatusBadge status={s.status} />
                          </td>
                          <td className="py-3 text-xs text-zinc-500">
                            {formatDate(s.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ) : null}

          {/* ADJUSTMENTS & LOGS TAB */}
          {activeTab === "adjustments" ? (
            <div className="space-y-6">
              <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-bold text-zinc-950">
                    Stock Adjustments ({filteredAdjustments.length})
                  </h2>
                  <DatePeriodFilter
                    value={adjustmentsPeriod}
                    onChange={setAdjustmentsPeriod}
                  />
                </div>
                {filteredAdjustments.length === 0 ? (
                  <p className="py-6 text-center text-sm text-zinc-500">
                    No stock adjustments found for this period.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
                        <tr>
                          <th className="py-3 pr-4">Adjustment #</th>
                          <th className="py-3 pr-4">Submitted By</th>
                          <th className="py-3 pr-4">Reason</th>
                          <th className="py-3 pr-4">Items</th>
                          <th className="py-3 pr-4">Status</th>
                          <th className="py-3">Review</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {filteredAdjustments.map((adj) => (
                          <tr key={adj.id}>
                            <td className="py-3 pr-4 font-semibold text-zinc-900">
                              {adj.adjustment_number}
                            </td>
                            <td className="py-3 pr-4 text-zinc-600">
                              {adj.submitted_by_name}
                            </td>
                            <td className="py-3 pr-4 text-zinc-600">
                              {adj.reason}
                            </td>
                            <td className="py-3 pr-4 text-zinc-600">
                              {adj.item_count}
                            </td>
                            <td className="py-3 pr-4">
                              <StatusBadge status={adj.status} />
                            </td>
                            <td className="py-3">
                              {adj.status === "pending" ? (
                                <div className="flex items-center gap-2">
                                  <form action={reviewStockAdjustment}>
                                    <input
                                      type="hidden"
                                      name="adjustmentId"
                                      value={adj.id}
                                    />
                                    <input
                                      type="hidden"
                                      name="decision"
                                      value="approved"
                                    />
                                    <button
                                      type="submit"
                                      className="rounded-lg bg-zinc-950 px-2.5 py-1 text-xs font-semibold text-white hover:bg-zinc-800"
                                    >
                                      Approve
                                    </button>
                                  </form>
                                  <form action={reviewStockAdjustment}>
                                    <input
                                      type="hidden"
                                      name="adjustmentId"
                                      value={adj.id}
                                    />
                                    <input
                                      type="hidden"
                                      name="decision"
                                      value="rejected"
                                    />
                                    <button
                                      type="submit"
                                      className="rounded-lg border border-pink-300 bg-pink-50 px-2.5 py-1 text-xs font-semibold text-pink-700 hover:bg-pink-100"
                                    >
                                      Reject
                                    </button>
                                  </form>
                                </div>
                              ) : (
                                <span className="text-xs text-zinc-400">
                                  {adj.reviewed_by_name
                                    ? `By ${adj.reviewed_by_name}`
                                    : "Reviewed"}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-bold text-zinc-950">
                    Audit Activity Logs ({filteredLogs.length})
                  </h2>
                  <DatePeriodFilter
                    value={logsPeriod}
                    onChange={setLogsPeriod}
                  />
                </div>
                {filteredLogs.length === 0 ? (
                  <p className="py-6 text-center text-sm text-zinc-500">
                    No activity logs found for this period.
                  </p>
                ) : (
                  <div className="divide-y divide-zinc-100">
                    {filteredLogs.map((log) => (
                      <div
                        key={log.id}
                        className="flex flex-col justify-between gap-1 py-3 text-sm sm:flex-row sm:items-center"
                      >
                        <div>
                          <p className="font-medium text-zinc-900">
                            {log.description}
                          </p>
                          <p className="text-xs text-zinc-500">
                            {log.actor_name} &middot; {log.action} (
                            {log.entity_type})
                          </p>
                        </div>
                        <span className="text-xs text-zinc-400">
                          {formatDate(log.created_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          ) : null}
        </main>

        {editingStockProduct ? (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-zinc-950/40 px-4 backdrop-blur-[2px]">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-stock-title"
              className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-pink-600">
                    Edit Stock
                  </p>
                  <h2
                    id="edit-stock-title"
                    className="mt-1 text-base font-bold text-zinc-950"
                  >
                    {editingStockProduct.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingStockProduct(null)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-500 hover:bg-zinc-50"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form
                className="space-y-4 p-5"
                action={async (formData) => {
                  const result = await updateProductStock(formData);
                  if (result.error) {
                    setFormError(result.error);
                    return;
                  }
                  setEditingStockProduct(null);
                  setFormError("");
                }}
              >
                <input
                  type="hidden"
                  name="productId"
                  value={editingStockProduct.id}
                />
                {formError ? (
                  <p className="rounded-lg border border-pink-200 bg-pink-50 px-3 py-2 text-sm font-semibold text-pink-700">
                    {formError}
                  </p>
                ) : null}
                <label className="block text-xs font-bold text-zinc-700">
                  Current Quantity
                  <input
                    name="quantity"
                    required
                    type="number"
                    min="0"
                    step="1"
                    defaultValue={editingStockProduct.quantity}
                    className="mt-1.5 h-11 w-full rounded-lg border border-zinc-200 px-3 text-lg font-bold outline-none focus:border-pink-400 focus:ring-2 focus:ring-pink-100"
                  />
                </label>
                <p className="text-xs text-zinc-500">
                  Low-stock threshold:{" "}
                  <span className="font-bold text-zinc-700">
                    {editingStockProduct.low_stock_threshold}
                  </span>
                </p>
                <div className="flex justify-end gap-2 border-t border-zinc-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setEditingStockProduct(null)}
                    className="h-10 rounded-lg border border-zinc-200 px-4 text-sm font-bold text-zinc-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-10 rounded-lg bg-zinc-950 px-4 text-sm font-bold text-white"
                  >
                    Save Stock
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : null}

        {showProductModal ? (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-zinc-950/40 px-4 backdrop-blur-[2px]">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="admin-add-product-title"
              className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
                <h2
                  id="admin-add-product-title"
                  className="text-lg font-bold text-zinc-950"
                >
                  Add Product
                </h2>
                <button
                  type="button"
                  onClick={() => setShowProductModal(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-500 hover:bg-zinc-50"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form
                className="space-y-4 p-5"
                action={async (formData) => {
                  const result = await insertProduct(formData);
                  if (result.error) {
                    setFormError(result.error);
                    return;
                  }
                  setShowProductModal(false);
                }}
              >
                {formError ? (
                  <p className="rounded-lg border border-pink-200 bg-pink-50 px-3 py-2 text-sm font-semibold text-pink-700">
                    {formError}
                  </p>
                ) : null}
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-xs font-bold text-zinc-700">
                    Product Code
                    <input name="code" required placeholder="SKU-1001" className="mt-1.5 h-10 w-full rounded-lg border border-zinc-200 px-3 text-sm font-normal outline-none focus:border-pink-400" />
                  </label>
                  <label className="text-xs font-bold text-zinc-700">
                    Category
                    <select name="categoryId" required defaultValue="" className="mt-1.5 h-10 w-full rounded-lg border border-zinc-200 px-3 text-sm font-normal outline-none focus:border-pink-400">
                      <option value="" disabled>Select category</option>
                      {categories.map((item) => (
                        <option key={item.id} value={item.id}>{item.name}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="block text-xs font-bold text-zinc-700">
                  Product Name
                  <input name="name" required placeholder="Enter product name" className="mt-1.5 h-10 w-full rounded-lg border border-zinc-200 px-3 text-sm font-normal outline-none focus:border-pink-400" />
                </label>
                <div className="grid gap-4 sm:grid-cols-3">
                  <label className="text-xs font-bold text-zinc-700">
                    Price
                    <input name="price" required type="number" min="0" step="0.01" defaultValue="0" className="mt-1.5 h-10 w-full rounded-lg border border-zinc-200 px-3 text-sm font-normal outline-none focus:border-pink-400" />
                  </label>
                  <label className="text-xs font-bold text-zinc-700">
                    Initial Stock
                    <input name="quantity" required type="number" min="0" step="1" defaultValue="0" className="mt-1.5 h-10 w-full rounded-lg border border-zinc-200 px-3 text-sm font-normal outline-none focus:border-pink-400" />
                  </label>
                  <label className="text-xs font-bold text-zinc-700">
                    Low Stock At
                    <input name="threshold" required type="number" min="0" step="1" defaultValue="5" className="mt-1.5 h-10 w-full rounded-lg border border-zinc-200 px-3 text-sm font-normal outline-none focus:border-pink-400" />
                  </label>
                </div>
                <label className="flex items-center gap-2 text-sm font-semibold text-zinc-700">
                  <input name="isActive" type="checkbox" value="true" defaultChecked className="h-4 w-4 accent-zinc-950" />
                  Product is active
                </label>
                <div className="flex justify-end gap-2 border-t border-zinc-100 pt-4">
                  <button type="button" onClick={() => setShowProductModal(false)} className="h-10 rounded-lg border border-zinc-200 px-4 text-sm font-bold text-zinc-700">Cancel</button>
                  <button type="submit" className="h-10 rounded-lg bg-zinc-950 px-4 text-sm font-bold text-white">Insert Product</button>
                </div>
              </form>
            </div>
          </div>
        ) : null}

        {showCategoryModal ? (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-zinc-950/40 px-4 backdrop-blur-[2px]">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="category-editor-title"
              className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
                <h2 id="category-editor-title" className="text-lg font-bold text-zinc-950">
                  Edit Categories
                </h2>
                <button type="button" onClick={() => setShowCategoryModal(false)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-500" aria-label="Close">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-4 p-5">
                {formError ? (
                  <p className="rounded-lg border border-pink-200 bg-pink-50 px-3 py-2 text-sm font-semibold text-pink-700">{formError}</p>
                ) : null}
                <form
                  action={async (formData) => {
                    const result = await saveCategory(formData);
                    if (result.error) {
                      setFormError(result.error);
                      return;
                    }
                    setEditingCategory(null);
                    setFormError("");
                  }}
                  className="flex gap-2"
                >
                  <input type="hidden" name="categoryId" value={editingCategory?.id ?? ""} />
                  <input name="name" required defaultValue={editingCategory?.name ?? ""} key={editingCategory?.id ?? "new-category"} placeholder="New category name" className="h-10 min-w-0 flex-1 rounded-lg border border-zinc-200 px-3 text-sm outline-none focus:border-pink-400" />
                  <button type="submit" className="h-10 rounded-lg bg-zinc-950 px-3 text-xs font-bold text-white">
                    {editingCategory ? "Save" : "Add"}
                  </button>
                </form>
                <div className="max-h-64 divide-y divide-zinc-100 overflow-y-auto border-t border-zinc-100">
                  {categories.map((item) => (
                    <div key={item.id} className="flex items-center justify-between py-2">
                      <span className="text-sm font-semibold text-zinc-800">{item.name}</span>
                      <button type="button" onClick={() => { setEditingCategory(item); setFormError(""); }} className="rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-bold text-zinc-600 hover:bg-zinc-50">
                        Edit
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
