"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import {
  AlertCircle,
  Boxes,
  CheckCircle2,
  CreditCard,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Minus,
  Plus,
  Receipt,
  Search,
  ShoppingBasket,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-react";
import { signOutStaff } from "@/app/actions/auth";
import { completeSale, type PosCheckoutState } from "@/app/pos/actions";
import { matchesDatePeriod } from "@/lib/date-filter";

export interface PosCategory {
  id: string;
  name: string;
}

export interface PosProduct {
  id: string;
  category_id: string;
  category_name: string;
  code: string;
  name: string;
  price: number;
  quantity: number;
}

export interface PosSaleRow {
  id: string;
  transaction_number: string;
  cashier_name: string;
  total_amount: number;
  status: string;
  payment_methods: string;
  item_count: number;
  created_at: string;
}

interface CartLine {
  product: PosProduct;
  quantity: number;
}

interface PosWorkspaceProps {
  userEmail: string;
  fullName: string;
  roleLabel: string;
  canNavigateAll: boolean;
  categories: PosCategory[];
  products: PosProduct[];
  recentSales: PosSaleRow[];
}

type TabId = "register" | "history";

const TABS: {
  id: TabId;
  label: string;
  subtitle: string;
  icon: typeof ShoppingCart;
}[] = [
  {
    id: "register",
    label: "POS Register",
    subtitle: "Scan or select grocery items and process customer payments",
    icon: ShoppingCart,
  },
  {
    id: "history",
    label: "Recent Sales",
    subtitle: "Review completed and voided POS transactions",
    icon: Receipt,
  },
];

const INITIAL_CHECKOUT_STATE: PosCheckoutState = {};

