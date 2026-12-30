import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { canManageOrders, type AppRole } from "@/lib/roles";

export const ORDER_STATUSES = [
  "placed",
  "confirmed",
  "in_progress",
  "ready",
  "delivered",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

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
    const { error } = await supabaseAdmin
      .from("orders")
      .update({ status: data.status })
      .eq("id", data.orderId);

    if (error) return { ok: false, error: "Status മാറ്റാൻ കഴിഞ്ഞില്ല" };
    return { ok: true };
  });
