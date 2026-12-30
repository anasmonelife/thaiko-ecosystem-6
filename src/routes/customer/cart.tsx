import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  ArrowLeft,
  Loader2,
  Scissors,
  ShoppingBag,
  Trash2,
} from "lucide-react"; 
import { toast } from "sonner";

import { Brand } from "@/components/brand";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  validateCustomerCart,
  type ValidatedCartResult,
} from "@/lib/cart/cart.functions";
import {
  loadCart,
  loadCheckoutIdempotencyKey,
  clearCart,
  clearCheckoutIdempotencyKey,
  getOrCreateCheckoutIdempotencyKey,
  removeFromCart,
  saveCheckoutIdempotencyKey,
  saveCart,
  toggleCartStitching,
  updateCartQuantity,
  type CartItem,
} from "@/lib/cart/store";
import { getCustomerSession } from "@/lib/customer-auth.functions";
import { placeCustomerOrder } from "@/lib/orders/order.functions";
import { formatINR } from "@/lib/products/types";

export const Route = createFileRoute("/customer/cart")({
  head: () => ({
    meta: [
      { title: "THAIKO – കാർട്ട് (Shopping Cart)" },
      {
        name: "description",
        content: "Review selected Thaiko products, stitching options, and totals.",
      },
      { property: "og:title", content: "THAIKO – Shopping Cart" },
      {
        property: "og:description",
        content: "Verified prices, stock availability, and stitching charges.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CustomerCartPage,
});

function CustomerCartPage() {
  const navigate = useNavigate();
  const sessionFn = useServerFn(getCustomerSession);
  const validateFn = useServerFn(validateCustomerCart);
  const placeOrderFn = useServerFn(placeCustomerOrder);

  const [loading, setLoading] = useState(true);
  const [validating, setValidating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [items, setItems] = useState<CartItem[]>([]);
  const [validation, setValidation] = useState<ValidatedCartResult | null>(null);
  const [readyForCheckout, setReadyForCheckout] = useState(false);
  const [deliveryName, setDeliveryName] = useState("");
  const [deliveryPhone, setDeliveryPhone] = useState("");
  const [deliveryPanchayathId, setDeliveryPanchayathId] = useState<string | null>(null);
  const [deliveryWardNumber, setDeliveryWardNumber] = useState<number | null>(null);
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [notes, setNotes] = useState("");
  const idempotencyKeyRef = useRef<string | null>(null);
  const submissionLockRef = useRef(false);

  const runValidation = useCallback(
    async (cartItems: CartItem[]) => {
      setValidating(true);
      setReadyForCheckout(false);
      try {
        const res = await validateFn({ data: { items: cartItems } });
        if (!res.ok) {
          toast.error(res.error ?? "പരിശോധന പരാജയപ്പെട്ടു (Validation failed)");
          void navigate({ to: "/customer/login" });
          return;
        }
        setValidation(res);
      } catch {
        toast.error("വിലയും സ്റ്റോക്കും പരിശോധിക്കാനായില്ല (Could not verify cart)");
      } finally {
        setValidating(false);
      }
    },
    [validateFn, navigate],
  );

  useEffect(() => {
    let active = true;
    async function init() {
      const session = await sessionFn();
      if (!active) return;
      if (!session.ok || !session.customer) {
        void navigate({ to: "/customer/login" });
        return;
      }
      setDeliveryName(session.customer.fullName);
      setDeliveryPhone(session.customer.phone);
      setDeliveryPanchayathId(session.customer.panchayathId);
      setDeliveryWardNumber(session.customer.wardNumber);
      idempotencyKeyRef.current = loadCheckoutIdempotencyKey();
      const stored = loadCart();
      setItems(stored);
      setLoading(false);
      if (stored.length > 0) {
        await runValidation(stored);
      } else {
        setValidation({
          ok: true,
          lines: [],
          productSubtotal: 0,
          stitchingTotal: 0,
          grandTotal: 0,
          hasIssues: false,
        });
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [sessionFn, navigate, runValidation]);

  function applyCartChange(next: CartItem[]) {
    idempotencyKeyRef.current = null;
    clearCheckoutIdempotencyKey();
    saveCart(next);
    setItems(next);
    void runValidation(next);
  }

  async function handlePrepareCheckout() {
    if (items.length === 0) return;
    setReadyForCheckout(false);
    setValidating(true);
    try {
      const res = await validateFn({ data: { items } });
      if (!res.ok) {
        toast.error(res.error ?? "സെഷൻ കാലഹരണപ്പെട്ടു");
        void navigate({ to: "/customer/login" });
        return;
      }
      setValidation(res);
      if (res.hasIssues) {
        toast.error("ചില ഉൽപ്പന്നങ്ങളിൽ മാറ്റം ആവശ്യമാണ് (Please review cart warnings)");
        return;
      }
      setReadyForCheckout(true);
      toast.success("വിലയും സ്റ്റോക്കും സ്ഥിരീകരിച്ചു (Cart verified for checkout)");
    } catch {
      toast.error("വിലയും സ്റ്റോക്കും പരിശോധിക്കാനായില്ല (Could not verify cart)");
    } finally {
      setValidating(false);
    }
  }

  async function handlePlaceOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      submissionLockRef.current ||
      items.length === 0 ||
      !readyForCheckout ||
      validation?.hasIssues
    ) {
      return;
    }

    submissionLockRef.current = true;
    setSubmitting(true);
    const idempotencyKey = getOrCreateCheckoutIdempotencyKey(idempotencyKeyRef.current);
    idempotencyKeyRef.current = idempotencyKey;
    saveCheckoutIdempotencyKey(idempotencyKey);

    try {
      const trimmedNotes = notes.trim();
      const result = await placeOrderFn({
        data: {
          items: items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            stitchingRequired: item.stitchingRequired,
          })),
          deliveryName: deliveryName.trim(),
          deliveryPhone: deliveryPhone.trim(),
          deliveryPanchayathId,
          deliveryWardNumber,
          deliveryAddress: deliveryAddress.trim(),
          ...(trimmedNotes ? { notes: trimmedNotes } : {}),
          idempotencyKey,
        },
      });

      if (!result.ok || !result.orderId) {
        toast.error(result.error ?? "ഓർഡർ നൽകാൻ കഴിഞ്ഞില്ല (Could not place order)");
        return;
      }

      clearCart();
      clearCheckoutIdempotencyKey();
      idempotencyKeyRef.current = null;
      setItems([]);
      toast.success(`ഓർഡർ നൽകി (${result.orderNumber || "Order placed"})`);
            await navigate({
        to: "/customer/orders/$orderId",
        params: { orderId: result.orderId },
      });

    } catch {
      toast.error("ഓർഡർ നൽകുന്നതിനിടെ പിശക് (Order submission failed). Please retry safely.");
    } finally {
      submissionLockRef.current = false;
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </main>
    );
  }

  const lines = validation?.lines ?? [];

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col gap-6 px-4 py-6">
      <header className="flex items-center justify-between border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <Button asChild variant="ghost" size="icon" aria-label="Back to Products">
            <Link to="/customer/products">
              <ArrowLeft className="size-5" />
            </Link>
          </Button>
          <Brand />
        </div>

        <Button asChild variant="outline" size="sm">
          <Link to="/customer/products">കൂടുതൽ കാണുക (Continue Shopping)</Link>
        </Button>
      </header>

      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          കാർട്ട് (Shopping Cart)
        </h1>
        <p className="text-sm text-muted-foreground">
          വിലകളും സ്റ്റോക്കും തയ്യൽ ചാർജുകളും സെർവറിൽ നേരിട്ട് പരിശോധിക്കുന്നു.
        </p>
      </div>

      {items.length === 0 ? (
        <Card className="rounded-2xl">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <ShoppingBag className="size-10 text-muted-foreground" />
            <p className="font-medium text-foreground">
              കാർട്ട് ശൂന്യമാണ് (Your cart is empty)
            </p>
            <Button asChild size="sm">
              <Link to="/customer/products">
                ഉൽപ്പന്നങ്ങൾ കാണുക (Browse Products)
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <section className="space-y-3 lg:col-span-2">
                        {lines.map((line, index) => {
              const sourceItem = items.find(
                (item) =>
                  item.productId === line.productId &&
                  item.stitchingRequired === line.stitchingRequired,
              );
              if (!sourceItem) return null;


              return (
                <Card
                  key={`${line.productId}-${sourceItem.stitchingRequired ? "s" : "p"}`}
                  className="rounded-2xl"
                >
                  <CardContent className="flex gap-4 p-4">
                    <div className="size-20 shrink-0 overflow-hidden rounded-xl bg-muted">
                      {line.image ? (
                        <img
                          src={line.image}
                          alt={line.nameMl || line.nameEn}
                          className="size-full object-cover"
                        />
                      ) : (
                        <div className="flex size-full items-center justify-center text-muted-foreground">
                          <ShoppingBag className="size-6" />
                        </div>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-medium text-foreground">
                            {line.nameMl || line.nameEn}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {line.nameEn}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 text-muted-foreground hover:text-destructive"
                          aria-label="Remove item"
                          onClick={() =>
                            applyCartChange(
                              removeFromCart(
                                items,
                                sourceItem.productId,
                                sourceItem.stitchingRequired,
                              ),
                            )
                          }
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>

                      {line.reason ? (
                        <p className="flex items-center gap-1.5 text-xs font-medium text-destructive">
                          <AlertTriangle className="size-3.5" />
                          {line.reason}
                        </p>
                      ) : null}

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="icon"
                            className="size-7"
                            disabled={validating}
                            onClick={() =>
                              applyCartChange(
                                updateCartQuantity(
                                  items,
                                  sourceItem.productId,
                                  sourceItem.stitchingRequired,
                                  sourceItem.quantity - 1,
                                ),
                              )
                            }
                          >
                            −
                          </Button>
                          <span className="min-w-6 text-center text-sm font-medium">
                            {sourceItem.quantity}
                          </span>
                          <Button
                            variant="outline"
                            size="icon"
                            className="size-7"
                            disabled={
                              validating ||
                              !line.available ||
                              sourceItem.quantity >= line.stockQty
                            }
                            onClick={() =>
                              applyCartChange(
                                updateCartQuantity(
                                  items,
                                  sourceItem.productId,
                                  sourceItem.stitchingRequired,
                                  sourceItem.quantity + 1,
                                ),
                              )
                            }
                          >
                            +
                          </Button>
                        </div>

                        <div className="text-right">
                          <p className="text-sm font-semibold text-foreground">
                            {formatINR(line.lineTotal)}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {formatINR(line.unitPrice)} × {sourceItem.quantity}
                            {line.stitchingRequired
                              ? ` + തയ്യൽ ${formatINR(line.stitchingLineTotal)}`
                              : ""}
                          </p>
                        </div>
                      </div>

                      {line.stitchingEligible ? (
                        <div className="flex items-center gap-2 pt-1">
                          <Checkbox
                            id={`cart-stitch-${index}`}
                            checked={sourceItem.stitchingRequired}
                            disabled={validating}
                            onCheckedChange={(checked) =>
                              applyCartChange(
                                toggleCartStitching(
                                  items,
                                  sourceItem.productId,
                                  sourceItem.stitchingRequired,
                                  checked === true,
                                ),
                              )
                            }
                          />
                          <Label
                            htmlFor={`cart-stitch-${index}`}
                            className="flex items-center gap-1 text-xs font-normal text-muted-foreground"
                          >
                            <Scissors className="size-3.5" />
                            തയ്യൽ ചേർക്കുക (+{formatINR(line.stitchingPrice)} / എണ്ണം)
                          </Label>
                        </div>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </section>

          <aside>
            <Card className="rounded-2xl">
              <CardHeader>
                <CardTitle className="text-base">
                  ഓർഡർ സംഗ്രഹം (Order Summary)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    ഉൽപ്പന്നങ്ങളുടെ തുക (Products)
                  </span>
                  <span className="font-medium">
                    {formatINR(validation?.productSubtotal ?? 0)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    തയ്യൽ ചാർജ് (Stitching)
                  </span>
                  <span className="font-medium">
                    {formatINR(validation?.stitchingTotal ?? 0)}
                  </span>
                </div>
                <Separator />
                <div className="flex justify-between text-base font-semibold">
                  <span>ആകെ (Total)</span>
                  <span>{formatINR(validation?.grandTotal ?? 0)}</span>
                </div>

                {validation?.hasIssues ? (
                  <Alert variant="destructive">
                    <AlertTriangle className="size-4" />
                    <AlertTitle>ശ്രദ്ധിക്കുക (Attention)</AlertTitle>
                    <AlertDescription>
                      ചില ഉൽപ്പന്നങ്ങളുടെ സ്റ്റോക്കോ ലഭ്യതയോ മാറിയിട്ടുണ്ട്. ദയവായി തിരുത്തുക.
                    </AlertDescription>
                  </Alert>
                ) : null}

                {readyForCheckout && !validation?.hasIssues ? (
                  <form id="checkout-form" onSubmit={handlePlaceOrder} className="space-y-3 pt-2">
                    <p className="text-xs text-muted-foreground">
                      ഓർഡർ സമർപ്പിക്കുന്നതിന് മുമ്പ് ഡെലിവറി വിവരങ്ങൾ പരിശോധിക്കുക (Confirm delivery details before placing your order).
                    </p>
                    <div className="space-y-1.5">
                      <Label htmlFor="delivery-name">പേര് (Full Name)</Label>
                      <Input
                        id="delivery-name"
                        autoComplete="name"
                        minLength={2}
                        maxLength={120}
                        required
                        value={deliveryName}
                        onChange={(event) => setDeliveryName(event.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="delivery-phone">മൊബൈൽ (Mobile)</Label>
                      <Input
                        id="delivery-phone"
                        type="tel"
                        autoComplete="tel"
                        minLength={10}
                        required
                        value={deliveryPhone}
                        onChange={(event) => setDeliveryPhone(event.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="delivery-address">ഡെലിവറി വിലാസം (Delivery Address)</Label>
                      <Textarea
                        id="delivery-address"
                        autoComplete="street-address"
                        minLength={5}
                        maxLength={500}
                        required
                        rows={3}
                        value={deliveryAddress}
                        onChange={(event) => setDeliveryAddress(event.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="delivery-notes">കുറിപ്പുകൾ (Notes - optional)</Label>
                      <Textarea
                        id="delivery-notes"
                        maxLength={500}
                        rows={2}
                        value={notes}
                        onChange={(event) => setNotes(event.target.value)}
                      />
                    </div>
                    <Button type="submit" className="w-full" disabled={submitting || validating}>
                      {submitting ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
                      {submitting
                        ? "ഓർഡർ സമർപ്പിക്കുന്നു (Placing Order)"
                        : "ഓർഡർ നൽകുക (Place Order)"}
                    </Button>
                    {deliveryPanchayathId || deliveryWardNumber ? (
                      <p className="text-xs text-muted-foreground">
                        പഞ്ചായത്ത്/വാർഡ് (Panchayat/Ward): {deliveryWardNumber ?? "—"}
                      </p>
                    ) : null}
                  </form>
                ) : null}
              </CardContent>
              {!readyForCheckout || validation?.hasIssues ? (
                <CardFooter>
                  <Button
                    className="w-full"
                    disabled={validating || items.length === 0}
                    onClick={handlePrepareCheckout}
                  >
                    {validating ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
                    പരിശോധിച്ച് തുടരുക (Verify &amp; Prepare Checkout)
                  </Button>
                </CardFooter>
              ) : null}
            </Card>
          </aside>
        </div>
      )}
    </main>
  );
}
