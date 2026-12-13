"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  FolderPlus,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  PackagePlus,
  Pencil,
  Search,
  ShoppingBasket,
  ShoppingCart,
  Truck,
  X,
} from "lucide-react";
import { signOutStaff } from "@/app/actions/auth";
import {
  createCategory,
  createProduct,
  receiveDelivery,
  submitStockAdjustment,
  updateProductDetails,
  type InventoryActionState,
} from "@/app/inventory/actions";
import {
  DatePeriodFilter,
  matchesDatePeriod,
  type DatePeriod,
} from "@/lib/date-filter";

export interface CategoryOption {
  id: string;
  name: string;
}

export interface InventoryProductRow {
  id: string;
  category_id: string;
  category_name: string;
  code: string;
  name: string;
  price: number;
  quantity: number;
  low_stock_threshold: number;
  is_active: boolean;
}

export interface InventoryDeliveryRow {
  id: string;
  reference_number: string;
  status: string;
  created_by_name: string;
  item_count: number;
  total_units: number;
  notes: string | null;
  received_at: string | null;
  created_at: string;
}

export interface InventoryAdjustmentRow {
  id: string;
  adjustment_number: string;
  submitted_by_name: string;
  status: string;
  reason: string;
  item_count: number;
  submitted_at: string;
}

export interface InventoryAlertRow {
  id: string;
  product_name: string;
  product_code: string;
  alert_type: string;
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
  notes: string | null;
  created_at: string;
}

interface InventoryWorkspaceProps {
  userEmail: string;
  fullName: string;
  roleLabel: string;
  canNavigateAll: boolean;
  categories: CategoryOption[];
  products: InventoryProductRow[];
  deliveries: InventoryDeliveryRow[];
  adjustments: InventoryAdjustmentRow[];
  alerts: InventoryAlertRow[];
  movements: InventoryMovementRow[];
}

type TabId = "products" | "deliveries" | "adjustments" | "alerts";

const TABS: {
  id: TabId;
  label: string;
  subtitle: string;
  icon: typeof Boxes;
}[] = [
  {
    id: "products",
    label: "Products",
    subtitle: "Manage grocery catalog, categories, pricing, and thresholds",
    icon: Boxes,
  },
  {
    id: "deliveries",
    label: "Deliveries",
    subtitle: "Receive supplier deliveries and update shelf stock",
    icon: Truck,
  },
  {
    id: "adjustments",
    label: "Adjustments",
    subtitle: "Submit physical stock counts for admin/manager review",
    icon: ClipboardCheck,
  },
  {
    id: "alerts",
    label: "Alerts & Movements",
    subtitle: "Monitor low-stock alerts and stock movement history",
    icon: AlertTriangle,
  },
];

const INITIAL_ACTION_STATE: InventoryActionState = {};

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

function ActionFeedback({ state }: { state: InventoryActionState }) {
  if (state.error) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2 rounded-xl border border-pink-300 bg-pink-50 px-3.5 py-2.5 text-sm text-pink-900"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-pink-600" />
        <span>{state.error}</span>
      </div>
    );
  }
  if (state.success) {
    return (
      <div
        role="status"
        className="flex items-start gap-2 rounded-xl border border-zinc-900/15 bg-zinc-950 px-3.5 py-2.5 text-sm text-white"
      >
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-pink-400" />
        <span>{state.success}</span>
      </div>
    );
  }
  return null;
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

