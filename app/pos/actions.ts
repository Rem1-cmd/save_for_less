"use server";

import { createClient as createAdminClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/utils/supabase/roles";

export interface CartItemInput {
  productId: string;
  quantity: number;
}

export interface ReceiptSummary {
  transactionNumber: string;
  totalAmount: number;
  paymentMethod: string;
  referenceNumber: string | null;
  changeAmount: number;
  createdAt: string;
  items: {
    name: string;
    code: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
  }[];
}

export interface PosCheckoutState {
  error?: string;
  receipt?: ReceiptSummary;
}

const POS_ROLES = ["admin", "manager", "cashier", "staff"] as const;
const PAYMENT_METHODS = new Set([
  "cash",
  "gcash",
  "maya",
  "card",
  "bank_transfer",
  "other",
]);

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

export async function completeSale(
  _prev: PosCheckoutState,
  formData: FormData,
): Promise<PosCheckoutState> {
  const { user } = await requireRole(POS_ROLES);

  const rawCart = String(formData.get("cartJson") ?? "[]");
  const paymentMethod = String(formData.get("paymentMethod") ?? "cash").trim();
  const referenceNumber = String(formData.get("referenceNumber") ?? "").trim();
  const cashTendered = Number(formData.get("cashTendered") ?? 0);

  if (!PAYMENT_METHODS.has(paymentMethod)) {
    return { error: "Please select a valid payment method." };
  }

  let parsedCart: CartItemInput[] = [];
  try {
    parsedCart = JSON.parse(rawCart);
  } catch {
    return { error: "Invalid cart payload." };
  }

  const normalizedItems = parsedCart.filter(
    (i) => i.productId && Number.isInteger(i.quantity) && i.quantity > 0,
  );

  if (normalizedItems.length === 0) {
    return { error: "Your cart is empty. Add at least one item to checkout." };
  }

  const db = getAdminClient();
  const productIds = normalizedItems.map((i) => i.productId);
  const { data: dbProducts, error: prodErr } = await db
    .from("products")
    .select("id, code, name, price, quantity, low_stock_threshold, is_active")
    .in("id", productIds);

  if (prodErr || !dbProducts) {
    return { error: prodErr?.message ?? "Failed to load products." };
  }

  const productMap = new Map(dbProducts.map((p) => [p.id, p]));
  let totalAmount = 0;

  const lineItems: {
    productId: string;
    code: string;
    name: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
    beforeQty: number;
    threshold: number;
  }[] = [];

  for (const item of normalizedItems) {
    const prod = productMap.get(item.productId);
    if (!prod || !prod.is_active) {
      return { error: "One or more selected products are unavailable." };
    }
    const available = Number(prod.quantity ?? 0);
    if (item.quantity > available) {
      return {
        error: `Insufficient stock for ${prod.name} (${available} available).`,
      };
    }
    const unitPrice = Number(prod.price ?? 0);
    const subtotal = Number((unitPrice * item.quantity).toFixed(2));
    totalAmount = Number((totalAmount + subtotal).toFixed(2));

    lineItems.push({
      productId: prod.id,
      code: prod.code,
      name: prod.name,
      quantity: item.quantity,
      unitPrice,
      subtotal,
      beforeQty: available,
      threshold: Number(prod.low_stock_threshold ?? 0),
    });
  }

  let changeAmount = 0;
  if (paymentMethod === "cash") {
    if (!Number.isFinite(cashTendered) || cashTendered < totalAmount) {
      return {
        error: `Cash tendered must be at least ${totalAmount.toFixed(2)}.`,
      };
    }
    changeAmount = Number((cashTendered - totalAmount).toFixed(2));
  }

  const transactionNumber = `TXN-${Date.now().toString().slice(-8)}`;
  const nowIso = new Date().toISOString();

  const { data: sale, error: saleErr } = await db
    .from("sales")
    .insert({
      transaction_number: transactionNumber,
      cashier_id: user.id,
      total_amount: totalAmount,
      status: "completed",
    })
    .select("id, transaction_number, created_at")
    .single();

  if (saleErr || !sale) {
    return { error: saleErr?.message ?? "Failed to create sale record." };
  }

  const { error: itemsErr } = await db.from("sale_items").insert(
    lineItems.map((li) => ({
      sale_id: sale.id,
      product_id: li.productId,
      product_name: li.name,
      product_code: li.code,
      quantity: li.quantity,
      unit_price: li.unitPrice,
      subtotal: li.subtotal,
    })),
  );

  if (itemsErr) {
    return { error: itemsErr.message };
  }

  const { error: payErr } = await db.from("payments").insert({
    sale_id: sale.id,
    payment_method: paymentMethod,
    amount: totalAmount,
    reference_number: referenceNumber || null,
    status: "confirmed",
    recorded_by: user.id,
    paid_at: nowIso,
  });

  if (payErr) {
    return { error: payErr.message };
  }

  for (const li of lineItems) {
    const afterQty = li.beforeQty - li.quantity;

    await db
      .from("products")
      .update({ quantity: afterQty })
      .eq("id", li.productId);

    await db.from("inventory_movements").insert({
      product_id: li.productId,
      performed_by: user.id,
      movement_type: "sale",
      quantity_change: -li.quantity,
      quantity_before: li.beforeQty,
      quantity_after: afterQty,
      sale_id: sale.id,
      notes: `POS Sale ${sale.transaction_number}`,
    });

    if (afterQty <= li.threshold) {
      const alertType = afterQty <= 0 ? "out_of_stock" : "low_stock";
      const { data: existingAlert } = await db
        .from("low_stock_alerts")
        .select("id")
        .eq("product_id", li.productId)
        .eq("status", "active")
        .maybeSingle();

      if (existingAlert) {
        await db
          .from("low_stock_alerts")
          .update({ alert_type: alertType, quantity_at_alert: afterQty })
          .eq("id", existingAlert.id);
      } else {
        await db.from("low_stock_alerts").insert({
          product_id: li.productId,
          alert_type: alertType,
          status: "active",
          quantity_at_alert: afterQty,
          threshold_at_alert: li.threshold,
        });
      }
    }
  }

  await db.from("activity_logs").insert({
    user_id: user.id,
    action: "sale.completed",
    entity_type: "sale",
    entity_id: sale.id,
    description: `Completed sale ${sale.transaction_number} (${paymentMethod}, ${totalAmount.toFixed(2)})`,
    metadata: { total_amount: totalAmount, payment_method: paymentMethod },
  });

  revalidatePath("/pos");
  revalidatePath("/inventory");
  revalidatePath("/dashboard");

  return {
    receipt: {
      transactionNumber: sale.transaction_number,
      totalAmount,
      paymentMethod,
      referenceNumber: referenceNumber || null,
      changeAmount,
      createdAt: sale.created_at,
      items: lineItems.map((li) => ({
        name: li.name,
        code: li.code,
        quantity: li.quantity,
        unitPrice: li.unitPrice,
        subtotal: li.subtotal,
      })),
    },
  };
}
