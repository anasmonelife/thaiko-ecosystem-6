import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ClipboardList,
  Loader2,
  LogOut,
  Scissors,
  ShoppingBag, 
  ShoppingCart,
  User,
  Ruler,
} from "lucide-react";
import { toast } from "sonner";

import { StorefrontShell } from "@/components/customer/storefront-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  customerLogout,
  getCustomerSession,
  type CustomerAuthResult,
} from "@/lib/customer-auth.functions";

export const Route = createFileRoute("/customer/account")({
  head: () => ({
    meta: [
      { title: "My Account – THAIKO" },
      {
        name: "description",
        content: "Manage your Thaiko orders, stitching bookings, and account.",
      },
      { property: "og:title", content: "My Account – THAIKO" },
      {
        property: "og:description",
        content: "Access your Thaiko orders and custom stitching bookings.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CustomerAccountPage,
});

function CustomerAccountPage() {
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

  return (
    <StorefrontShell>
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        {loading ? (
          <div className="flex min-h-[280px] items-center justify-center">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight">
                  സ്വാഗതം, {customer?.fullName ?? "Customer"}!
                </h1>
                <p className="text-sm text-muted-foreground">
                  എന്റെ അക്കൗണ്ട് (My Account)
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                <LogOut className="mr-2 size-4" />
                ലോഗൗട്ട് (Sign Out)
              </Button>
            </div>


<Link to="/customer/measurements" className="block">
  <Card className="h-full rounded-2xl transition-colors hover:border-primary">
    <CardContent className="flex items-center gap-3 p-5">
      <Ruler className="size-6 text-primary" />
      <div>
        <p className="font-semibold">എന്റെ അളവുകൾ (My Measurements)</p>
        <p className="text-xs text-muted-foreground">
          View your saved tailoring measurements
        </p>
      </div>
    </CardContent>
  </Card>
</Link>

<Link to="/customer/profile" className="block">
  <Card className="h-full rounded-2xl transition-colors hover:border-primary">
    <CardContent className="flex items-center gap-3 p-5">
      <User className="size-6 text-primary" />
      <div>
        <p className="font-semibold">പ്രൊഫൈൽ (Edit Profile)</p>
        <p className="text-xs text-muted-foreground">
          Update your name and delivery location
        </p>
      </div>
    </CardContent>
  </Card>
</Link>

            
            <Card className="rounded-2xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <User className="size-5 text-primary" />
                  പ്രൊഫൈൽ വിവരങ്ങൾ (Profile Details)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-sm text-muted-foreground">
                <p>പേര് (Name): {customer?.fullName}</p>
                <p>മൊബൈൽ (Mobile): {customer?.phone}</p>
                <p>വാർഡ് (Ward): {customer?.wardNumber ?? "—"}</p>
              </CardContent>
            </Card>

            <div className="grid gap-4 sm:grid-cols-2">
              <Link to="/customer/orders" className="block">
                <Card className="h-full rounded-2xl transition-colors hover:border-primary">
                  <CardContent className="flex items-center gap-3 p-5">
                    <ClipboardList className="size-6 text-primary" />
                    <div>
                      <p className="font-semibold">എന്റെ ഓർഡറുകൾ (My Orders)</p>
                      <p className="text-xs text-muted-foreground">
                        Track your product orders
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link to="/customer/stitching/bookings" className="block">
                <Card className="h-full rounded-2xl transition-colors hover:border-primary">
                  <CardContent className="flex items-center gap-3 p-5">
                    <Scissors className="size-6 text-primary" />
                    <div>
                      <p className="font-semibold">
                        തയ്യൽ ബുക്കിംഗുകൾ (Stitching Bookings)
                      </p>
                      <p className="text-xs text-muted-foreground">
                        View your stitching status
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link to="/customer/products" className="block">
                <Card className="h-full rounded-2xl transition-colors hover:border-primary">
                  <CardContent className="flex items-center gap-3 p-5">
                    <ShoppingBag className="size-6 text-primary" />
                    <div>
                      <p className="font-semibold">ഷോപ്പ് (Shop Products)</p>
                      <p className="text-xs text-muted-foreground">
                        Browse outfits and fabrics
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link to="/customer/cart" className="block">
                <Card className="h-full rounded-2xl transition-colors hover:border-primary">
                  <CardContent className="flex items-center gap-3 p-5">
                    <ShoppingCart className="size-6 text-primary" />
                    <div>
                      <p className="font-semibold">കാർട്ട് (Shopping Cart)</p>
                      <p className="text-xs text-muted-foreground">
                        Review items and checkout
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </div>
          </>
        )}
      </div>
    </StorefrontShell>
  );
}
