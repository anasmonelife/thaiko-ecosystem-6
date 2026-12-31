import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Loader2,
  MapPin,
  Scissors,
  Truck,
} from "lucide-react";
import { toast } from "sonner";

import { Brand } from "@/components/brand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  getCustomerSession,
  listPublicPanchayaths,
  type CustomerAuthResult,
  type PublicPanchayathOption,
} from "@/lib/customer-auth.functions";
import { pageMeta } from "@/lib/head";
import { formatINR } from "@/lib/products/types";
import {
  createSimpleStitchingRequest,
  listCustomerStitchingOptions,
  listPublicCollectionPoints,
} from "@/lib/stitching/stitching.functions";
import {
  COLLECTION_METHOD_LABELS,
  type CollectionMethod,
  type CollectionPointView,
  type StitchingCollectionChargeOption,
} from "@/lib/stitching/types";

export const Route = createFileRoute("/customer/stitching/")({
  head: () => ({
    meta: pageMeta(
      "THAIKO – തയ്യൽ ബുക്കിംഗ് (Stitching Request)",
      "Request Thaiko doorstep stitching service by choosing your fabric collection method.",
    ),
  }),
  component: CustomerStitchingBookingPage,
});

function newIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `sr-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function CustomerStitchingBookingPage() {
  const navigate = useNavigate();
  const sessionFn = useServerFn(getCustomerSession);
  const optionsFn = useServerFn(listCustomerStitchingOptions);
  const pointsFn = useServerFn(listPublicCollectionPoints);
  const panchayathsFn = useServerFn(listPublicPanchayaths);
  const createRequestFn = useServerFn(createSimpleStitchingRequest);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [customer, setCustomer] = useState<CustomerAuthResult["customer"]>();
  const [collectionCharges, setCollectionCharges] = useState<StitchingCollectionChargeOption[]>([]);
  const [collectionPoints, setCollectionPoints] = useState<CollectionPointView[]>([]);
  const [panchayaths, setPanchayaths] = useState<PublicPanchayathOption[]>([]);

  const [panchayathId, setPanchayathId] = useState("");
  const [collectionMethod, setCollectionMethod] = useState<CollectionMethod>("collection_point");
  const [collectionPointId, setCollectionPointId] = useState("");
  const [pickupName, setPickupName] = useState("");
  const [pickupPhone, setPickupPhone] = useState("");
  const [pickupWardNumber, setPickupWardNumber] = useState("");
  const [pickupAddress, setPickupAddress] = useState("");

  const idempotencyKeyRef = useRef<string>(newIdempotencyKey());

  useEffect(() => {
    let active = true;
    async function load() {
      const session = await sessionFn();
      if (!active) return;
      if (!session.ok || !session.customer) {
        void navigate({ to: "/customer/login" });
        return;
      }

      setCustomer(session.customer);
      setPickupName(session.customer.fullName);
      setPickupPhone(session.customer.phone);
      setPanchayathId(session.customer.panchayathId ?? "");
      setPickupWardNumber(
        session.customer.wardNumber != null ? String(session.customer.wardNumber) : "",
      );

      const [optionsRes, pointsRes, panchayathList] = await Promise.all([
        optionsFn(),
        pointsFn(),
        panchayathsFn(),
      ]);

      if (!active) return;
      if (optionsRes.ok) {
        setCollectionCharges(optionsRes.collectionCharges);
      }
      if (pointsRes.ok) {
        setCollectionPoints(pointsRes.points);
      }
      setPanchayaths(panchayathList);
      setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, [sessionFn, optionsFn, pointsFn, panchayathsFn, navigate]);

  const panchayathPoints = useMemo(() => {
    if (!panchayathId) return [];
    return collectionPoints.filter((pt) => pt.panchayathId === panchayathId);
  }, [collectionPoints, panchayathId]);

  useEffect(() => {
    const stillValid = panchayathPoints.some((pt) => pt.id === collectionPointId);
    if (!stillValid) {
      setCollectionPointId(panchayathPoints[0]?.id ?? "");
    }
  }, [panchayathPoints, collectionPointId]);

  const availableMethods = useMemo<CollectionMethod[]>(() => {
    const base: CollectionMethod[] = ["collection_point", "home_pickup"];
    const special = collectionCharges.find(
      (c) => c.collectionMethod === "special_collection" && c.configured,
    );
    if (special) base.push("special_collection");
    return base;
  }, [collectionCharges]);

  const currentPanchayath = useMemo(
    () => panchayaths.find((p) => p.id === panchayathId) ?? null,
    [panchayaths, panchayathId],
  );

  function resetIdempotency() {
    idempotencyKeyRef.current = newIdempotencyKey();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!panchayathId) {
      toast.error("ദയവായി നിങ്ങളുടെ പഞ്ചായത്ത് തിരഞ്ഞെടുക്കുക (Please select your panchayath)");
      return;
    }
    if (collectionMethod === "collection_point" && !collectionPointId) {
      toast.error("നിങ്ങളുടെ പഞ്ചായത്തിലെ കളക്ഷൻ പോയിന്റ് തിരഞ്ഞെടുക്കുക (Select a collection point)");
      return;
    }
    if (collectionMethod !== "collection_point") {
      if (pickupName.trim().length < 2) {
        toast.error("പേര് നൽകുക (Enter name)");
        return;
      }
      if (pickupPhone.trim().length < 10) {
        toast.error("10 അക്ക മൊബൈൽ നമ്പർ നൽകുക (Enter valid mobile)");
        return;
      }
      if (pickupAddress.trim().length < 5) {
        toast.error("പിക്കപ്പ് വിലാസം നൽകുക (Enter pickup address)");
        return;
      }
    }

    setSubmitting(true);
    try {
      const parsedWard = pickupWardNumber.trim() ? Number(pickupWardNumber.trim()) : null;
      const res = await createRequestFn({
        data: {
          panchayathId,
          collectionMethod,
          collectionPointId: collectionMethod === "collection_point" ? collectionPointId : null,
          pickupAddress:
            collectionMethod !== "collection_point"
              ? {
                  name: pickupName.trim(),
                  phone: pickupPhone.trim(),
                  panchayathId,
                  wardNumber:
                    parsedWard != null && Number.isInteger(parsedWard) && parsedWard >= 1
                      ? parsedWard
                      : null,
                  address: pickupAddress.trim(),
                }
              : null,
          idempotencyKey: idempotencyKeyRef.current,
        },
      });

      if (!res.ok || !res.bookingId) {
        toast.error(
          res.error ?? "അഭ്യർത്ഥന അയക്കാൻ കഴിഞ്ഞില്ല (Could not send request)",
        );
        return;
      }

      toast.success(
        res.bookingNumber
          ? `അഭ്യർത്ഥന ലഭിച്ചു: #${res.bookingNumber} (Request sent)`
          : "അഭ്യർത്ഥന ലഭിച്ചു (Request sent)",
      );
      await navigate({
        to: "/customer/stitching/bookings/$bookingId",
        params: { bookingId: res.bookingId },
      });
    } catch {
      toast.error("അഭ്യർത്ഥന അയക്കാൻ കഴിഞ്ഞില്ല (Could not send request)");
    } finally {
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

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <Brand />
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/customer/stitching/bookings">
              <ClipboardList className="mr-2 size-4" />
              എന്റെ ബുക്കിംഗുകൾ (My Bookings)
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/customer">
              <ArrowLeft className="mr-2 size-4" />
              ഹോം (Home)
            </Link>
          </Button>
        </div>
      </header>

      <section className="space-y-1">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground">
          <Scissors className="size-6 text-primary" />
          തയ്യൽ സേവനം (Stitching Request)
        </h1>
        <p className="text-sm text-muted-foreground">
          തുണി നൽകുന്ന രീതി മാത്രം തിരഞ്ഞെടുക്കുക. ഞങ്ങളുടെ മെഷർമെന്റ് എക്സ്പെർട്ട് നിങ്ങളെ ബന്ധപ്പെട്ട് അളവുകളും മോഡലും നിരക്കും സ്ഥിരീകരിക്കുന്നതാണ്.
        </p>
      </section>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">
              തുണി നൽകുന്ന രീതി (Collection Method)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {!customer?.panchayathId ? (
              <div className="space-y-2">
                <Label htmlFor="customer-panchayath">
                  പഞ്ചായത്ത് (Panchayath) *
                </Label>
                <select
                  id="customer-panchayath"
                  value={panchayathId}
                  onChange={(e) => {
                    setPanchayathId(e.target.value);
                    resetIdempotency();
                  }}
                  required
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">പഞ്ചായത്ത് തിരഞ്ഞെടുക്കുക (Select Panchayath)</option>
                  {panchayaths.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.district})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-xl bg-muted/60 px-3 py-2 text-sm text-foreground">
                <MapPin className="size-4 shrink-0 text-primary" />
                <span>
                  പഞ്ചായത്ത്: <strong>{currentPanchayath?.name ?? "—"}</strong>
                  {currentPanchayath?.district ? ` (${currentPanchayath.district})` : ""}
                </span>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              {availableMethods.map((method) => {
                const charge = collectionCharges.find((c) => c.collectionMethod === method);
                const label = COLLECTION_METHOD_LABELS[method];
                const selected = collectionMethod === method;
                const Icon = method === "collection_point" ? MapPin : Truck;

                return (
                  <button
                    key={method}
                    type="button"
                    onClick={() => {
                      setCollectionMethod(method);
                      resetIdempotency();
                    }}
                    className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                      selected
                        ? "border-primary bg-primary/5"
                        : "border-border bg-background hover:bg-muted/50"
                    }`}
                  >
                    <Icon className="mt-0.5 size-5 shrink-0 text-primary" />
                    <div className="space-y-1">
                      <p className="font-semibold text-foreground">{label.ml}</p>
                      <p className="text-xs text-muted-foreground">{label.en}</p>
                      <Badge variant="outline" className="text-xs">
                        {charge?.configured && charge.charge != null
                          ? charge.charge === 0
                            ? "സൗജന്യം (Free)"
                            : formatINR(charge.charge)
                          : "സൗജന്യം (Free)"}
                      </Badge>
                    </div>
                  </button>
                );
              })}
            </div>

            {collectionMethod === "collection_point" ? (
              <div className="space-y-2">
                <Label htmlFor="collection-point">
                  കളക്ഷൻ പോയിന്റ് (Collection Point)
                </Label>
                {!panchayathId ? (
                  <p className="text-sm text-muted-foreground">
                    ആദ്യം പഞ്ചായത്ത് തിരഞ്ഞെടുക്കുക (Select your panchayath first).
                  </p>
                ) : panchayathPoints.length === 0 ? (
                  <p className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground">
                    നിങ്ങളുടെ പഞ്ചായത്തിൽ കളക്ഷൻ പോയിന്റുകൾ ലഭ്യമല്ല. വീട്ടിൽ നിന്ന് പിക്കപ്പ് (Home Pickup) തിരഞ്ഞെടുക്കാവുന്നതാണ്.
                  </p>
                ) : (
                  <select
                    id="collection-point"
                    value={collectionPointId}
                    onChange={(e) => {
                      setCollectionPointId(e.target.value);
                      resetIdempotency();
                    }}
                    required
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {panchayathPoints.map((pt) => (
                      <option key={pt.id} value={pt.id}>
                        {pt.nameMl} ({pt.nameEn}) — {pt.address}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="pickup-name">പേര് (Name)</Label>
                  <Input
                    id="pickup-name"
                    value={pickupName}
                    onChange={(e) => {
                      setPickupName(e.target.value);
                      resetIdempotency();
                    }}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pickup-phone">മൊബൈൽ നമ്പർ (Mobile)</Label>
                  <Input
                    id="pickup-phone"
                    value={pickupPhone}
                    onChange={(e) => {
                      setPickupPhone(e.target.value);
                      resetIdempotency();
                    }}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pickup-ward">വാർഡ് നമ്പർ (Ward)</Label>
                  <Input
                    id="pickup-ward"
                    type="number"
                    min={1}
                    max={200}
                    value={pickupWardNumber}
                    onChange={(e) => {
                      setPickupWardNumber(e.target.value);
                      resetIdempotency();
                    }}
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="pickup-address">പിക്കപ്പ് വിലാസം (Pickup Address)</Label>
                  <Textarea
                    id="pickup-address"
                    value={pickupAddress}
                    onChange={(e) => {
                      setPickupAddress(e.target.value);
                      resetIdempotency();
                    }}
                    placeholder="വീട്ടുപേര്, സമീപമുള്ള അടയാളം (House name, landmark)"
                    required
                  />
                </div>
              </div>
            )}

            <p className="rounded-xl bg-muted p-3 text-xs text-muted-foreground">
              അളവെടുപ്പും തയ്യൽ നിരക്കും നിങ്ങളുടെ പഞ്ചായത്തിലെ മെഷർമെന്റ് എക്സ്പെർട്ട് സ്ഥിരീകരിക്കും. നിങ്ങളുടെ അംഗീകാരത്തിന് ശേഷമേ തയ്യൽ ആരംഭിക്കൂ.
            </p>

            <Button
              type="submit"
              disabled={
                submitting ||
                !panchayathId ||
                (collectionMethod === "collection_point" && !collectionPointId)
              }
              className="w-full sm:w-auto"
            >
              {submitting ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : (
                <CheckCircle2 className="mr-2 size-4" />
              )}
              അഭ്യർത്ഥന അയക്കുക (Send Request)
            </Button>
          </CardContent>
        </Card>
      </form>
    </main>
  );
}
