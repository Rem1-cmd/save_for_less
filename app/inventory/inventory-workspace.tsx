"use client";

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
  insertProduct,
  updateProductStock,
} from "@/app/inventory/actions";

export interface InventoryCategory {
  id: string;
  name: string;
}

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