function formatMoney(amount: number) {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }).format(amount);
}

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function PosWorkspace({
  userEmail,
  fullName,
  roleLabel,
  canNavigateAll,
  categories,
  products,
  recentSales,
}: PosWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<TabId>("register");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [cashTendered, setCashTendered] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [dismissedTxn, setDismissedTxn] = useState<string | null>(null);

  const todaysSales = useMemo(
    () => recentSales.filter((s) => matchesDatePeriod(s.created_at, "today")),
    [recentSales],
  );

  const [checkoutState, checkoutAction, isPending] = useActionState(
    completeSale,
    INITIAL_CHECKOUT_STATE,
  );

  const activeReceipt =
    checkoutState.receipt &&
    checkoutState.receipt.transactionNumber !== dismissedTxn
      ? checkoutState.receipt
      : null;

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat =
        categoryFilter === "all" || p.category_id === categoryFilter;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [products, search, categoryFilter]);

  const cartTotal = useMemo(
    () =>
      Number(
        cart
          .reduce((sum, line) => sum + line.product.price * line.quantity, 0)
          .toFixed(2),
      ),
    [cart],
  );

  const totalItemsInCart = useMemo(
    () => cart.reduce((sum, line) => sum + line.quantity, 0),
    [cart],
  );

  const parsedCash = Number(cashTendered || 0);
  const estimatedChange =
    paymentMethod === "cash" && Number.isFinite(parsedCash)
      ? Math.max(0, Number((parsedCash - cartTotal).toFixed(2)))
      : 0;

  const addToCart = (product: PosProduct) => {
    if (product.quantity <= 0) return;
    setCart((prev) => {
      const existing = prev.find((l) => l.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.quantity) return prev;
        return prev.map((l) =>
          l.product.id === product.id
            ? { ...l, quantity: l.quantity + 1 }
            : l,
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateLineQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((line) => {
          if (line.product.id !== productId) return line;
          const next = line.quantity + delta;
          if (next <= 0) return null;
          return {
            ...line,
            quantity: Math.min(next, line.product.quantity),
          };
        })
        .filter((l): l is CartLine => l !== null),
    );
  };

  const removeLine = (productId: string) => {
    setCart((prev) => prev.filter((l) => l.product.id !== productId));
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const q = search.trim().toLowerCase();
    if (!q) return;
    const exactMatch = products.find((p) => p.code.toLowerCase() === q);
    if (exactMatch && exactMatch.quantity > 0) {
      addToCart(exactMatch);
      setSearch("");
    }
  };

  const handleStartNewOrder = () => {
    if (checkoutState.receipt) {
      setDismissedTxn(checkoutState.receipt.transactionNumber);
    }
    setCart([]);
    setCashTendered("");
    setReferenceNumber("");
  };

  const currentTabMeta = TABS.find((t) => t.id === activeTab) ?? TABS[0];

  const handleSelectTab = (id: TabId) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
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
                POS Terminal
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
            Point of Sale
          </p>
          <nav aria-label="POS sections" className="space-y-1">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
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
                      {tab.id === "history" ? (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        active
                          ? "bg-pink-100 text-pink-700"
                          : "bg-white/10 text-zinc-300"
                      }`}
                    >
                      {todaysSales.length}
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
                href="/inventory"
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white"
              >
                <Boxes className="h-4 w-4 text-zinc-400" />
                Inventory Control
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

        <main className="flex-1 px-5 py-6 sm:px-8 sm:py-8">
          {activeTab === "register" ? (
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Product Catalog Column */}
              <div className="space-y-4 lg:col-span-6 xl:col-span-7">
                <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                      <input
                        type="search"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        onKeyDown={handleSearchKeyDown}
                        placeholder="Search product or scan SKU and press Enter..."
                        className="w-full rounded-xl border border-zinc-300 bg-white py-2.5 pl-10 pr-4 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
                      />
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCategoryFilter("all")}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                        categoryFilter === "all"
                          ? "bg-zinc-950 text-white"
                          : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
                      }`}
                    >
                      All Items
                    </button>
                    {categories.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setCategoryFilter(c.id)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                          categoryFilter === c.id
                            ? "bg-zinc-950 text-white"
                            : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
                        }`}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredProducts.length === 0 ? (
                  <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500 shadow-xs">
                    No active products match your search.
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {filteredProducts.map((prod) => {
                      const outOfStock = prod.quantity <= 0;
                      return (
                        <button
                          key={prod.id}
                          type="button"
                          disabled={outOfStock}
                          onClick={() => addToCart(prod)}
                          className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-4 text-left shadow-xs transition hover:border-pink-400 hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[11px] text-zinc-400">
                                {prod.code}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  outOfStock
                                    ? "bg-pink-50 text-pink-700"
                                    : "bg-zinc-100 text-zinc-700"
                                }`}
                              >
                                {outOfStock
                                  ? "Out of stock"
                                  : `Stock: ${prod.quantity}`}
                              </span>
                            </div>
                            <p className="mt-2 font-semibold text-zinc-950">
                              {prod.name}
                            </p>
                            <p className="text-xs text-zinc-500">
                              {prod.category_name}
                            </p>
                          </div>

                          <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3">
                            <span className="text-base font-bold text-zinc-950">
                              {formatMoney(prod.price)}
                            </span>
                            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-950 text-white">
                              <Plus className="h-4 w-4 text-pink-400" />
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Cart & Checkout Column */}
              <div className="lg:col-span-6 xl:col-span-5">
                <div className="sticky top-24">
                  <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
                      <h2 className="flex items-center gap-2 text-lg font-bold text-zinc-950">
                        <ShoppingCart className="h-5 w-5 text-pink-500" />
                        Current Order ({totalItemsInCart})
                      </h2>
                    <form
                      action={checkoutAction}
                      className="mt-5 space-y-4 border-t border-zinc-200 pt-5"
                    >
                      <input
                        type="hidden"
                        name="cartJson"
                        value={JSON.stringify(
                          cart.map((c) => ({
                            productId: c.product.id,
                            quantity: c.quantity,
                          })),
                        )}
                      />

                      {checkoutState.error ? (
                        <div
                          role="alert"
                          className="flex items-start gap-2 rounded-xl border border-pink-300 bg-pink-50 px-3.5 py-2.5 text-xs text-pink-900"
                        >
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-pink-600" />
                          <span>{checkoutState.error}</span>
                        </div>
                      ) : null}

                      {/* 1. TOTAL — Top Hierarchy */}
                      <div className="flex rounded-2xl border px-5 py-4 text-black">
                        <div className="flex flex-1 items-center justify-between gap-2">
                          <span className="text-sm font-semibold uppercase tracking-wide">
                            Total
                          </span>
                          <span className="text-3xl font-extrabold tracking-tight">
                            {formatMoney(cartTotal)}
                          </span>
                        </div>
                      </div>

                      {/* 2. CASH TENDERED (or Payment Ref) — Second Hierarchy */}
                      {paymentMethod === "cash" ? (
                        <div className="rounded-xl border border-zinc-200 p-3.5 space-y-2">
                          <div className="flex items-center justify-between">
                            <label
                              htmlFor="pos-cash-tendered"
                              className="text-xs font-bold uppercase tracking-wider text-zinc-700"
                            >
                              Cash Tendered
                            </label>
                            <span className="text-xs font-semibold text-pink-600">
                              Change: {formatMoney(estimatedChange)}
                            </span>
                          </div>
                          <input
                            id="pos-cash-tendered"
                            name="cashTendered"
                            type="number"
                            step="0.01"
                            min="0"
                            required
                            value={cashTendered}
                            onChange={(e) => setCashTendered(e.target.value)}
                            placeholder="0.00"
                            className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-lg font-bold text-zinc-950 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
                          />
                        </div>
                      ) : (
                        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 space-y-1.5">
                          <label
                            htmlFor="pos-ref-number"
                            className="block text-xs font-bold uppercase tracking-wider text-zinc-700"
                          >
                            Reference Number
                          </label>
                          <input
                            id="pos-ref-number"
                            name="referenceNumber"
                            type="text"
                            value={referenceNumber}
                            onChange={(e) => setReferenceNumber(e.target.value)}
                            placeholder="Optional payment ref #"
                            className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm font-medium text-zinc-950 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
                          />
                        </div>
                      )}

                      {/* 3. Payment Method */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor="pos-payment-method"
                          className="block text-xs font-semibold text-zinc-600"
                        >
                          Payment Method
                        </label>
                        <select
                          id="pos-payment-method"
                          name="paymentMethod"
                          value={paymentMethod}
                          onChange={(e) => setPaymentMethod(e.target.value)}
                          className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-pink-500 focus:outline-none"
                        >
                          <option value="cash">Cash</option>
                          <option value="gcash">GCash</option>
                          <option value="maya">Maya</option>
                          <option value="card">Card</option>
                          <option value="bank_transfer">Bank Transfer</option>
                          <option value="other">Other</option>
                        </select>
                      </div>

                      <button
                        type="submit"
                        disabled={isPending || cart.length === 0}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-950 px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isPending ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin text-pink-400" />
                            Processing Sale...
                          </>
                        ) : (
                          <>
                            <CreditCard className="h-4 w-4 text-pink-400" />
                            Complete Sale
                          </>
                        )}
                      </button>
                    </form>
                    <div className="mb-4 flex items-center justify-between border-b border-zinc-100 pb-3.5">
                      {cart.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setCart([])}
                          className="mt-4 text-xs font-semibold text-zinc-500 hover:text-pink-600"
                        >
                          Clear Cart
                        </button>
                      ) : null}
                    </div>

                    {cart.length === 0 ? (
                      <div className="flex min-h-48 items-center justify-center rounded-xl border border-dashed border-zinc-200 bg-zinc-50/70 p-6 text-center text-sm text-zinc-400">
                        Tap products on the left or scan a SKU to add items.
                      </div>
                    ) : (
                      <div className="min-h-48 max-h-96 divide-y divide-zinc-100 overflow-y-auto pr-1">
                        {cart.map((line) => (
                          <div
                            key={line.product.id}
                            className="flex items-center justify-between gap-3 py-3.5"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-zinc-900">
                                {line.product.name}
                              </p>
                              <p className="text-xs text-zinc-500">
                                {formatMoney(line.product.price)} &times;{" "}
                                {line.quantity} ={" "}
                                <span className="font-semibold text-zinc-800">
                                  {formatMoney(
                                    line.product.price * line.quantity,
                                  )}
                                </span>
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  updateLineQty(line.product.id, -1)
                                }
                                aria-label="Decrease quantity"
                                className="rounded-lg border border-zinc-200 p-1.5 text-zinc-700 hover:bg-zinc-100"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-7 text-center text-sm font-bold">
                                {line.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateLineQty(line.product.id, 1)
                                }
                                aria-label="Increase quantity"
                                className="rounded-lg border border-zinc-200 p-1.5 text-zinc-700 hover:bg-zinc-100"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeLine(line.product.id)}
                                aria-label="Remove item"
                                className="ml-1 rounded-lg p-1.5 text-zinc-400 hover:text-pink-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              </div>
            </div>
          ) : (
            <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-zinc-950">
                    Today&apos;s Sales ({todaysSales.length})
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Showing POS transactions completed today.
                  </p>
                </div>
              </div>
              {todaysSales.length === 0 ? (
                <p className="py-8 text-center text-sm text-zinc-500">
                  No sales transactions recorded today yet.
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
                        <th className="py-3 pr-4">Total</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {todaysSales.map((s) => (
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
                          <td className="py-3 pr-4 text-zinc-600">
                            {s.item_count}
                          </td>
                          <td className="py-3 pr-4 font-semibold text-zinc-950">
                            {formatMoney(s.total_amount)}
                          </td>
                          <td className="py-3 pr-4">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                                s.status === "completed"
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                  : "border-red-200 bg-red-50 text-red-700"
                              }`}
                            >
                              {s.status}
                            </span>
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
          )}
        </main>
      </div>

      {/* Receipt Modal Popup */}
      {activeReceipt ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="receipt-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-3xl border border-white/15 bg-zinc-950 p-6 text-white shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5 text-pink-400">
                <CheckCircle2 className="h-6 w-6 shrink-0" />
                <div>
                  <h2 id="receipt-modal-title" className="text-lg font-bold text-white">
                    Sale Completed
                  </h2>
                  <p className="font-mono text-xs text-zinc-400">
                    {activeReceipt.transactionNumber} &middot;{" "}
                    {formatDate(activeReceipt.createdAt)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleStartNewOrder}
                aria-label="Close receipt"
                className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="my-5 max-h-60 divide-y divide-white/10 overflow-y-auto border-y border-white/10 py-2 text-sm">
              {activeReceipt.items.map((item) => (
                <div
                  key={item.code}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-white">
                      {item.quantity}x {item.name}
                    </p>
                    <p className="font-mono text-[11px] text-zinc-400">
                      {item.code} &middot; {formatMoney(item.unitPrice)} each
                    </p>
                  </div>
                  <span className="font-semibold text-white">
                    {formatMoney(item.subtotal)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex items-baseline justify-between">
                <span className="text-zinc-400">Total Paid</span>
                <span className="text-2xl font-extrabold text-white">
                  {formatMoney(activeReceipt.totalAmount)}
                </span>
              </div>
              <div className="flex justify-between text-xs text-zinc-400">
                <span>Payment Method</span>
                <span className="font-semibold uppercase text-zinc-200">
                  {activeReceipt.paymentMethod.replaceAll("_", " ")}
                </span>
              </div>
              {activeReceipt.referenceNumber ? (
                <div className="flex justify-between text-xs text-zinc-400">
                  <span>Reference #</span>
                  <span className="font-mono text-zinc-200">
                    {activeReceipt.referenceNumber}
                  </span>
                </div>
              ) : null}
              {activeReceipt.paymentMethod === "cash" ? (
                <div className="flex justify-between rounded-xl bg-pink-500/15 px-3 py-2 text-sm font-bold text-pink-300">
                  <span>Change Due</span>
                  <span>{formatMoney(activeReceipt.changeAmount)}</span>
                </div>
              ) : null}
            </div>

            <button
              type="button"
              onClick={handleStartNewOrder}
              className="mt-6 w-full rounded-xl bg-white px-4 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-pink-100"
            >
              Start New Order
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
