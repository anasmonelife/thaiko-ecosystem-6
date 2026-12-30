import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Loader2, Scissors, ShoppingBag } from "lucide-react";

import { Brand } from "@/components/brand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCustomerSession } from "@/lib/customer-auth.functions";
import { pageMeta } from "@/lib/head";
import { getCustomerOrderById, type CustomerOrderView } from "@/lib/orders/order.functions";
import { formatINR } from "@/lib/products/types";

const STATUS_LABELS: Record<string, string> = {
  placed: "ലഭിച്ചു (Placed)",
  confirmed: "സ്ഥിരീകരിച്ചു (Confirmed)",
  in_progress: "തയ്യാറാക്കുന്നു (In Progress)",
  ready: "തയ്യാറായി (Ready)",
  delivered: "വിതരണം ചെയ്തു (Delivered)",
  cancelled: "റദ്ദാക്കി (Cancelled)",
};

export const Route = createFileRoute("/customer/orders/$orderId")({
  head: () => ({
    meta: pageMeta(
      "THAIKO – ഓർഡർ വിശദാംശങ്ങൾ (Order Details)",
      "View items, stitching charges, delivery address, and status for your Thaiko order.",
    ),
  }),
  component: CustomerOrderDetailPage,
});

function CustomerOrderDetailPage() {
  const { orderId } = Route.useParams();
  const navigate = useNavigate();
  const sessionFn = useServerFn(getCustomerSession);
  const getOrderFn = useServerFn(getCustomerOrderById);

  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<CustomerOrderView | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      const session = await sessionFn();
      if (!active) return;
      if (!session.ok || !session.customer) {
        void navigate({ to: "/customer/login" });
        return;
      }

      try {
        const res = await getOrderFn({ data: { orderId } });
        if (!active) return;
        if (!res.ok || !res.order) {
          setError(res.error ?? "ഓർഡർ കണ്ടെത്താനായില്ല (Order not found)");
          setLoading(false);
          return;
        }
        setOrder(res.order);
      } catch {
        if (!active) return;
        setError("ഓർഡർ കണ്ടെത്താനായില്ല (Order not found)");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [orderId, sessionFn, getOrderFn, navigate]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <Brand />
        <Button asChild variant="outline" size="sm">
          <Link to="/customer/orders">
            <ArrowLeft className="mr-2 size-4" />
            എന്റെ ഓർഡറുകൾ (My Orders)
          </Link>
        </Button>
      </header>

      {error || !order ? (
        <Card className="rounded-2xl">
          <CardContent className="space-y-3 py-12 text-center">
            <p className="font-semibold text-foreground">
              {error ?? "ഓർഡർ കണ്ടെത്താനായില്ല (Order not found)"}
            </p>
            <Button asChild variant="outline" size="sm">
              <Link to="/customer/orders">തിരികെ പോകുക (Back to Orders)</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          <Card className="rounded-2xl">
            <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle>ഓർഡർ #{order.orderNumber}</CardTitle>
                <p className="text-xs text-muted-foreground">
                  {new Date(order.createdAt).toLocaleString("en-IN")}
                </p>
              </div>
              <Badge variant={order.status === "cancelled" ? "destructive" : "secondary"}>
                {STATUS_LABELS[order.status] ?? order.status}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-1 text-sm text-muted-foreground">
              <p>
                <span className="font-medium text-foreground">പേര് (Name):</span>{" "}
                {order.deliveryName}
              </p>
              <p>
                <span className="font-medium text-foreground">മൊബൈൽ (Mobile):</span>{" "}
                {order.deliveryPhone}
              </p>
              <p>
                <span className="font-medium text-foreground">വിലാസം (Address):</span>{" "}
                {order.deliveryAddress}
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-2xl">
            <CardHeader>
              <CardTitle className="text-base">
                ഉൽപ്പന്നങ്ങൾ (Order Items)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-start justify-between gap-3 border-b pb-4 last:border-b-0 last:pb-0"
                >
                  <div className="flex items-start gap-3">
                    {item.productImage ? (
                      <img
                        src={item.productImage}
                        alt={item.productName}
                        loading="lazy"
                        width={64}
                        height={64}
                        className="size-16 rounded-xl border object-cover"
                      />
                    ) : (
                      <div className="flex size-16 items-center justify-center rounded-xl border bg-muted">
                        <ShoppingBag className="size-5 text-muted-foreground" />
                      </div>
                    )}
                    <div className="space-y-1">
                      <p className="font-semibold text-foreground">{item.productName}</p>
                      <p className="text-xs text-muted-foreground">
                        വില (Unit price): {formatINR(item.unitPrice)} × {item.quantity}
                      </p>
                      {item.stitchingRequired ? (
                        <p className="flex items-center gap-1 text-xs text-foreground">
                          <Scissors className="size-3" />
                          സ്റ്റിച്ചിങ് (Stitching): {formatINR(item.stitchingPrice)} × {item.quantity}
                        </p>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          സ്റ്റിച്ചിങ് ഇല്ല (Product only)
                        </p>
                      )}
                    </div>
                  </div>
                  <p className="font-semibold text-foreground">
                    {formatINR(item.lineTotal)}
                  </p>
                </div>
              ))}

              <div className="space-y-1.5 border-t pt-4 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>ഉൽപ്പന്ന തുക (Subtotal)</span>
                  <span>{formatINR(order.subtotal)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>സ്റ്റിച്ചിങ് നിരക്ക് (Stitching Total)</span>
                  <span>{formatINR(order.stitchingTotal)}</span>
                </div>
                <div className="flex justify-between pt-1 text-base font-bold text-foreground">
                  <span>ആകെ തുക (Total Amount)</span>
                  <span>{formatINR(order.totalAmount)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </main>
  );
}
