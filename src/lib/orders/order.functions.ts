import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizeMobile } from "@/lib/phone";
import { canManageOrders, type AppRole } from "@/lib/roles";

export const ORDER_STATUSES = [
  "placed",
  "confirmed",
  "processing",
  "ready",
  "delivered",
  "cancelled",
] as const;


export type OrderStatus = (typeof ORDER_STATUSES)[number];

const placeOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.number().int().min(1).max(99),
        stitchingRequired: z.boolean(),
      }),
    )
    .min(1)
    .max(50),
  deliveryName: z.string().trim().min(2, "പേര് നൽകുക (Enter delivery name)").max(120),
  deliveryPhone: z.string().trim().min(10, "10 അക്ക മൊബൈൽ നമ്പർ നൽകുക (Enter valid mobile)"),
  deliveryPanchayathId: z.string().uuid().nullable().optional(),
  deliveryWardNumber: z.number().int().min(1).max(100).nullable().optional(),
  deliveryAddress: z.string().trim().min(5, "വിലാസം നൽകുക (Enter delivery address)").max(500),
  notes: z.string().trim().max(500).optional(),
  idempotencyKey: z.string().trim().min(8).max(128),
});

export interface CustomerOrderItemView {
  id: string;
  productName: string;
  productImage: string | null;
  unitPrice: number;
  stitchingRequired: boolean;
  stitchingPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface CustomerOrderView {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  subtotal: number;
  stitchingTotal: number;
  totalAmount: number;
  deliveryName: string;
  deliveryPhone: string;
  deliveryAddress: string;
  createdAt: string;
  items: CustomerOrderItemView[];
}

async function resolveCustomerId(): Promise<string | null> {
  const { getCustomerSessionToken, sha256 } = await import("@/lib/customer-auth.server");
  const rawToken = getCustomerSessionToken();
  if (!rawToken) return null;
  const tokenHash = await sha256(rawToken);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: session } = await supabaseAdmin
    .from("customer_sessions")
    .select("customer_id, expires_at")
    .eq("token_hash", tokenHash)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  return session?.customer_id ?? null;
}

export const placeCustomerOrder = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => placeOrderSchema.parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; orderId?: string; orderNumber?: string; error?: string }> => {
    const customerId = await resolveCustomerId();
    if (!customerId) {
      return { ok: false, error: "ദയവായി വീണ്ടും സൈൻ ഇൻ ചെയ്യുക (Please sign in again)" };
    }

    const phone = normalizeMobile(data.deliveryPhone);
    if (!phone) {
      return { ok: false, error: "സാധുവായ 10 അക്ക മൊബൈൽ നമ്പർ നൽകുക (Invalid mobile number)" };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const rpcItems = data.items.map((item) => ({
      product_id: item.productId,
      quantity: item.quantity,
      stitching_required: item.stitchingRequired,
    }));

    const rpcArgs = {
      _customer_id: customerId,
      _items: rpcItems,
      _delivery_name: data.deliveryName,
      _delivery_phone: phone,
      _delivery_panchayath_id: data.deliveryPanchayathId ?? null,
      _delivery_ward_number: data.deliveryWardNumber ?? null,
      _delivery_address: data.deliveryAddress,
      _notes: data.notes ?? null,
      _idempotency_key: data.idempotencyKey ?? null,
    };
    // The generated RPC type marks nullable PostgreSQL parameters as non-null.
    const { data: orderId, error } = await supabaseAdmin.rpc(
      "place_customer_order",
      rpcArgs as never,
    );

    if (error) {
      const msg = error.message ?? "";
      if (msg.includes("INSUFFICIENT_STOCK")) {
        return { ok: false, error: "ചില ഉൽപ്പന്നങ്ങളുടെ സ്റ്റോക്ക് അപര്യാപ്തമാണ് (Insufficient stock)" };
      }
      if (msg.includes("STITCHING_NOT_ELIGIBLE")) {
        return { ok: false, error: "തിരഞ്ഞെടുത്ത ഉൽപ്പന്നത്തിന് തയ്യൽ സൗകര്യം ലഭ്യമല്ല (Stitching not eligible)" };
      }
      if (msg.includes("PRODUCT_UNAVAILABLE")) {
        return { ok: false, error: "ചില ഉൽപ്പന്നങ്ങൾ ലഭ്യമല്ല (Product unavailable)" };
      }
      return { ok: false, error: "ഓർഡർ നൽകാൻ കഴിഞ്ഞില്ല (Could not place order)" };
    }

    const { data: orderRow } = await supabaseAdmin
      .from("orders")
      .select("order_number")
      .eq("id", String(orderId))
      .single();

    return {
      ok: true,
      orderId: String(orderId),
      orderNumber: orderRow?.order_number ?? "",
    };
  });