export function InventoryWorkspace({
  userEmail,
  fullName,
  roleLabel,
  canNavigateAll,
  categories,
  products,
  deliveries,
  adjustments,
  alerts,
  movements,
}: InventoryWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<TabId>("products");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] =
    useState<InventoryProductRow | null>(null);
  const [adjustmentsPeriod, setAdjustmentsPeriod] = useState<DatePeriod>("all");
  const [movementsPeriod, setMovementsPeriod] = useState<DatePeriod>("all");

  const filteredAdjustments = useMemo(
    () =>
      adjustments.filter((a) =>
        matchesDatePeriod(a.submitted_at, adjustmentsPeriod),
      ),
    [adjustments, adjustmentsPeriod],
  );
  const filteredMovements = useMemo(
    () => movements.filter((m) => matchesDatePeriod(m.created_at, movementsPeriod)),
    [movements, movementsPeriod],
  );

  const [catState, catAction, catPending] = useActionState(
    createCategory,
    INITIAL_ACTION_STATE,
  );
  const [prodState, prodAction, prodPending] = useActionState(
    createProduct,
    INITIAL_ACTION_STATE,
  );
  const [delState, delAction, delPending] = useActionState(
    receiveDelivery,
    INITIAL_ACTION_STATE,
  );
  const [adjState, adjAction, adjPending] = useActionState(
    submitStockAdjustment,
    INITIAL_ACTION_STATE,
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCategory =
        categoryFilter === "all" || p.category_id === categoryFilter;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [products, search, categoryFilter]);

  const currentTabMeta = TABS.find((t) => t.id === activeTab) ?? TABS[0];

  const handleSelectTab = (id: TabId) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
  };

  const badgeCountFor = (id: TabId): number | null => {
    if (id === "products") return products.length;
    if (id === "alerts" && alerts.length > 0) return alerts.length;
    if (id === "adjustments") {
      const pending = adjustments.filter((a) => a.status === "pending").length;
      return pending > 0 ? pending : null;
    }
    return null;
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-zinc-950 text-white">
      <div className="space-y-6 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-pink-400/30 bg-pink-500/15 text-pink-400">
              <ShoppingBasket className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-white">
                Save for Less
              </p>
              <p className="text-[11px] font-medium text-zinc-400">
                Inventory Control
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

        <div className="space-y-1.5">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            Inventory
          </p>
          <nav aria-label="Inventory sections" className="space-y-1">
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

        {canNavigateAll ? (
          <div className="space-y-1.5 border-t border-white/10 pt-5">
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Workspaces
            </p>
            <div className="space-y-1">
              <Link
                href="/dashboard"
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white"
              >
                <LayoutDashboard className="h-4 w-4 text-zinc-400" />
                Admin Dashboard
              </Link>
              <Link
                href="/pos"
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white"
              >
                <ShoppingCart className="h-4 w-4 text-zinc-400" />
                POS Terminal
              </Link>
            </div>
          </div>
        ) : null}
      </div>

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
      <aside className="hidden w-64 shrink-0 border-r border-zinc-200 lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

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

            <span className="hidden items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700 sm:inline-flex">
              <span className="h-2 w-2 rounded-full bg-pink-500" />
              {roleLabel}
            </span>
          </div>
        </header>

        <main className="flex-1 space-y-6 px-5 py-6 sm:px-8 sm:py-8">
          {/* PRODUCTS TAB */}
          {activeTab === "products" ? (
            <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-zinc-950">
                    Product Catalog
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCategoryModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100"
                  >
                    <FolderPlus className="h-4 w-4 text-pink-500" />
                    Add Category
                  </button>
                  <button
                    type="button"
                    onClick={() => setProductModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800"
                  >
                    <PackagePlus className="h-4 w-4 text-pink-400" />
                    Add Product
                  </button>
                </div>
              </div>

              <div className="mb-5 flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search product name or SKU..."
                    className="w-full rounded-xl border border-zinc-300 bg-white py-2 pl-9 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none"
                  />
                </div>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900"
                >
                  <option value="all">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {filteredProducts.length === 0 ? (
                <p className="py-10 text-center text-sm text-zinc-500">
                  No matching products found.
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
                        <th className="py-3 pr-4">Threshold</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {filteredProducts.map((prod) => {
                        const isOut = prod.quantity <= 0;
                        const isLow =
                          !isOut && prod.quantity <= prod.low_stock_threshold;
                        return (
                          <tr key={prod.id} className="hover:bg-zinc-50/70">
                            <td className="py-3.5 pr-4 font-mono text-xs text-zinc-500">
                              {prod.code}
                            </td>
                            <td className="py-3.5 pr-4 font-semibold text-zinc-900">
                              {prod.name}
                            </td>
                            <td className="py-3.5 pr-4 text-zinc-600">
                              {prod.category_name}
                            </td>
                            <td className="py-3.5 pr-4 font-medium text-zinc-900">
                              {formatMoney(prod.price)}
                            </td>
                            <td className="py-3.5 pr-4 font-semibold text-zinc-900">
                              {prod.quantity}
                            </td>
                            <td className="py-3.5 pr-4 text-zinc-500">
                              {prod.low_stock_threshold}
                            </td>
                            <td className="py-3.5 pr-4">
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
                            <td className="py-3.5 text-right">
                              <button
                                type="button"
                                onClick={() => setEditingProduct(prod)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-700 transition hover:border-pink-300 hover:text-zinc-950"
                              >
                                <Pencil className="h-3.5 w-3.5 text-pink-500" />
                                Edit
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    </table>
                  </div>
                )}
            </section>
          ) : null}

          {/* DELIVERIES TAB */}
          {activeTab === "deliveries" ? (
            <div className="space-y-6">
              <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
                <h2 className="mb-1 text-base font-bold text-zinc-950">
                  Receive Stock Delivery
                </h2>
                <p className="mb-4 text-xs text-zinc-500">
                  Records a received delivery, increments product quantity, and
                  logs an inventory movement.
                </p>
                <form action={delAction} className="space-y-4">
                  <ActionFeedback state={delState} />
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    <input
                      name="referenceNumber"
                      type="text"
                      required
                      placeholder="Ref # (e.g. DEL-1001)"
                      disabled={delPending}
                      className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none"
                    />
                    <select
                      name="productId"
                      required
                      defaultValue={products[0]?.id ?? ""}
                      disabled={delPending || products.length === 0}
                      className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 lg:col-span-2"
                    >
                      {products.length === 0 ? (
                        <option value="">Add a product first</option>
                      ) : (
                        products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.code}) — Stock: {p.quantity}
                          </option>
                        ))
                      )}
                    </select>
                    <input
                      name="quantity"
                      type="number"
                      min="1"
                      required
                      placeholder="Qty Received"
                      disabled={delPending}
                      className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none"
                    />
                    <input
                      name="unitCost"
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      placeholder="Unit Cost"
                      disabled={delPending}
                      className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none"
                    />
                  </div>
                  <input
                    name="notes"
                    type="text"
                    placeholder="Supplier or delivery notes (optional)"
                    disabled={delPending}
                    className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={delPending || products.length === 0}
                    className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
                  >
                    {delPending ? (
                      <Loader2 className="h-4 w-4 animate-spin text-pink-400" />
                    ) : (
                      <Truck className="h-4 w-4 text-pink-400" />
                    )}
                    Receive Delivery
                  </button>
                </form>
              </section>

              <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
                <h2 className="mb-4 text-base font-bold text-zinc-950">
                  Delivery History ({deliveries.length})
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
                          <th className="py-3 pr-4">Staff</th>
                          <th className="py-3 pr-4">Notes</th>
                          <th className="py-3">Received</th>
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
                            <td className="py-3 pr-4 text-zinc-500">
                              {d.notes ?? "—"}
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
            </div>
          ) : null}

          {/* ADJUSTMENTS TAB */}
          {activeTab === "adjustments" ? (
            <div className="space-y-6">
              <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
                <h2 className="mb-1 text-base font-bold text-zinc-950">
                  Submit Stock Count Adjustment
                </h2>
                <p className="mb-4 text-xs text-zinc-500">
                  Submit a physical count discrepancy for admin or manager
                  approval.
                </p>
                <form action={adjAction} className="space-y-4">
                  <ActionFeedback state={adjState} />
                  <div className="grid gap-3 sm:grid-cols-3">
                    <select
                      name="productId"
                      required
                      defaultValue={products[0]?.id ?? ""}
                      disabled={adjPending || products.length === 0}
                      className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
                    >
                      {products.length === 0 ? (
                        <option value="">Add a product first</option>
                      ) : (
                        products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} (System: {p.quantity})
                          </option>
                        ))
                      )}
                    </select>
                    <input
                      name="countedQuantity"
                      type="number"
                      min="0"
                      required
                      placeholder="Physical Counted Qty"
                      disabled={adjPending}
                      className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none"
                    />
                    <input
                      name="reason"
                      type="text"
                      required
                      placeholder="Reason (e.g. Damaged / Audit)"
                      disabled={adjPending}
                      className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={adjPending || products.length === 0}
                    className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
                  >
                    {adjPending ? (
                      <Loader2 className="h-4 w-4 animate-spin text-pink-400" />
                    ) : (
                      <ClipboardCheck className="h-4 w-4 text-pink-400" />
                    )}
                    Submit Adjustment
                  </button>
                </form>
              </section>

              <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-bold text-zinc-950">
                    Submitted Adjustments ({filteredAdjustments.length})
                  </h2>
                  <DatePeriodFilter
                    value={adjustmentsPeriod}
                    onChange={setAdjustmentsPeriod}
                  />
                </div>
                {filteredAdjustments.length === 0 ? (
                  <p className="py-8 text-center text-sm text-zinc-500">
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
                          <th className="py-3">Submitted</th>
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
                            <td className="py-3 text-xs text-zinc-500">
                              {formatDate(adj.submitted_at)}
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

          {/* ALERTS & MOVEMENTS TAB */}
          {activeTab === "alerts" ? (
            <div className="space-y-6">
              <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
                <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-zinc-950">
                  <AlertTriangle className="h-4 w-4 text-pink-500" />
                  Active Low Stock Alerts ({alerts.length})
                </h2>
                {alerts.length === 0 ? (
                  <p className="py-6 text-center text-sm text-zinc-500">
                    All products are above their low-stock thresholds.
                  </p>
                ) : (
                  <div className="divide-y divide-zinc-100">
                    {alerts.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between py-3 text-sm"
                      >
                        <div>
                          <p className="font-semibold text-zinc-900">
                            {a.product_name}
                          </p>
                          <p className="text-xs text-zinc-500">
                            SKU {a.product_code} &middot; Threshold{" "}
                            {a.threshold_at_alert}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-semibold text-zinc-700">
                            Qty: {a.quantity_at_alert}
                          </span>
                          <StatusBadge status={a.alert_type} />
                        </div>
                      </div>
                    ))}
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
                              {m.movement_type.replaceAll("_", " ")}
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
        </main>
      </div>

      {/* Add Category Modal */}
      {categoryModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-category-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FolderPlus className="h-5 w-5 text-pink-500" />
                <h2 id="add-category-title" className="text-base font-bold text-zinc-950">
                  Add Category
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCategoryModalOpen(false)}
                aria-label="Close Add Category modal"
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-4 text-xs text-zinc-500">
              Group grocery products for POS and stock filtering.
            </p>
            <form action={catAction} className="space-y-3">
              <ActionFeedback state={catState} />
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-zinc-700">
                  Category Name
                </label>
                <input
                  name="name"
                  type="text"
                  required
                  placeholder="e.g. Beverages"
                  disabled={catPending}
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-zinc-700">
                  Description
                </label>
                <input
                  name="description"
                  type="text"
                  placeholder="Optional description"
                  disabled={catPending}
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCategoryModalOpen(false)}
                  className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={catPending}
                  className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
                >
                  {catPending ? (
                    <Loader2 className="h-4 w-4 animate-spin text-pink-400" />
                  ) : (
                    "Add Category"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Add Product Modal */}
      {productModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-product-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PackagePlus className="h-5 w-5 text-pink-500" />
                <h2 id="add-product-title" className="text-base font-bold text-zinc-950">
                  Add Product
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                aria-label="Close Add Product modal"
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-4 text-xs text-zinc-500">
              Register a new SKU and record opening stock.
            </p>
            <form action={prodAction} className="space-y-4">
              <ActionFeedback state={prodState} />
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-zinc-700">
                    SKU / Barcode
                  </label>
                  <input
                    name="code"
                    type="text"
                    required
                    placeholder="e.g. BEV-001"
                    disabled={prodPending}
                    className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-zinc-700">
                    Category
                  </label>
                  <select
                    name="categoryId"
                    required
                    defaultValue={categories[0]?.id ?? ""}
                    disabled={prodPending || categories.length === 0}
                    className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
                  >
                    {categories.length === 0 ? (
                      <option value="">Create a category first</option>
                    ) : (
                      categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="block text-xs font-semibold text-zinc-700">
                    Product Name
                  </label>
                  <input
                    name="name"
                    type="text"
                    required
                    placeholder="Product Name"
                    disabled={prodPending}
                    className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-zinc-700">
                    Price (PHP)
                  </label>
                  <input
                    name="price"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    placeholder="0.00"
                    disabled={prodPending}
                    className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-zinc-700">
                    Opening Quantity
                  </label>
                  <input
                    name="quantity"
                    type="number"
                    min="0"
                    defaultValue={0}
                    required
                    disabled={prodPending}
                    className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-zinc-700">
                    Low Stock Threshold
                  </label>
                  <input
                    name="lowStockThreshold"
                    type="number"
                    min="0"
                    defaultValue={10}
                    required
                    disabled={prodPending}
                    className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-zinc-700">
                    Description
                  </label>
                  <input
                    name="description"
                    type="text"
                    placeholder="Optional"
                    disabled={prodPending}
                    className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={prodPending || categories.length === 0}
                  className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
                >
                  {prodPending ? (
                    <Loader2 className="h-4 w-4 animate-spin text-pink-400" />
                  ) : (
                    <PackagePlus className="h-4 w-4 text-pink-400" />
                  )}
                  Save Product
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Edit Product Price & Threshold Modal */}
      {editingProduct ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-product-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Pencil className="h-4 w-4 text-pink-500" />
                <div>
                  <h2 id="edit-product-title" className="text-base font-bold text-zinc-950">
                    Edit Product
                  </h2>
                  <p className="font-mono text-xs text-zinc-500">
                    {editingProduct.name} ({editingProduct.code})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                aria-label="Close Edit Product modal"
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              key={editingProduct.id}
              action={async (formData) => {
                await updateProductDetails(formData);
                setEditingProduct(null);
              }}
              className="space-y-4"
            >
              <input
                type="hidden"
                name="productId"
                value={editingProduct.id}
              />
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-zinc-700">
                  Price (PHP)
                </label>
                <input
                  name="price"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  defaultValue={editingProduct.price}
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-zinc-700">
                  Low Stock Threshold
                </label>
                <input
                  name="lowStockThreshold"
                  type="number"
                  min="0"
                  required
                  defaultValue={editingProduct.low_stock_threshold}
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-zinc-700">
                  Status
                </label>
                <select
                  name="isActive"
                  defaultValue={editingProduct.is_active ? "true" : "false"}
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
                >
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </select>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
