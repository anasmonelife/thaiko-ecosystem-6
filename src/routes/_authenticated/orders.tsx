import { useEffect, useState } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ClipboardList, Loader2, Scissors } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge"; 
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { pageMeta } from "@/lib/head";
import {
  listStaffOrders,
  ORDER_STATUSES,
  updateStaffOrderStatus,
  type CustomerOrderView,
  type OrderStatus,
} from "@/lib/orders/order.functions";
import { formatINR } from "@/lib/products/types";
import { canManageOrders } from "@/lib/roles";

const STATUS_LABELS: Record<OrderStatus, string> = {
  placed: "ലഭിച്ചു (Placed)",
  confirmed: "സ്ഥിരീകരിച്ചു (Confirmed)",
   processing: "തയ്യാറാക്കുന്നു (Processing)",

  ready: "തയ്യാറായി (Ready)",
  delivered: "വിതരണം ചെയ്തു (Delivered)",
  cancelled: "റദ്ദാക്കി (Cancelled)",
};

export const Route = createFileRoute("/_authenticated/orders")({
  beforeLoad: ({ context }) => {
    if (!canManageOrders(context.me.roles)) {
      throw redirect({ to: "/dashboard" });
    }
  },
  head: () => ({
    meta: pageMeta(
      "THAIKO – ഓർഡറുകൾ (Orders)",
      "Manage customer orders, stitching selections, and order statuses.",
    ),
  }),
  component: StaffOrdersPage,
});

function StaffOrdersPage() {
  const { me } = Route.useRouteContext();
  const listOrdersFn = useServerFn(listStaffOrders);
  const updateStatusFn = useServerFn(updateStaffOrderStatus);

  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<CustomerOrderView[]>([]);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const allowed = canManageOrders(me.roles);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!allowed) {
        setLoading(false);
        return;
      }
      const res = await listOrdersFn();
      if (!active) return;
      if (!res.ok) {
        toast.error(res.error ?? "ഓർഡറുകൾ ലഭ്യമാക്കാൻ കഴിഞ്ഞില്ല (Could not load orders)");
        setLoading(false);
        return;
      }
      setOrders(res.orders);
      setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, [allowed, listOrdersFn]);

  async function handleStatusChange(orderId: string, status: OrderStatus) {
    setUpdatingId(orderId);
    try {
      const res = await updateStatusFn({ data: { orderId, status } });
      if (!res.ok) {
        toast.error(res.error ?? "Status മാറ്റാൻ കഴിഞ്ഞില്ല (Update failed)");
        return;
      }
      setOrders((prev) =>
        prev.map((order) => (order.id === orderId ? { ...order, status } : order)),
      );
      toast.success("ഓർഡർ സ്റ്റാറ്റസ് മാറ്റി (Order status updated)");
    } catch {
      toast.error("Status മാറ്റാൻ കഴിഞ്ഞില്ല (Update failed)");
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="ഓർഡറുകൾ (Orders)"
        subtitle="കസ്റ്റമർ ഓർഡറുകളും സ്റ്റിച്ചിങ് വിവരങ്ങളും ഇവിടെ നിയന്ത്രിക്കാം."
      />

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : orders.length === 0 ? (
        <Card className="rounded-2xl">
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <ClipboardList className="size-10 text-muted-foreground" />
            <p className="font-semibold text-foreground">
              ഓർഡറുകൾ ഒന്നും ലഭ്യമല്ല (No orders yet)
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const hasStitching = order.items.some((item) => item.stitchingRequired);
            return (
              <Card key={order.id} className="rounded-2xl">
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-base">#{order.orderNumber}</CardTitle>
                      <Badge variant="outline">
                        {new Date(order.createdAt).toLocaleDateString("en-IN")}
                      </Badge>
                      {hasStitching ? (
                        <Badge variant="secondary" className="gap-1">
                          <Scissors className="size-3" />
                          സ്റ്റിച്ചിങ് (Stitching)
                        </Badge>
                      ) : null}
                    </div>
                    <p className="text-sm text-foreground">
                      {order.deliveryName} · {order.deliveryPhone}
                    </p>
                    <p className="text-xs text-muted-foreground">{order.deliveryAddress}</p>
                  </div>

                  <div className="w-full sm:w-56">
                    <Select
                      value={order.status}
                      disabled={updatingId === order.id}
                      onValueChange={(value) =>
                        void handleStatusChange(order.id, value as OrderStatus)
                      }
                    >
                      <SelectTrigger aria-label="Order status">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ORDER_STATUSES.map((status) => (
                          <SelectItem key={status} value={status}>
                            {STATUS_LABELS[status]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3 border-t pt-4">
                  <div className="space-y-1.5 text-sm">
                    {order.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2"
                      >
                        <span className="text-foreground">
                          {item.productName} × {item.quantity}
                          {item.stitchingRequired
                            ? ` (+ സ്റ്റിച്ചിങ് ${formatINR(item.stitchingPrice)})`
                            : ""}
                        </span>
                        <span className="font-medium text-foreground">
                          {formatINR(item.lineTotal)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm font-bold text-foreground">
                    <span>ആകെ തുക (Total)</span>
                    <span>{formatINR(order.totalAmount)}</span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