export const listCustomerOrders = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ ok: boolean; orders: CustomerOrderView[]; error?: string }> => {
    const customerId = await resolveCustomerId();
    if (!customerId) {
      return { ok: false, orders: [], error: "ദയവായി വീണ്ടും സൈൻ ഇൻ ചെയ്യുക (Please sign in again)" };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: orders, error } = await supabaseAdmin
      .from("orders")
      .select(
        "id, order_number, status, payment_status, subtotal, stitching_total, total_amount, delivery_name, delivery_phone, delivery_address, created_at",
      )
      .eq("customer_id", customerId)
      .order("created_at", { ascending: false });

    if (error) return { ok: false, orders: [], error: "ഓർഡറുകൾ ലഭ്യമാക്കാൻ കഴിഞ്ഞില്ല" };

    const orderIds = (orders ?? []).map((o) => o.id);
    const itemsByOrder = new Map<string, CustomerOrderItemView[]>();

    if (orderIds.length > 0) {
      const { data: items } = await supabaseAdmin
        .from("order_items")
        .select(
          "id, order_id, product_name_snapshot, product_image_snapshot, unit_price_snapshot, stitching_price_snapshot, stitching_required, quantity, line_total",
        )
        .in("order_id", orderIds)
        .order("created_at", { ascending: true });

      for (const item of items ?? []) {
        const list = itemsByOrder.get(item.order_id) ?? [];
        list.push({
          id: item.id,
          productName: item.product_name_snapshot,
          productImage: item.product_image_snapshot,
          unitPrice: Number(item.unit_price_snapshot),
          stitchingRequired: Boolean(item.stitching_required),
          stitchingPrice: Number(item.stitching_price_snapshot),
          quantity: item.quantity,
          lineTotal: Number(item.line_total),
        });
        itemsByOrder.set(item.order_id, list);
      }
    }

    return {
      ok: true,
      orders: (orders ?? []).map((o) => ({
        id: o.id,
        orderNumber: o.order_number,
        status: o.status,
        paymentStatus: o.payment_status,
        subtotal: Number(o.subtotal),
        stitchingTotal: Number(o.stitching_total),
        totalAmount: Number(o.total_amount),
        deliveryName: o.delivery_name,
        deliveryPhone: o.delivery_phone,
        deliveryAddress: o.delivery_address,
        createdAt: o.created_at,
        items: itemsByOrder.get(o.id) ?? [],
      })),
    };
  },
);

export const getCustomerOrderById = createServerFn({ method: "GET" })
  .inputValidator((input: { orderId: string }) =>
    z.object({ orderId: z.string().uuid() }).parse(input),
  )
  .handler(
    async ({ data }): Promise<{ ok: boolean; order?: CustomerOrderView; error?: string }> => {
      const customerId = await resolveCustomerId();
      if (!customerId) {
        return { ok: false, error: "ദയവായി വീണ്ടും സൈൻ ഇൻ ചെയ്യുക (Please sign in again)" };
      }

      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: o } = await supabaseAdmin
        .from("orders")
        .select(
          "id, order_number, status, payment_status, subtotal, stitching_total, total_amount, delivery_name, delivery_phone, delivery_address, created_at",
        )
        .eq("id", data.orderId)
        .eq("customer_id", customerId)
        .maybeSingle();

      if (!o) {
        return { ok: false, error: "ഓർഡർ കണ്ടെത്താനായില്ല (Order not found)" };
      }

      const { data: items } = await supabaseAdmin
        .from("order_items")
        .select(
          "id, product_name_snapshot, product_image_snapshot, unit_price_snapshot, stitching_price_snapshot, stitching_required, quantity, line_total",
        )
        .eq("order_id", o.id)
        .order("created_at", { ascending: true });

      return {
        ok: true,
        order: {
          id: o.id,
          orderNumber: o.order_number,
          status: o.status,
          paymentStatus: o.payment_status,
          subtotal: Number(o.subtotal),
          stitchingTotal: Number(o.stitching_total),
          totalAmount: Number(o.total_amount),
          deliveryName: o.delivery_name,
          deliveryPhone: o.delivery_phone,
          deliveryAddress: o.delivery_address,
          createdAt: o.created_at,
          items: (items ?? []).map((item) => ({
            id: item.id,
            productName: item.product_name_snapshot,
            productImage: item.product_image_snapshot,
            unitPrice: Number(item.unit_price_snapshot),
            stitchingRequired: Boolean(item.stitching_required),
            stitchingPrice: Number(item.stitching_price_snapshot),
            quantity: item.quantity,
            lineTotal: Number(item.line_total),
          })),
        },
      };
    },
  );

