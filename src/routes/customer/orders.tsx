import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ClipboardList, Loader2, Scissors, ShoppingBag } from "lucide-react";
import { toast } from "sonner";

import { Brand } from "@/components/brand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCustomerSession } from "@/lib/customer-auth.functions";
import { pageMeta } from "@/lib/head";
import { listCustomerOrders, type CustomerOrderView } from "@/lib/orders/order.functions";
import { formatINR } from "@/lib/products/types";

const STATUS_LABELS: Record<string, string> = {
  placed: "ലഭിച്ചു (Placed)", 
  confirmed: "സ്ഥിരീകരിച്ചു (Confirmed)",
  processing: "തയ്യാറാക്കുന്നു (Processing)",

  ready: "തയ്യാറായി (Ready)",
  delivered: "വിതരണം ചെയ്തു (Delivered)",
  cancelled: "റദ്ദാക്കി (Cancelled)",
};

export const Route = createFileRoute("/customer/orders")({
  head: () => ({
    meta: pageMeta(
      "THAIKO – എന്റെ ഓർഡറുകൾ (My Orders)",
      "View your Thaiko order history, status, and stitching details.",
    ),
  }),
  component: CustomerOrdersPage,
});

function CustomerOrdersPage() {
  const navigate = useNavigate();
  const sessionFn = useServerFn(getCustomerSession);
  const listOrdersFn = useServerFn(listCustomerOrders);

  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<CustomerOrderView[]>([]);

  useEffect(() => {
    let active = true;
    async function load() {
      const session = await sessionFn();
      if (!active) return;
      if (!session.ok || !session.customer) {
        void navigate({ to: "/customer/login" });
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
  }, [sessionFn, listOrdersFn, navigate]);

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
          <Link to="/customer">
            <ArrowLeft className="mr-2 size-4" />
            ഡാഷ്ബോർഡ് (Dashboard)
          </Link>
        </Button>
      </header>

      <section className="space-y-1">
        <h1 className="text-2xl font-bold text-foreground">
          എന്റെ ഓർഡറുകൾ (My Orders)
        </h1>
        <p className="text-sm text-muted-foreground">
          നിങ്ങളുടെ എല്ലാ ഓർഡറുകളും അവയുടെ നിലവിലെ അവസ്ഥയും ഇവിടെ കാണാം.
        </p>
      </section>

      {orders.length === 0 ? (
        <Card className="rounded-2xl">
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <ClipboardList className="size-10 text-muted-foreground" />
            <p className="font-semibold text-foreground">
              ഇതുവരെ ഓർഡറുകൾ ഇല്ല (No orders yet)
            </p>
            <p className="text-sm text-muted-foreground">
              ഉൽപ്പന്നങ്ങൾ തിരഞ്ഞെടുത്ത് നിങ്ങളുടെ ആദ്യ ഓർഡർ നൽകൂ.
            </p>
            <Button asChild className="mt-2">
              <Link to="/customer/products">
                <ShoppingBag className="mr-2 size-4" />
                ഉൽപ്പന്നങ്ങൾ കാണുക (Browse Products)
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const hasStitching = order.items.some((item) => item.stitchingRequired);
            const dateLabel = new Date(order.createdAt).toLocaleDateString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            });

            return (
              <Card key={order.id} className="rounded-2xl">
                <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
                  <div>
                    <CardTitle className="text-base font-semibold">
                      #{order.orderNumber}
                    </CardTitle>
                    <p className="text-xs text-muted-foreground">{dateLabel}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant={order.status === "cancelled" ? "destructive" : "secondary"}>
                      {STATUS_LABELS[order.status] ?? order.status}
                    </Badge>
                    <Badge variant="outline" className="gap-1">
                      {hasStitching ? (
                        <>
                          <Scissors className="size-3" />
                          സ്റ്റിച്ചിങ് ഉൾപ്പെടുന്നു (With Stitching)
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="size-3" />
                          ഉൽപ്പന്നം മാത്രം (Product Only)
                        </>
                      )}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-0">
                  <div className="space-y-0.5 text-sm">
                    <p className="text-muted-foreground">
                      ഇനങ്ങൾ (Items): {order.items.length}
                    </p>
                    <p className="font-semibold text-foreground">
                      ആകെ തുക (Total): {formatINR(order.totalAmount)}
                    </p>
                  </div>
                  <Button asChild size="sm" variant="outline">
                    <Link
                      to="/customer/orders/$orderId"
                      params={{ orderId: order.id }}
                    >
                      വിശദാംശങ്ങൾ (View Details)
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </main>
  );
}
