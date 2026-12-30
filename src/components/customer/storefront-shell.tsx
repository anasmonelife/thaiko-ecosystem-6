import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Menu,
  Scissors,
  ShoppingBag,
  ShoppingCart,
  User,
  LogOut,
} from "lucide-react";
import { toast } from "sonner";

import { Brand } from "@/components/brand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { countCartItems, loadCart } from "@/lib/cart/store";
import {
  customerLogout,
  getCustomerSession,
  type CustomerAuthResult,
} from "@/lib/customer-auth.functions";

export type CustomerSessionUser = NonNullable<CustomerAuthResult["customer"]>;

interface StorefrontShellProps {
  children: ReactNode;
  cartCountOverride?: number;
}

export function StorefrontShell({
  children,
  cartCountOverride,
}: StorefrontShellProps) {
  const navigate = useNavigate();
  const sessionFn = useServerFn(getCustomerSession);
  const logoutFn = useServerFn(customerLogout);

  const [customer, setCustomer] = useState<CustomerSessionUser | null>(null);
  const [cartCount, setCartCount] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setCartCount(countCartItems(loadCart()));
    const onStorage = () => setCartCount(countCartItems(loadCart()));
    window.addEventListener("storage", onStorage);
    window.addEventListener("thk-cart-updated", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("thk-cart-updated", onStorage);
    };
  }, []);

  useEffect(() => {
    let active = true;
    sessionFn()
      .then((res) => {
        if (!active) return;
        setCustomer(res.ok && res.customer ? res.customer : null);
      })
      .catch(() => {
        if (active) setCustomer(null);
      });
    return () => {
      active = false;
    };
  }, [sessionFn]);

  const displayedCartCount =
    typeof cartCountOverride === "number" ? cartCountOverride : cartCount;

  async function handleLogout() {
    await logoutFn();
    setCustomer(null);
    setMenuOpen(false);
    toast.success("ലോഗൗട്ട് ചെയ്തു (Signed out)");
    await navigate({ to: "/customer" });
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <Link to="/customer" className="flex items-center gap-2">
            <Brand className="h-9 sm:h-10" />
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            <Button asChild variant="ghost" size="sm">
              <Link to="/customer">ഹോം (Home)</Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to="/customer/products">
                <ShoppingBag className="mr-1.5 size-4" />
                ഷോപ്പ് (Shop)
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to="/customer/products" search={{ stitching: "yes" }}>
                <Scissors className="mr-1.5 size-4" />
                ഷോപ്പ് &amp; സ്റ്റിച്ച് (Shop &amp; Stitch)
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to="/customer/stitching">തയ്യൽ ബുക്കിംഗ് (Stitching)</Link>
            </Button>
          </nav>

          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to="/customer/cart" aria-label="Cart">
                <ShoppingCart className="size-4 sm:mr-1.5" />
                <span className="hidden sm:inline">കാർട്ട് (Cart)</span>
                {displayedCartCount > 0 ? (
                  <Badge variant="default" className="ml-1.5 px-1.5 py-0 text-xs">
                    {displayedCartCount}
                  </Badge>
                ) : null}
              </Link>
            </Button>

            {customer ? (
              <Button asChild size="sm" className="hidden sm:inline-flex">
                <Link to="/customer/account">
                  <User className="mr-1.5 size-4" />
                  എന്റെ അക്കൗണ്ട് (My Account)
                </Link>
              </Button>
            ) : (
              <Button asChild size="sm" className="hidden sm:inline-flex">
                <Link to="/customer/login">ലോഗിൻ (Login)</Link>
              </Button>
            )}

            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="md:hidden"
                  aria-label="Open menu"
                >
                  <Menu className="size-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-72">
                <SheetHeader>
                  <SheetTitle>THAIKO</SheetTitle>
                </SheetHeader>
                <div className="mt-6 flex flex-col gap-2">
                  <Button
                    asChild
                    variant="ghost"
                    className="justify-start"
                    onClick={() => setMenuOpen(false)}
                  >
                    <Link to="/customer">ഹോം (Home)</Link>
                  </Button>
                  <Button
                    asChild
                    variant="ghost"
                    className="justify-start"
                    onClick={() => setMenuOpen(false)}
                  >
                    <Link to="/customer/products">ഷോപ്പ് (Shop)</Link>
                  </Button>
                  <Button
                    asChild
                    variant="ghost"
                    className="justify-start"
                    onClick={() => setMenuOpen(false)}
                  >
                    <Link to="/customer/products" search={{ stitching: "yes" }}>
                      ഷോപ്പ് &amp; സ്റ്റിച്ച് (Shop &amp; Stitch)
                    </Link>
                  </Button>
                  <Button
                    asChild
                    variant="ghost"
                    className="justify-start"
                    onClick={() => setMenuOpen(false)}
                  >
                    <Link to="/customer/stitching">തയ്യൽ ബുക്കിംഗ് (Stitching)</Link>
                  </Button>
                  <Button
                    asChild
                    variant="ghost"
                    className="justify-start"
                    onClick={() => setMenuOpen(false)}
                  >
                    <Link to="/customer/cart">കാർട്ട് (Cart) ({displayedCartCount})</Link>
                  </Button>

                  <div className="my-2 border-t border-border" />

                  {customer ? (
                    <>
                      <Button
                        asChild
                        variant="outline"
                        className="justify-start"
                        onClick={() => setMenuOpen(false)}
                      >
                        <Link to="/customer/account">
                          <User className="mr-2 size-4" />
                          എന്റെ അക്കൗണ്ട് (My Account)
                        </Link>
                      </Button>
                      <Button
                        asChild
                        variant="ghost"
                        className="justify-start"
                        onClick={() => setMenuOpen(false)}
                      >
                        <Link to="/customer/orders">ഓർഡറുകൾ (My Orders)</Link>
                      </Button>
                      <Button
                        variant="ghost"
                        className="justify-start text-destructive"
                        onClick={handleLogout}
                      >
                        <LogOut className="mr-2 size-4" />
                        ലോഗൗട്ട് (Sign Out)
                      </Button>
                    </>
                  ) : (
                    <Button asChild onClick={() => setMenuOpen(false)}>
                      <Link to="/customer/login">ലോഗിൻ / സൈൻ അപ്പ് (Login)</Link>
                    </Button>
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-border bg-muted/40">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 text-sm sm:grid-cols-3">
          <div className="space-y-2">
            <Brand className="h-9" />
            <p className="text-muted-foreground">
              തയ്യൽ നിങ്ങളുടെ വീട്ടുപടിക്കൽ (Tailor on your door steps).
            </p>
          </div>

          <div className="space-y-2">
            <p className="font-semibold">ഷോപ്പ് (Shop)</p>
            <ul className="space-y-1 text-muted-foreground">
              <li>
                <Link to="/customer/products" className="hover:text-foreground">
                  എല്ലാ ഉൽപ്പന്നങ്ങളും (All Products)
                </Link>
              </li>
              <li>
                <Link
                  to="/customer/products"
                  search={{ stitching: "yes" }}
                  className="hover:text-foreground"
                >
                  ഷോപ്പ് &amp; സ്റ്റിച്ച് (Shop &amp; Stitch)
                </Link>
              </li>
              <li>
                <Link to="/customer/stitching" className="hover:text-foreground">
                  തുണി തയ്പ്പിക്കുക (Stitch Your Own Fabric)
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <p className="font-semibold">അക്കൗണ്ട് (Account)</p>
            <ul className="space-y-1 text-muted-foreground">
              <li>
                <Link to="/customer/account" className="hover:text-foreground">
                  എന്റെ അക്കൗണ്ട് (My Account)
                </Link>
              </li>
              <li>
                <Link to="/customer/orders" className="hover:text-foreground">
                  എന്റെ ഓർഡറുകൾ (My Orders)
                </Link>
              </li>
              <li>
                <Link
                  to="/customer/stitching/bookings"
                  className="hover:text-foreground"
                >
                  തയ്യൽ ബുക്കിംഗുകൾ (Stitching Bookings)
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-border py-4 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} THAIKO. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
