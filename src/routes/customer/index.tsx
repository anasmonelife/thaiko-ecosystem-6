import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, LogOut, Scissors } from "lucide-react";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";

import { ClipboardList, ShoppingBag, ShoppingCart } from "lucide-react";

import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  customerLogout,
  getCustomerSession,
  type CustomerAuthResult,
} from "@/lib/customer-auth.functions";

export const Route = createFileRoute("/customer/")({
  head: () => ({
    meta: [
      { title: "THAIKO – Customer Portal" },
      {
        name: "description",
        content: "Shop curated clothing and book Thaiko stitching services.",
      },
      { property: "og:title", content: "THAIKO – Customer Portal" },
      {
        property: "og:description",
        content: "Your Thaiko fashion store, stitching bookings, and measurements.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CustomerHomeStarter,
});

function CustomerHomeStarter() {
  const navigate = useNavigate();
  const sessionFn = useServerFn(getCustomerSession);
  const logoutFn = useServerFn(customerLogout);

  const [loading, setLoading] = useState(true);
  const [customer, setCustomer] = useState<CustomerAuthResult["customer"]>();

  useEffect(() => {
    let active = true;
    sessionFn()
      .then((res) => {
        if (!active) return;
        if (!res.ok || !res.customer) {
          void navigate({ to: "/customer/login" });
          return;
        }
        setCustomer(res.customer);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sessionFn, navigate]);

  async function handleLogout() {
    await logoutFn();
    toast.success("ലോഗൗട്ട് ചെയ്തു (Signed out)");
    await navigate({ to: "/customer/login" });
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col gap-6 px-4 py-8">
      <header className="flex items-center justify-between border-b pb-4">
        <Brand />
        <Button variant="outline" size="sm" onClick={handleLogout}>
          <LogOut className="mr-2 size-4" />
          ലോഗൗട്ട് (Sign Out)
        </Button>
      </header>

      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle>
            സ്വാഗതം, {customer?.fullName ?? "Customer"}!
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 text-sm text-muted-foreground">
          <p>മൊബൈൽ (Mobile): {customer?.phone}</p>
          <p>വാർഡ് (Ward): {customer?.wardNumber ?? "—"}</p>

          <div className="flex flex-wrap gap-2 pt-3">
  <Button asChild size="sm">
    <Link to="/customer/products">
      <ShoppingBag className="mr-2 size-4" />
      ഉൽപ്പന്നങ്ങൾ (Shop &amp; Products)
    </Link>
  </Button>
 <Button asChild variant="outline" size="sm">
  <Link to="/customer/cart">
    <ShoppingCart className="mr-2 size-4" />
    കാർട്ട് (Cart)
  </Link>
</Button>
<Button asChild variant="outline" size="sm">
  <Link to="/customer/stitching">
    <Scissors className="mr-2 size-4" />
    തയ്യൽ ബുക്കിംഗ് (Stitching Booking)
  </Link>
</Button>
<Button asChild variant="outline" size="sm">
  <Link to="/customer/stitching/bookings">
    <ClipboardList className="mr-2 size-4" />
    തയ്യൽ ബുക്കിംഗുകൾ (Stitching Bookings)
  </Link>
</Button>

    
  </Button>
              <Button asChild variant="outline" size="sm">
    <Link to="/customer/orders">
      <ClipboardList className="mr-2 size-4" />
      എന്റെ ഓർഡറുകൾ (My Orders)
    </Link>
  </Button>

</div>

        </CardContent>
      </Card>
    </main>
  );
}
