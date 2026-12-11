"use server";

import { createClient as createAdminClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/utils/supabase/roles";

export interface InventoryActionState {
  error?: string;
  success?: string;
}

const INVENTORY_ROLES = [
  "admin",
  "manager",
  "stock_clerk",
  "stock-clerk",
] as const;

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

async function syncLowStockAlert(
  db: ReturnType<typeof getAdminClient>,
  productId: string,
  quantity: number,
  threshold: number,
) {
  if (quantity <= threshold) {
    const alertType = quantity <= 0 ? "out_of_stock" : "low_stock";
    const { data: existing } = await db
      .from("low_stock_alerts")
      .select("id, alert_type")
      .eq("product_id", productId)
      .eq("status", "active")
      .maybeSingle();

    if (existing) {
      if (existing.alert_type !== alertType) {
        await db
          .from("low_stock_alerts")
          .update({
            alert_type: alertType,
            quantity_at_alert: quantity,
          })
          .eq("id", existing.id);
      }
    } else {
      await db.from("low_stock_alerts").insert({
        product_id: productId,
        alert_type: alertType,
        status: "active",
        quantity_at_alert: quantity,
        threshold_at_alert: threshold,
      });
    }
  } else {
    await db
      .from("low_stock_alerts")
      .update({
        status: "resolved",
        resolved_at: new Date().toISOString(),
      })
      .eq("product_id", productId)
      .eq("status", "active");
  }
}

export async function createCategory(
  _prev: InventoryActionState,
  formData: FormData,
): Promise<InventoryActionState> {
  const { user } = await requireRole(INVENTORY_ROLES);
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();

  if (!name) {
    return { error: "Category name is required." };
  }

  const db = getAdminClient();
  const { data, error } = await db
    .from("categories")
    .insert({ name, description: description || null })
    .select("id, name")
    .single();

  if (error) {
    return { error: error.message };
  }

  await db.from("activity_logs").insert({
    user_id: user.id,
    action: "category.created",
    entity_type: "category",
    entity_id: data.id,
    description: `Created category "${data.name}"`,
  });

  revalidatePath("/inventory");
  revalidatePath("/pos");
  revalidatePath("/dashboard");
  return { success: `Category "${data.name}" added.` };
}

export async function createProduct(
  _prev: InventoryActionState,
  formData: FormData,
): Promise<InventoryActionState> {
  const { user } = await requireRole(INVENTORY_ROLES);

  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const name = String(formData.get("name") ?? "").trim();
  const categoryId = String(formData.get("categoryId") ?? "").trim();
  const price = Number(formData.get("price") ?? 0);
  const quantity = Math.max(0, Math.floor(Number(formData.get("quantity") ?? 0)));
  const lowStockThreshold = Math.max(
    0,
    Math.floor(Number(formData.get("lowStockThreshold") ?? 10)),
  );
  const description = String(formData.get("description") ?? "").trim();

  if (!code || !name || !categoryId) {
    return { error: "Product code, name, and category are required." };
  }

  if (!Number.isFinite(price) || price < 0) {
    return { error: "Price must be a valid non-negative number." };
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
      description: description || null,
      price,
      quantity,
      low_stock_threshold: lowStockThreshold,
      is_active: true,
    })
    .select("id, name, code")
    .single();

  if (error || !product) {
    return { error: error?.message ?? "Failed to create product." };
  }

  if (quantity > 0) {
    await db.from("inventory_movements").insert({
      product_id: product.id,
      performed_by: user.id,
      movement_type: "opening",
      quantity_change: quantity,
      quantity_before: 0,
      quantity_after: quantity,
      notes: "Initial product stock",
    });
  }

  await syncLowStockAlert(db, product.id, quantity, lowStockThreshold);

  await db.from("activity_logs").insert({
    user_id: user.id,
    action: "product.created",
    entity_type: "product",
    entity_id: product.id,
    description: `Added product ${product.name} (${product.code})`,
    metadata: { price, quantity },
  });

  revalidatePath("/inventory");
  revalidatePath("/pos");
  revalidatePath("/dashboard");
  return { success: `Added "${product.name}" (${product.code}).` };
}

export async function updateProductDetails(formData: FormData) {
  const { user } = await requireRole(INVENTORY_ROLES);

  const productId = String(formData.get("productId") ?? "").trim();
  const price = Number(formData.get("price") ?? 0);
  const lowStockThreshold = Math.max(
    0,
    Math.floor(Number(formData.get("lowStockThreshold") ?? 10)),
  );
  const isActive = String(formData.get("isActive") ?? "true") === "true";

  if (!productId || !Number.isFinite(price) || price < 0) {
    return;
  }

  const db = getAdminClient();
  const { data: updated, error } = await db
    .from("products")
    .update({
      price,
      low_stock_threshold: lowStockThreshold,
      is_active: isActive,
    })
    .eq("id", productId)
    .select("id, name, quantity, low_stock_threshold")
    .single();

  if (error || !updated) {
    throw new Error(error?.message ?? "Failed to update product.");
  }

  await syncLowStockAlert(
    db,
    updated.id,
    Number(updated.quantity ?? 0),
    Number(updated.low_stock_threshold ?? 0),
  );

  await db.from("activity_logs").insert({
    user_id: user.id,
    action: "product.updated",
    entity_type: "product",
    entity_id: updated.id,
    description: `Updated ${updated.name} (price: ${price}, threshold: ${lowStockThreshold}, active: ${isActive})`,
  });

  revalidatePath("/inventory");
  revalidatePath("/pos");
  revalidatePath("/dashboard");
}

