"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  PackagePlus,
  Search,
  ShoppingBasket,
  ShoppingCart,
  Truck,
import { useMemo, useState } from "react";
import {
  BarChart3,
  Boxes,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  Users,
  Warehouse,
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

export interface CategoryOption {
  insertProduct,
  updateProductStock,
} from "@/app/inventory/actions";

export interface InventoryCategory {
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
  if (s === "received" || s === "approved" || s === "active") {
    return (
      <span className="inline-flex items-center rounded-full bg-zinc-900 px-2.5 py-0.5 text-xs font-semibold text-white">
        {status}
      </span>
    );
  }
  if (s === "pending" || s === "low_stock" || s === "out_of_stock") {
    return (
      <span className="inline-flex items-center rounded-full border border-pink-300 bg-pink-50 px-2.5 py-0.5 text-xs font-semibold text-pink-700">
        {status.replaceAll("_", " ")}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-zinc-300 bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-600">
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
            <div className="space-y-6">
              <div className="grid gap-6 lg:grid-cols-3">
                {/* Add Category */}
                <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
                  <h2 className="mb-1 text-base font-bold text-zinc-950">
                    Add Category
                  </h2>
                  <p className="mb-4 text-xs text-zinc-500">
                    Group grocery products for POS and stock filtering.
                  </p>
                  <form action={catAction} className="space-y-3">
                    <ActionFeedback state={catState} />
                    <input
                      name="name"
                      type="text"
                      required
                      placeholder="e.g. Beverages"
                      disabled={catPending}
                      className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
                    />
                    <input
                      name="description"
                      type="text"
                      placeholder="Optional description"
                      disabled={catPending}
                      className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
                    />
                    <button
                      type="submit"
                      disabled={catPending}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
                    >
                      {catPending ? (
                        <Loader2 className="h-4 w-4 animate-spin text-pink-400" />
                      ) : (
                        "Add Category"
                      )}
                    </button>
                  </form>
                </section>

                {/* Add Product */}
                <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs lg:col-span-2">
                  <h2 className="mb-1 flex items-center gap-2 text-base font-bold text-zinc-950">
                    <PackagePlus className="h-4 w-4 text-pink-500" />
                    Add Product
                  </h2>
                  <p className="mb-4 text-xs text-zinc-500">
                    Register a new SKU in `products` and record opening stock.
                  </p>
                  <form action={prodAction} className="space-y-4">
                    <ActionFeedback state={prodState} />
                    <div className="grid gap-3 sm:grid-cols-3">
                      <input
                        name="code"
                        type="text"
                        required
                        placeholder="SKU / Barcode"
                        disabled={prodPending}
                        className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
                      />
                      <input
                        name="name"
                        type="text"
                        required
                        placeholder="Product Name"
                        disabled={prodPending}
                        className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20 sm:col-span-2"
                      />
                      <select
                        name="categoryId"
                        required
                        defaultValue={categories[0]?.id ?? ""}
                        disabled={prodPending || categories.length === 0}
                        className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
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
                      <input
                        name="price"
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        placeholder="Price (PHP)"
                        disabled={prodPending}
                        className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
                      />
                      <input
                        name="quantity"
                        type="number"
                        min="0"
                        required
                        placeholder="Opening Qty"
                        disabled={prodPending}
                        className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
                      />
                      <input
                        name="lowStockThreshold"
                        type="number"
                        min="0"
                        required
                        placeholder="Low Stock Threshold"
                        disabled={prodPending}
                        className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
                      />
                      <input
                        name="description"
                        type="text"
                        placeholder="Optional description"
                        disabled={prodPending}
                        className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20 sm:col-span-2"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={prodPending || categories.length === 0}
                      className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
                    >
                      {prodPending ? (
                        <Loader2 className="h-4 w-4 animate-spin text-pink-400" />
                      ) : (
                        <PackagePlus className="h-4 w-4 text-pink-400" />
                      )}
                      Save Product
                    </button>
                  </form>
                </section>
              </div>

              {/* Product Catalog Table */}
              <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-bold text-zinc-950">
                    Product Catalog ({filteredProducts.length})
                  </h2>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                      <input
                        type="search"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search name or SKU..."
                        className="rounded-xl border border-zinc-300 bg-white py-1.5 pl-9 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none"
                      />
                    </div>
                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs text-zinc-900"
                    >
                      <option value="all">All Categories</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {filteredProducts.length === 0 ? (
                  <p className="py-8 text-center text-sm text-zinc-500">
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
                          <th className="py-3 pr-4">Stock</th>
                          <th className="py-3 pr-4">Status</th>
                          <th className="py-3">Update Price / Threshold</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {filteredProducts.map((prod) => {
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
                                <span className="block text-xs font-normal text-zinc-500">
                                  {formatMoney(prod.price)}
                                </span>
                              </td>
                              <td className="py-3 pr-4 text-zinc-600">
                                {prod.category_name}
                              </td>
                              <td className="py-3 pr-4 font-semibold text-zinc-900">
                                {prod.quantity}
                              </td>
                              <td className="py-3 pr-4">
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
                              <td className="py-3">
                                <form
                                  key={`${prod.id}-${prod.price}-${prod.low_stock_threshold}-${prod.is_active}`}
                                  action={updateProductDetails}
                                  className="flex flex-wrap items-center gap-2"
                                >
                                  <input
                                    type="hidden"
                                    name="productId"
                                    value={prod.id}
                                  />
                                  <input
                                    name="price"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    defaultValue={prod.price}
                                    aria-label={`Price for ${prod.name}`}
                                    className="w-24 rounded-lg border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-900"
                                  />
                                  <input
                                    name="lowStockThreshold"
                                    type="number"
                                    min="0"
                                    defaultValue={prod.low_stock_threshold}
                                    aria-label={`Threshold for ${prod.name}`}
                                    className="w-16 rounded-lg border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-900"
                                  />
                                  <select
                                    name="isActive"
                                    defaultValue={
                                      prod.is_active ? "true" : "false"
                                    }
                                    className="rounded-lg border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-900"
                                  >
                                    <option value="true">Active</option>
                                    <option value="false">Inactive</option>
                                  </select>
                                  <button
                                    type="submit"
                                    className="rounded-lg bg-zinc-950 px-2.5 py-1 text-xs font-semibold text-white hover:bg-zinc-800"
                                  >
                                    Save
                                  </button>
                                </form>
                              </td>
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
                      defaultValue={0}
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
                <h2 className="mb-4 text-base font-bold text-zinc-950">
                  Submitted Adjustments ({adjustments.length})
                </h2>
                {adjustments.length === 0 ? (
                  <p className="py-8 text-center text-sm text-zinc-500">
                    No stock adjustments submitted yet.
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
                        {adjustments.map((adj) => (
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
                <h2 className="mb-4 text-base font-bold text-zinc-950">
                  Inventory Movement Ledger ({movements.length})
                </h2>
                {movements.length === 0 ? (
                  <p className="py-6 text-center text-sm text-zinc-500">
                    No inventory movements recorded yet.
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
                        {movements.map((m) => (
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
export interface InventoryProduct {
  id: string;
  code: string;
  name: string;
  category: string;
  price: number;
  quantity: number;
  threshold: number;
  isActive: boolean;
  hasLowStockAlert: boolean;
}

interface InventoryWorkspaceProps {
  fullName: string;
  email: string;
  roleLabel: string;
  categories: InventoryCategory[];
  products: InventoryProduct[];
}

function formatMoney(value: number) {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }).format(value);
}

export function InventoryWorkspace({
  fullName,
  email,
  roleLabel,
  categories,
  products,
}: InventoryWorkspaceProps) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [showLowStock, setShowLowStock] = useState(false);
  const [showAlertPopup, setShowAlertPopup] = useState(false);
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingStockProduct, setEditingStockProduct] =
    useState<InventoryProduct | null>(null);
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const lowStockProducts = useMemo(
    () =>
      products.filter(
        (product) =>
          product.quantity <= 0 ||
          product.quantity <= product.threshold,
      ),
    [products],
  );

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter((product) => {
      const matchesSearch =
        !term ||
        product.name.toLowerCase().includes(term) ||
        product.code.toLowerCase().includes(term);
      const matchesCategory =
        category === "All" || product.category === category;
      const isLowStock =
        product.quantity <= 0 ||
        product.quantity <= product.threshold;
      const matchesLowStock = !showLowStock || isLowStock;
      return matchesSearch && matchesCategory && matchesLowStock;
    });
  }, [category, products, search, showLowStock]);

  return (
    <div className="min-h-screen bg-[#f4f6f8] text-slate-900">
      <header className="fixed inset-x-0 top-0 z-30 h-[76px] border-b border-slate-200 bg-white">
        <div className="flex h-full items-center justify-between px-5 lg:px-8">
          <a href="/dashboard" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#efb100] text-slate-950 shadow-sm">
              <Boxes className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[15px] font-extrabold tracking-tight">
                Save for Less
              </p>
              <p className="text-xs text-slate-500">Inventory Control</p>
            </div>
          </a>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-bold text-slate-800">{fullName}</p>
              <p className="text-xs text-slate-500">
                {roleLabel} &middot; {email}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white">
              {fullName.charAt(0).toUpperCase()}
            </div>
            <form action={signOutStaff}>
              <button
                type="submit"
                aria-label="Sign out"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </header>

      <aside className="fixed bottom-0 left-0 top-[76px] z-20 hidden w-[230px] border-r border-slate-200 bg-white lg:block">
        <nav className="space-y-1 p-4">
          <a
            href="/dashboard"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            <LayoutDashboard className="h-4 w-4" />
            Overview
          </a>
          <button
            type="button"
            onClick={() => {
              setShowLowStock(false);
              setCategory("All");
            }}
            className="relative flex w-full items-center gap-3 rounded-lg bg-amber-50 px-3 py-2.5 text-sm font-bold text-slate-950"
          >
            <Warehouse className="h-4 w-4" />
            Catalog
            {lowStockProducts.length > 0 && (
              <span className="relative ml-auto">
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(event) => {
                    event.stopPropagation();
                    setShowAlertPopup((current) => !current);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.stopPropagation();
                      setShowAlertPopup((current) => !current);
                    }
                  }}
                  className="block h-2.5 w-2.5 rounded-full bg-red-500 ring-4 ring-red-100"
                />
                {showAlertPopup && (
                  <div className="absolute right-0 top-7 z-40 w-64 rounded-xl border border-slate-200 bg-white p-3 text-left shadow-xl">
                    <p className="text-xs font-extrabold uppercase tracking-wide text-red-600">
                      Low stock alert
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      {lowStockProducts.length} item
                      {lowStockProducts.length === 1 ? "" : "s"} need attention.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setShowLowStock(true);
                        setShowAlertPopup(false);
                      }}
                      className="mt-2 w-full rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white"
                    >
                      View low stock
                    </button>
                  </div>
                )}
              </span>
            )}
          </button>
          <a
            href="/pos"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            <ShoppingBag className="h-4 w-4" />
            Sales
          </a>
          <a
            href="/dashboard"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            <Users className="h-4 w-4" />
            Employees
          </a>
          <a
            href="/dashboard"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            <BarChart3 className="h-4 w-4" />
            Reports
          </a>
        </nav>
      </aside>

      <main className="pt-[76px] lg:pl-[230px]">
        <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-600">
                Inventory
              </p>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950">
                Product Catalog
              </h1>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setShowLowStock((current) => !current)}
                className={`flex h-10 items-center gap-2 rounded-lg border px-3.5 text-xs font-bold transition ${
                  showLowStock
                    ? "border-red-200 bg-red-50 text-red-700"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    lowStockProducts.length > 0
                      ? "bg-red-500"
                      : "bg-emerald-500"
                  }`}
                />
                Low stock ({lowStockProducts.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormError("");
                  setShowProductModal(true);
                }}
                className="flex h-10 items-center gap-2 rounded-lg bg-slate-950 px-4 text-xs font-bold text-white transition hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" />
                Add Product
              </button>
            </div>
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center">
              <label className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search product or SKU"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm outline-none transition focus:border-amber-400 focus:bg-white focus:ring-2 focus:ring-amber-100"
                />
              </label>
              <label className="relative">
                <select
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  className="h-10 appearance-none rounded-lg border border-slate-200 bg-white pl-3 pr-9 text-sm font-semibold text-slate-700 outline-none focus:border-amber-400"
                >
                  <option value="All">All categories</option>
                  {categories.map((item) => (
                    <option key={item.id} value={item.name}>
                      {item.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              </label>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3.5">Code</th>
                    <th className="px-5 py-3.5">Product</th>
                    <th className="px-5 py-3.5">Category</th>
                    <th className="px-5 py-3.5">Price</th>
                    <th className="px-5 py-3.5">Stock</th>
                    <th className="px-5 py-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredProducts.map((product) => {
                    const isOut = product.quantity <= 0;
                    const isLow =
                      !isOut && product.quantity <= product.threshold;
                    return (
                      <tr key={product.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-4 font-mono text-xs text-slate-500">
                          {product.code}
                        </td>
                        <td className="px-5 py-4 font-bold text-slate-900">
                          {product.name}
                        </td>
                        <td className="px-5 py-4 text-slate-600">
                          {product.category}
                        </td>
                        <td className="px-5 py-4 font-semibold text-slate-900">
                          {formatMoney(product.price)}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <span
                              className={`font-extrabold ${
                                isOut
                                  ? "text-red-600"
                                  : isLow
                                    ? "text-amber-700"
                                    : "text-slate-900"
                              }`}
                            >
                              {product.quantity}
                            </span>
                            <span className="text-xs text-slate-400">
                              / {product.threshold}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingStockProduct(product);
                                setFormError("");
                              }}
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 px-2 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit Stock
                            </button>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          {isOut ? (
                            <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-bold text-red-700">
                              Out of stock
                            </span>
                          ) : isLow ? (
                            <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800">
                              Low stock
                            </span>
                          ) : (
                            <span
                              className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                                product.isActive
                                  ? "bg-emerald-100 text-emerald-700"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {product.isActive ? "Active" : "Inactive"}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {filteredProducts.length === 0 && (
                <div className="py-14 text-center">
                  <Boxes className="mx-auto h-7 w-7 text-slate-300" />
                  <p className="mt-3 text-sm font-semibold text-slate-600">
                    No products found
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Try changing the search or category filter.
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      {editingStockProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 px-4 backdrop-blur-[2px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-stock-title"
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-600">
                  Edit Stock
                </p>
                <h2
                  id="edit-stock-title"
                  className="mt-1 text-base font-extrabold text-slate-950"
                >
                  {editingStockProduct.name}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setEditingStockProduct(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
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
              }}
            >
              <input
                type="hidden"
                name="productId"
                value={editingStockProduct.id}
              />
              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
                  {formError}
                </div>
              )}
              <label className="block text-xs font-bold text-slate-700">
                Current Quantity
                <input
                  name="quantity"
                  required
                  type="number"
                  min="0"
                  step="1"
                  defaultValue={editingStockProduct.quantity}
                  className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 px-3 text-lg font-bold outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-100"
                />
              </label>
              <p className="text-xs text-slate-500">
                Low-stock threshold:{" "}
                <span className="font-bold text-slate-700">
                  {editingStockProduct.threshold}
                </span>
              </p>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingStockProduct(null)}
                  className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-lg bg-slate-950 px-4 text-sm font-bold text-white"
                >
                  Save Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showProductModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 px-4 py-8 backdrop-blur-[2px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="insert-product-title"
            className="max-h-full w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-600">
                  Inventory
                </p>
                <h2
                  id="insert-product-title"
                  className="mt-1 text-lg font-extrabold text-slate-950"
                >
                  Insert Product
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShowProductModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              className="space-y-4 p-5"
              onSubmit={async (event) => {
                event.preventDefault();
                const form = event.currentTarget;
                setIsSubmitting(true);
                setFormError("");
                const result = await insertProduct(
                  new FormData(form),
                );
                setIsSubmitting(false);

                if (result.error) {
                  setFormError(result.error);
                  return;
                }

                form.reset();
                setShowProductModal(false);
              }}
            >
              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
                  {formError}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-xs font-bold text-slate-700">
                  Product Code
                  <input
                    name="code"
                    required
                    placeholder="e.g. SKU-1001"
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-100"
                  />
                </label>
                <label className="text-xs font-bold text-slate-700">
                  Category
                  <select
                    name="categoryId"
                    required
                    defaultValue=""
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-100"
                  >
                    <option value="" disabled>
                      Select category
                    </option>
                    {categories.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block text-xs font-bold text-slate-700">
                Product Name
                <input
                  name="name"
                  required
                  placeholder="Enter product name"
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-100"
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-3">
                <label className="text-xs font-bold text-slate-700">
                  Price
                  <input
                    name="price"
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    defaultValue="0"
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-100"
                  />
                </label>
                <label className="text-xs font-bold text-slate-700">
                  Initial Stock
                  <input
                    name="quantity"
                    required
                    type="number"
                    min="0"
                    step="1"
                    defaultValue="0"
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-100"
                  />
                </label>
                <label className="text-xs font-bold text-slate-700">
                  Low Stock At
                  <input
                    name="threshold"
                    required
                    type="number"
                    min="0"
                    step="1"
                    defaultValue="5"
                    className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-100"
                  />
                </label>
              </div>

              <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                <input
                  name="isActive"
                  type="checkbox"
                  value="true"
                  defaultChecked
                  className="h-4 w-4 accent-slate-950"
                />
                Product is active
              </label>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowProductModal(false)}
                  className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-10 rounded-lg bg-slate-950 px-4 text-sm font-bold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting ? "Inserting..." : "Insert Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
