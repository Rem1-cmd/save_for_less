"use server";

import { createClient as createAdminClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/utils/supabase/roles";

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secretKey) {
    throw new Error("Missing Supabase admin environment variables.");
  }

  return createAdminClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function insertProduct(formData: FormData) {
  const { user: caller } = await requireRole([
    "admin",
    "manager",
    "stock_clerk",
    "stock-clerk",
  ]);

  const code = String(formData.get("code") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const categoryId = String(formData.get("categoryId") ?? "").trim();
  const price = Number(formData.get("price"));
  const quantity = Number(formData.get("quantity"));
  const threshold = Number(formData.get("threshold"));
  const isActive = String(formData.get("isActive") ?? "true") === "true";

  if (
    !code ||
    !name ||
    !categoryId ||
    !Number.isFinite(price) ||
    price < 0 ||
    !Number.isFinite(quantity) ||
    quantity < 0 ||
    !Number.isInteger(quantity) ||
    !Number.isFinite(threshold) ||
    threshold < 0 ||
    !Number.isInteger(threshold)
  ) {
    return { error: "Please provide valid product information." };
  }

  const db = getAdminClient();
  const { data: product, error } = await db
    .from("products")
    .insert({
      category_id: categoryId,
      code,
      name,
      price,
      quantity,
      low_stock_threshold: threshold,
      is_active: isActive,
    })
    .select("id")
    .single();

  if (error) {
    return { error: error.message };
  }

  await db.from("activity_logs").insert({
    user_id: caller.id,
    action: "product.created",
    entity_type: "product",
    entity_id: product.id,
    description: `Added product ${name} (${code})`,
    metadata: {
      code,
      name,
      quantity,
      low_stock_threshold: threshold,
      is_active: isActive,
    },
  });

  revalidatePath("/inventory");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function saveCategory(formData: FormData) {
  await requireRole(["admin", "manager"]);

  const categoryId = String(formData.get("categoryId") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();

  if (!name) {
    return { error: "Category name is required." };
  }

  const db = getAdminClient();
  const { error } = categoryId
    ? await db.from("categories").update({ name }).eq("id", categoryId)
    : await db.from("categories").insert({ name });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/inventory");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updateProductCategory(formData: FormData) {
  await requireRole(["admin", "manager", "stock_clerk", "stock-clerk"]);

  const productId = String(formData.get("productId") ?? "").trim();
  const categoryId = String(formData.get("categoryId") ?? "").trim();

  if (!productId || !categoryId) {
    return { error: "Product and category are required." };
  }

  const db = getAdminClient();
  const { error } = await db
    .from("products")
    .update({ category_id: categoryId })
    .eq("id", productId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/inventory");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updateProductStock(formData: FormData) {
  const { user: caller } = await requireRole([
    "admin",
    "manager",
    "stock_clerk",
    "stock-clerk",
  ]);

  const productId = String(formData.get("productId") ?? "").trim();
  const quantity = Number(formData.get("quantity"));

  if (
    !productId ||
    !Number.isFinite(quantity) ||
    quantity < 0 ||
    !Number.isInteger(quantity)
  ) {
    return { error: "Stock must be a valid whole number of 0 or higher." };
  }

  const db = getAdminClient();
  const { data: product, error: productError } = await db
    .from("products")
    .select("name, code, quantity")
    .eq("id", productId)
    .single();

  if (productError || !product) {
    return { error: productError?.message ?? "Product not found." };
  }

  const previousQuantity = Number(product.quantity ?? 0);
  if (previousQuantity === quantity) {
    return { success: true };
  }

  const { error: updateError } = await db
    .from("products")
    .update({ quantity })
    .eq("id", productId);

  if (updateError) {
    return { error: updateError.message };
  }

  await db.from("inventory_movements").insert({
    product_id: productId,
    performed_by: caller.id,
    movement_type: "adjustment",
    quantity_change: quantity - previousQuantity,
    quantity_before: previousQuantity,
    quantity_after: quantity,
  });

  await db.from("activity_logs").insert({
    user_id: caller.id,
    action: "product.stock_updated",
    entity_type: "product",
    entity_id: productId,
    description: `Updated stock for ${product.name} (${product.code}) from ${previousQuantity} to ${quantity}`,
    metadata: {
      quantity_before: previousQuantity,
      quantity_after: quantity,
    },
  });

  revalidatePath("/inventory");
  revalidatePath("/dashboard");
  return { success: true };
}
