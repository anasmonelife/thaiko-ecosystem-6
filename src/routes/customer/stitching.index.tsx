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
  createStitchingBooking,
  listCustomerStitchingOptions,
  listPublicCollectionPoints,
} from "@/lib/stitching/stitching.functions";
import {
  COLLECTION_METHOD_LABELS,
  type CollectionMethod,
  type CollectionPointView,
  type StitchingCollectionChargeOption,
  type StitchingMeasurementOption,
  type StitchingModelOption,
} from "@/lib/stitching/types";

export const Route = createFileRoute("/customer/stitching/")({
  head: () => ({
    meta: pageMeta(
      "THAIKO – തയ്യൽ ബുക്കിംഗ് (Stitching Booking)",
      "Book Thaiko stitching service using your own fabric and locked measurements.",
    ),
  }),
  component: CustomerStitchingBookingPage,
});

function newIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `sb-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function CustomerStitchingBookingPage() {
  const navigate = useNavigate();
  const sessionFn = useServerFn(getCustomerSession);
  const optionsFn = useServerFn(listCustomerStitchingOptions);
  const pointsFn = useServerFn(listPublicCollectionPoints);
  const panchayathsFn = useServerFn(listPublicPanchayaths);
  const createBookingFn = useServerFn(createStitchingBooking);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [customer, setCustomer] = useState<CustomerAuthResult["customer"]>();
  const [models, setModels] = useState<StitchingModelOption[]>([]);
  const [measurements, setMeasurements] = useState<StitchingMeasurementOption[]>([]);
  const [collectionCharges, setCollectionCharges] = useState<StitchingCollectionChargeOption[]>([]);
  const [collectionPoints, setCollectionPoints] = useState<CollectionPointView[]>([]);
  const [panchayaths, setPanchayaths] = useState<PublicPanchayathOption[]>([]);

  const [modelId, setModelId] = useState("");
  const [measurementId, setMeasurementId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [fabricDetails, setFabricDetails] = useState("");
  const [requirements, setRequirements] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");
  const [collectionMethod, setCollectionMethod] = useState<CollectionMethod>("collection_point");
  const [collectionPointId, setCollectionPointId] = useState("");

  const [pickupName, setPickupName] = useState("");
  const [pickupPhone, setPickupPhone] = useState("");
  const [pickupPanchayathId, setPickupPanchayathId] = useState("");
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
      setPickupPanchayathId(session.customer.panchayathId ?? "");
      setPickupWardNumber(
        session.customer.wardNumber != null ? String(session.customer.wardNumber) : "",
      );

      const [optionsRes, pointsRes, panchayathList] = await Promise.all([
        optionsFn(),
        pointsFn(),
        panchayathsFn(),
      ]);

      if (!active) return;
      if (!optionsRes.ok) {
        toast.error(
          optionsRes.error ??
            "ബുക്കിംഗ് വിവരങ്ങൾ ലഭ്യമാക്കാൻ കഴിഞ്ഞില്ല (Could not load booking options)",
        );
      } else {
        setModels(optionsRes.models);
        setMeasurements(optionsRes.measurements);
        setCollectionCharges(optionsRes.collectionCharges);
      }

      if (pointsRes.ok) {
        setCollectionPoints(pointsRes.points);
        const firstPoint = pointsRes.points[0];
        if (firstPoint) {
          setCollectionPointId(firstPoint.id);
        }
      }
      setPanchayaths(panchayathList);
      setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, [sessionFn, optionsFn, pointsFn, panchayathsFn, navigate]);

  const selectedModel = useMemo(
    () => models.find((m) => m.id === modelId) ?? null,
    [models, modelId],
  );

  const matchingMeasurements = useMemo(() => {
    if (!selectedModel) return [];
    return measurements.filter(
      (m) =>
        m.modelId === selectedModel.id && m.modelVersion === selectedModel.publishedVersion,
    );
  }, [measurements, selectedModel]);

  const selectedCollectionCharge = useMemo(
    () => collectionCharges.find((c) => c.collectionMethod === collectionMethod) ?? null,
    [collectionCharges, collectionMethod],
  );

  const availableMethods = useMemo<CollectionMethod[]>(() => {
    const base: CollectionMethod[] = ["collection_point", "home_pickup"];
    const special = collectionCharges.find(
      (c) => c.collectionMethod === "special_collection" && c.configured,
    );
    if (special) base.push("special_collection");
    return base;
  }, [collectionCharges]);

  function resetIdempotency() {
    idempotencyKeyRef.current = newIdempotencyKey();
  }

  function handleModelChange(nextModelId: string) {
    setModelId(nextModelId);
    setMeasurementId("");
    resetIdempotency();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedModel) {
      toast.error("ദയവായി മോഡൽ തിരഞ്ഞെടുക്കുക (Please select a model)");
      return;
    }
    if (!measurementId) {
      toast.error(
        "ദയവായി ലോക്ക് ചെയ്ത അളവ് തിരഞ്ഞെടുക്കുക (Please select a locked measurement)",
      );
      return;
    }
    if (selectedModel.basePrice == null) {
      toast.error(
        "ഈ മോഡലിന് തയ്യൽ നിരക്ക് സജ്ജമാക്കിയിട്ടില്ല (Pricing is not configured for this model)",
      );
      return;
    }
    if (collectionMethod === "collection_point" && !collectionPointId) {
      toast.error("കളക്ഷൻ പോയിന്റ് തിരഞ്ഞെടുക്കുക (Select a collection point)");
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
      const payload = {
        modelId: selectedModel.id,
        modelVersion: selectedModel.publishedVersion,
        measurementId,
        quantity,
        ...(fabricDetails.trim() ? { fabricDetails: fabricDetails.trim() } : {}),
        ...(requirements.trim() ? { requirements: requirements.trim() } : {}),
        ...(customerNotes.trim() ? { customerNotes: customerNotes.trim() } : {}),
        collectionMethod,
        collectionPointId: collectionMethod === "collection_point" ? collectionPointId : null,
        pickupAddress:
          collectionMethod !== "collection_point"
            ? {
                name: pickupName.trim(),
                phone: pickupPhone.trim(),
                panchayathId: pickupPanchayathId || null,
                wardNumber:
                  parsedWard != null && Number.isInteger(parsedWard) && parsedWard >= 1
                    ? parsedWard
                    : null,
                address: pickupAddress.trim(),
              }
            : null,
        idempotencyKey: idempotencyKeyRef.current,
      };

      const res = await createBookingFn({ data: payload });
      if (!res.ok || !res.bookingId) {
        toast.error(
          res.error ?? "ബുക്കിംഗ് പൂർത്തിയാക്കാൻ കഴിഞ്ഞില്ല (Could not create booking)",
        );
        return;
      }

      toast.success(
        res.bookingNumber
          ? `ബുക്കിംഗ് സ്ഥിരീകരിച്ചു: #${res.bookingNumber} (Booking confirmed)`
          : "ബുക്കിംഗ് സ്ഥിരീകരിച്ചു (Booking confirmed)",
      );
      await navigate({
        to: "/customer/stitching/bookings/$bookingId",
        params: { bookingId: res.bookingId },
      });
    } catch {
      toast.error("ബുക്കിംഗ് പൂർത്തിയാക്കാൻ കഴിഞ്ഞില്ല (Could not create booking)");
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
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col gap-6 px-4 py-8">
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
              ഡാഷ്ബോർഡ് (Dashboard)
            </Link>
          </Button>
        </div>
      </header>

      <section className="space-y-1">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground">
          <Scissors className="size-6 text-primary" />
          തയ്യൽ ബുക്കിംഗ് (Stitching Booking)
        </h1>
        <p className="text-sm text-muted-foreground">
          സ്വന്തം തുണി നൽകി ലോക്ക് ചെയ്ത അളവുകൾ പ്രകാരം തയ്യൽ ബുക്ക് ചെയ്യാം.
          {customer?.fullName ? ` (${customer.fullName})` : ""}
        </p>
      </section>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">
              1. മോഡലും അളവും (Model &amp; Locked Measurement)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="stitching-model">
                ഗാർമെന്റ് മോഡൽ (Garment Model)
              </Label>
              <select
                id="stitching-model"
                value={modelId}
                onChange={(e) => handleModelChange(e.target.value)}
                required
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">മോഡൽ തിരഞ്ഞെടുക്കുക (Select a model)</option>
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.code}) — v{m.publishedVersion}
                    {m.basePrice != null ? ` · ${formatINR(m.basePrice)}` : " · നിരക്ക് സജ്ജമല്ല"}
                  </option>
                ))}
              </select>
            </div>

            {selectedModel && (
              <div className="space-y-2">
                <Label htmlFor="stitching-measurement">
                  ലോക്ക് ചെയ്ത അളവ് (Locked Measurement)
                </Label>
                {matchingMeasurements.length === 0 ? (
                  <p className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground">
                    ഈ മോഡലിന് (v{selectedModel.publishedVersion}) ലോക്ക് ചെയ്ത അളവ് ലഭ്യമല്ല.
                    (No locked measurement found for this model version.)
                  </p>
                ) : (
                  <select
                    id="stitching-measurement"
                    value={measurementId}
                    onChange={(e) => {
                      setMeasurementId(e.target.value);
                      resetIdempotency();
                    }}
                    required
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="">അളവ് തിരഞ്ഞെടുക്കുക (Select measurement)</option>
                    {matchingMeasurements.map((m) => (
                      <option key={m.id} value={m.id}>
                        v{m.modelVersion} · {m.unit.toUpperCase()} ·{" "}
                        {new Date(m.measuredAt).toLocaleDateString("en-IN")}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            <div className="max-w-[180px] space-y-2">
              <Label htmlFor="stitching-qty">എണ്ണം (Quantity)</Label>
              <Input
                id="stitching-qty"
                type="number"
                min={1}
                max={50}
                value={quantity}
                onChange={(e) => {
                  const next = Math.max(1, Math.min(50, Number(e.target.value) || 1));
                  setQuantity(next);
                  resetIdempotency();
                }}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">
              2. തുണിയുടെ വിവരങ്ങൾ (Fabric Details)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="fabric-details">
                തുണിയുടെ വിവരണം (Fabric Type / Color / Length)
              </Label>
              <Textarea
                id="fabric-details"
                maxLength={500}
                value={fabricDetails}
                onChange={(e) => {
                  setFabricDetails(e.target.value);
                  resetIdempotency();
                }}
                placeholder="ഉദാ: കോട്ടൺ, നീല, 2.5 മീറ്റർ (e.g. Cotton, Blue, 2.5m)"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="stitching-req">
                പ്രത്യേക നിർദ്ദേശങ്ങൾ (Design / Stitching Requirements)
              </Label>
              <Textarea
                id="stitching-req"
                maxLength={1000}
                value={requirements}
                onChange={(e) => {
                  setRequirements(e.target.value);
                  resetIdempotency();
                }}
                placeholder="നെക്ക് ഡിസൈൻ, സ്ലീവ് സ്റ്റൈൽ മുതലായവ (Neck design, sleeve style, etc.)"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="customer-notes">
                അധിക കുറിപ്പ് (Additional Notes)
              </Label>
              <Input
                id="customer-notes"
                maxLength={500}
                value={customerNotes}
                onChange={(e) => {
                  setCustomerNotes(e.target.value);
                  resetIdempotency();
                }}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">
              3. തുണി നൽകുന്ന രീതി (Collection Method)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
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
                          : "സെർവർ നിർണ്ണയിക്കും (Server-calculated)"}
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
                {collectionPoints.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    നിലവിൽ കളക്ഷൻ പോയിന്റുകൾ ലഭ്യമല്ല (No active collection points).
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
                    {collectionPoints.map((pt) => (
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
                  <Label htmlFor="pickup-panchayath">പഞ്ചായത്ത് (Panchayath)</Label>
                  <select
                    id="pickup-panchayath"
                    value={pickupPanchayathId}
                    onChange={(e) => {
                      setPickupPanchayathId(e.target.value);
                      resetIdempotency();
                    }}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="">തിരഞ്ഞെടുക്കുക (Optional)</option>
                    {panchayaths.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.district})
                      </option>
                    ))}
                  </select>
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
                    required
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">
              4. സെർവർ നിരക്ക് വിവരങ്ങൾ (Server Pricing Info)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>മോഡൽ അടിസ്ഥാന നിരക്ക് (Server base rate / unit)</span>
              <span className="font-medium text-foreground">
                {selectedModel?.basePrice != null ? formatINR(selectedModel.basePrice) : "—"}
              </span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>അധിക ചാർജ് (Model additional charge / unit)</span>
              <span className="font-medium text-foreground">
                {selectedModel ? formatINR(selectedModel.additionalCharge) : "—"}
              </span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>കളക്ഷൻ നിരക്ക് (Collection charge)</span>
              <span className="font-medium text-foreground">
                {selectedCollectionCharge?.configured &&
                selectedCollectionCharge.charge != null
                  ? formatINR(selectedCollectionCharge.charge)
                  : "സെർവർ നിർണ്ണയിക്കും"}
              </span>
            </div>
            <p className="rounded-xl bg-muted p-3 text-xs text-muted-foreground">
              അന്തിമ തുക സെർവർ സുരക്ഷിതമായി കണക്കാക്കി സ്ഥിരീകരണ പേജിൽ കാണിക്കുന്നതാണ്.
              (Final price is calculated authoritatively by the server upon booking.)
            </p>

            <Button
              type="submit"
              disabled={submitting || !selectedModel || !measurementId}
              className="w-full sm:w-auto"
            >
              {submitting ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : (
                <CheckCircle2 className="mr-2 size-4" />
              )}
              ബുക്കിംഗ് സ്ഥിരീകരിക്കുക (Confirm Booking)
            </Button>
          </CardContent>
        </Card>
      </form>
    </main>
  );
}