export const listStaffOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(
    async ({ context }): Promise<{ ok: boolean; orders: CustomerOrderView[]; error?: string }> => {
      const { data: roleRows } = await context.supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", context.userId);
      const roles = (roleRows ?? []).map((r) => r.role as AppRole);
      if (!canManageOrders(roles)) {
        return { ok: false, orders: [], error: "അനുമതിയില്ല (Access denied)" };
      }

      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: orders, error } = await supabaseAdmin
        .from("orders")
        .select(
          "id, order_number, status, payment_status, subtotal, stitching_total, total_amount, delivery_name, delivery_phone, delivery_address, created_at",
        )
        .order("created_at", { ascending: false })
        .limit(200);

      if (error) return { ok: false, orders: [], error: "ഓർഡറുകൾ ലഭ്യമാക്കാൻ കഴിഞ്ഞില്ല" };

      const orderIds = (orders ?? []).map((o) => o.id);
      const itemsByOrder = new Map<string, CustomerOrderItemView[]>();
      if (orderIds.length > 0) {
        const { data: items } = await supabaseAdmin
          .from("order_items")
          .select(
            "id, order_id, product_name_snapshot, product_image_snapshot, unit_price_snapshot, stitching_price_snapshot, stitching_required, quantity, line_total",
          )
          .in("order_id", orderIds)
          .order("created_at", { ascending: true });

        for (const item of items ?? []) {
          const list = itemsByOrder.get(item.order_id) ?? [];
          list.push({
            id: item.id,
            productName: item.product_name_snapshot,
            productImage: item.product_image_snapshot,
            unitPrice: Number(item.unit_price_snapshot),
            stitchingRequired: Boolean(item.stitching_required),
            stitchingPrice: Number(item.stitching_price_snapshot),
            quantity: item.quantity,
            lineTotal: Number(item.line_total),
          });
          itemsByOrder.set(item.order_id, list);
        }
      }

      return {
        ok: true,
        orders: (orders ?? []).map((o) => ({
          id: o.id,
          orderNumber: o.order_number,
          status: o.status,
          paymentStatus: o.payment_status,
          subtotal: Number(o.subtotal),
          stitchingTotal: Number(o.stitching_total),
          totalAmount: Number(o.total_amount),
          deliveryName: o.delivery_name,
          deliveryPhone: o.delivery_phone,
          deliveryAddress: o.delivery_address,
          createdAt: o.created_at,
          items: itemsByOrder.get(o.id) ?? [],
        })),
      };
    },
  );

export const updateStaffOrderStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        orderId: z.string().uuid(),
        status: z.enum(ORDER_STATUSES),
      })
      .parse(input),
  )
  .handler(async ({ context, data }): Promise<{ ok: boolean; error?: string }> => {
    const { data: roleRows } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId);
    const roles = (roleRows ?? []).map((r) => r.role as AppRole);
    if (!canManageOrders(roles)) {
      return { ok: false, error: "അനുമതിയില്ല (Access denied)" };
    }

       const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: updated, error } = await supabaseAdmin
      .from("orders")
      .update({ status: data.status })
      .eq("id", data.orderId)
      .select("id")
      .maybeSingle();

    if (error) return { ok: false, error: "Status മാറ്റാൻ കഴിഞ്ഞില്ല" };
    if (!updated) return { ok: false, error: "ഓർഡർ കണ്ടെത്താനായില്ല (Order not found)" };
    return { ok: true };

  });