export async function receiveDelivery(
  _prev: InventoryActionState,
  formData: FormData,
): Promise<InventoryActionState> {
  const { user } = await requireRole(INVENTORY_ROLES);

  const referenceNumber = String(formData.get("referenceNumber") ?? "")
    .trim()
    .toUpperCase();
  const productId = String(formData.get("productId") ?? "").trim();
  const quantity = Math.floor(Number(formData.get("quantity") ?? 0));
  const unitCost = Number(formData.get("unitCost") ?? 0);
  const notes = String(formData.get("notes") ?? "").trim();

  if (!referenceNumber || !productId) {
    return { error: "Reference number and product are required." };
  }

  if (!Number.isFinite(quantity) || quantity <= 0) {
    return { error: "Delivery quantity must be at least 1." };
  }

  if (!Number.isFinite(unitCost) || unitCost < 0) {
    return { error: "Unit cost must be a valid non-negative number." };
  }

  const db = getAdminClient();
  const { data: product, error: prodErr } = await db
    .from("products")
    .select("id, name, quantity, low_stock_threshold")
    .eq("id", productId)
    .single();

  if (prodErr || !product) {
    return { error: "Selected product was not found." };
  }

  const nowIso = new Date().toISOString();
  const { data: delivery, error: delErr } = await db
    .from("deliveries")
    .insert({
      reference_number: referenceNumber,
      created_by: user.id,
      received_by: user.id,
      status: "received",
      notes: notes || null,
      received_at: nowIso,
    })
    .select("id, reference_number")
    .single();

  if (delErr || !delivery) {
    return { error: delErr?.message ?? "Failed to record delivery." };
  }

  const { error: itemErr } = await db.from("delivery_items").insert({
    delivery_id: delivery.id,
    product_id: product.id,
    quantity,
    unit_cost: unitCost,
  });

  if (itemErr) {
    return { error: itemErr.message };
  }

  const beforeQty = Number(product.quantity ?? 0);
  const afterQty = beforeQty + quantity;

  await db
    .from("products")
    .update({ quantity: afterQty })
    .eq("id", product.id);

  await db.from("inventory_movements").insert({
    product_id: product.id,
    performed_by: user.id,
    movement_type: "delivery",
    quantity_change: quantity,
    quantity_before: beforeQty,
    quantity_after: afterQty,
    delivery_id: delivery.id,
    notes: notes || `Delivery ${delivery.reference_number}`,
  });

  await syncLowStockAlert(
    db,
    product.id,
    afterQty,
    Number(product.low_stock_threshold ?? 0),
  );

  await db.from("activity_logs").insert({
    user_id: user.id,
    action: "delivery.received",
    entity_type: "delivery",
    entity_id: delivery.id,
    description: `Received delivery ${delivery.reference_number} (+${quantity} ${product.name})`,
  });

  revalidatePath("/inventory");
  revalidatePath("/pos");
  revalidatePath("/dashboard");
  return {
    success: `Delivery ${delivery.reference_number} received (+${quantity} units of ${product.name}).`,
  };
}

export async function submitStockAdjustment(
  _prev: InventoryActionState,
  formData: FormData,
): Promise<InventoryActionState> {
  const { user } = await requireRole(INVENTORY_ROLES);

  const productId = String(formData.get("productId") ?? "").trim();
  const countedQuantity = Math.floor(
    Number(formData.get("countedQuantity") ?? -1),
  );
  const reason = String(formData.get("reason") ?? "").trim();

  if (!productId || !reason) {
    return { error: "Product and adjustment reason are required." };
  }

  if (!Number.isFinite(countedQuantity) || countedQuantity < 0) {
    return { error: "Counted quantity must be 0 or greater." };
  }

  const db = getAdminClient();
  const { data: product, error: prodErr } = await db
    .from("products")
    .select("id, name, quantity")
    .eq("id", productId)
    .single();

  if (prodErr || !product) {
    return { error: "Selected product was not found." };
  }

  const systemQty = Number(product.quantity ?? 0);
  const diff = countedQuantity - systemQty;
  const adjNumber = `ADJ-${Date.now().toString().slice(-6)}`;

  const { data: adj, error: adjErr } = await db
    .from("stock_adjustments")
    .insert({
      adjustment_number: adjNumber,
      submitted_by: user.id,
      status: "pending",
      reason,
      submitted_at: new Date().toISOString(),
    })
    .select("id, adjustment_number")
    .single();

  if (adjErr || !adj) {
    return { error: adjErr?.message ?? "Failed to submit stock adjustment." };
  }

  const { error: itemErr } = await db.from("stock_adjustment_items").insert({
    adjustment_id: adj.id,
    product_id: product.id,
    system_quantity: systemQty,
    counted_quantity: countedQuantity,
    quantity_change: diff,
  });

  if (itemErr) {
    return { error: itemErr.message };
  }

  await db.from("activity_logs").insert({
    user_id: user.id,
    action: "stock_adjustment.submitted",
    entity_type: "stock_adjustment",
    entity_id: adj.id,
    description: `Submitted ${adj.adjustment_number} for ${product.name} (${systemQty} -> ${countedQuantity})`,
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
  return {
    success: `Adjustment ${adj.adjustment_number} submitted for admin/manager approval.`,
  };
  return { success: true };
}
