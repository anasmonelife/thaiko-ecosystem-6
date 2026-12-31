import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, CheckCircle2, Clock, Loader2, PackageCheck } from "lucide-react";

import { Brand } from "@/components/brand"; 
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCustomerSession } from "@/lib/customer-auth.functions";
import { pageMeta } from "@/lib/head";
import { formatINR } from "@/lib/products/types";
import { getCustomerStitchingBookingDetail } from "@/lib/stitching/stitching.functions";
import {
  COLLECTION_METHOD_LABELS,
  STITCHING_STATUS_LABELS,
  type CollectionMethod,
  type StitchingBookingDetailView,
  type StitchingJsonObject,
  type StitchingStatus,
} from "@/lib/stitching/types";

export const Route = createFileRoute("/customer/stitching/bookings/$bookingId")({
  head: () => ({
    meta: pageMeta(
      "THAIKO – ബുക്കിംഗ് വിശദാംശങ്ങൾ (Booking Details)",
      "Track your Thaiko stitching booking status, fabric receipt, and server-calculated pricing.",
    ),
  }),
  component: CustomerStitchingBookingDetailPage,
});

function statusLabel(status: string): string {
  const entry = STITCHING_STATUS_LABELS[status as StitchingStatus];
  return entry ? `${entry.ml} (${entry.en})` : status;
}

function methodLabel(method: string | null): string {
  if (!method) return "—";
  const entry = COLLECTION_METHOD_LABELS[method as CollectionMethod];
  return entry ? `${entry.ml} (${entry.en})` : method;
}

function readStr(obj: StitchingJsonObject | null, key: string): string | null {
  if (!obj) return null;
  const val = obj[key];
  return typeof val === "string" && val.trim() ? val : null;
}

function CustomerStitchingBookingDetailPage() {
  const { bookingId } = Route.useParams();
  const navigate = useNavigate();
  const sessionFn = useServerFn(getCustomerSession);
  const detailFn = useServerFn(getCustomerStitchingBookingDetail);

  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState<StitchingBookingDetailView | null>(null);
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
        const res = await detailFn({ data: { bookingId } });
        if (!active) return;
        if (!res.ok || !res.booking) {
          setError(res.error ?? "ബുക്കിംഗ് കണ്ടെത്താനായില്ല (Booking not found)");
          return;
        }
        setBooking(res.booking);
      } catch {
        if (!active) return;
        setError("ബുക്കിംഗ് കണ്ടെത്താനായില്ല (Booking not found)");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [bookingId, sessionFn, detailFn, navigate]);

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
          <Link to="/customer/stitching/bookings">
            <ArrowLeft className="mr-2 size-4" />
            എന്റെ ബുക്കിംഗുകൾ (My Bookings)
          </Link>
        </Button>
      </header>

      {error || !booking ? (
        <Card className="rounded-2xl">
          <CardContent className="space-y-3 py-12 text-center">
            <p className="font-semibold text-foreground">
              {error ?? "ബുക്കിംഗ് കണ്ടെത്താനായില്ല (Booking not found)"}
            </p>
            <Button asChild variant="outline" size="sm">
              <Link to="/customer/stitching/bookings">
                തിരികെ പോകുക (Back to Bookings)
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          <Card className="rounded-2xl">
            <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle>ബുക്കിംഗ് #{booking.bookingNumber}</CardTitle>
                <p className="text-xs text-muted-foreground">
                  {new Date(booking.createdAt).toLocaleString("en-IN")}
                </p>
              </div>
              <Badge
                variant={booking.status === "cancelled" ? "destructive" : "secondary"}
              >
                {statusLabel(booking.status)}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
                          <p>
                <span className="font-medium text-foreground">മോഡൽ (Model):</span>{" "}
                {booking.modelId
                  ? `${booking.modelId}${booking.modelVersion != null ? ` (v${booking.modelVersion})` : ""}`
                  : "എക്സ്പെർട്ട് സ്ഥിരീകരിക്കും (Pending expert confirmation)"}
              </p>

              <p>
                <span className="font-medium text-foreground">എണ്ണം (Quantity):</span>{" "}
                {booking.quantity}
              </p>
              <p>
                <span className="font-medium text-foreground">
                  കളക്ഷൻ രീതി (Collection):
                </span>{" "}
                {methodLabel(booking.collectionMethod)}
              </p>
              {booking.collectionPointSnapshot && (
                <p>
                  <span className="font-medium text-foreground">
                    കളക്ഷൻ പോയിന്റ് (Point):
                  </span>{" "}
                  {readStr(booking.collectionPointSnapshot, "name_ml") ??
                    readStr(booking.collectionPointSnapshot, "name_en") ??
                    "—"}
                  {readStr(booking.collectionPointSnapshot, "address")
                    ? ` — ${readStr(booking.collectionPointSnapshot, "address")}`
                    : ""}
                </p>
              )}
              {booking.pickupAddressSnapshot && (
                <p>
                  <span className="font-medium text-foreground">
                    പിക്കപ്പ് വിലാസം (Pickup Address):
                  </span>{" "}
                  {readStr(booking.pickupAddressSnapshot, "name") ?? ""}{" "}
                  {readStr(booking.pickupAddressSnapshot, "phone") ?? ""} —{" "}
                  {readStr(booking.pickupAddressSnapshot, "address") ?? "—"}
                </p>
              )}
              {booking.fabricDetails && (
                <p>
                  <span className="font-medium text-foreground">
                    തുണി വിവരങ്ങൾ (Fabric):
                  </span>{" "}
                  {booking.fabricDetails}
                </p>
              )}
              {booking.requirements && (
                <p>
                  <span className="font-medium text-foreground">
                    നിർദ്ദേശങ്ങൾ (Requirements):
                  </span>{" "}
                  {booking.requirements}
                </p>
              )}
              {booking.customerNotes && (
                <p>
                  <span className="font-medium text-foreground">കുറിപ്പ് (Notes):</span>{" "}
                  {booking.customerNotes}
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-2xl">
            <CardHeader>
              <CardTitle className="text-base">
                സെർവർ കണക്കാക്കിയ തുക (Pricing Summary)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1.5 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>തയ്യൽ നിരക്ക് (Stitching Price)</span>
                <span>{formatINR(booking.stitchingPrice)}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>കളക്ഷൻ നിരക്ക് (Collection Charge)</span>
                <span>{formatINR(booking.collectionCharge)}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>അധിക ചാർജ് (Additional Charges)</span>
                <span>{formatINR(booking.additionalCharges)}</span>
              </div>
              <div className="flex justify-between border-t pt-2 text-base font-bold text-foreground">
                <span>ആകെ തുക (Total Amount)</span>
                <span>{formatINR(booking.totalAmount)}</span>
              </div>
            </CardContent>
          </Card>

          {booking.fabricReceipt && (
            <Card className="rounded-2xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <PackageCheck className="size-5 text-primary" />
                  തുണി ലഭിച്ച വിവരങ്ങൾ (Fabric Receipt)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-sm text-muted-foreground">
                <p>
                  <span className="font-medium text-foreground">തീയതി (Received):</span>{" "}
                  {new Date(booking.fabricReceipt.receivedAt).toLocaleString("en-IN")}
                </p>
                <p>
                  <span className="font-medium text-foreground">അവസ്ഥ (Condition):</span>{" "}
                  {booking.fabricReceipt.fabricCondition}
                </p>
                {booking.fabricReceipt.measuredLengthM != null && (
                  <p>
                    <span className="font-medium text-foreground">നീളം (Length):</span>{" "}
                    {booking.fabricReceipt.measuredLengthM} m
                  </p>
                )}
                {booking.fabricReceipt.colorNotes && (
                  <p>
                    <span className="font-medium text-foreground">നിറം (Color):</span>{" "}
                    {booking.fabricReceipt.colorNotes}
                  </p>
                )}
                {booking.fabricReceipt.conditionNotes && (
                  <p>
                    <span className="font-medium text-foreground">കുറിപ്പ് (Notes):</span>{" "}
                    {booking.fabricReceipt.conditionNotes}
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          <Card className="rounded-2xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="size-5 text-primary" />
                സ്റ്റാറ്റസ് ടൈംലൈൻ (Status Timeline)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {booking.history.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  സ്റ്റാറ്റസ് ചരിത്രം ഇതുവരെ ലഭ്യമല്ല (No status updates yet).
                </p>
              ) : (
                <ol className="space-y-4 border-l-2 border-border pl-4">
                  {booking.history.map((item) => (
                    <li key={item.id} className="relative space-y-0.5">
                      <CheckCircle2 className="absolute -left-[25px] top-0.5 size-4 rounded-full bg-background text-primary" />
                      <p className="text-sm font-semibold text-foreground">
                        {statusLabel(item.toStatus)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(item.createdAt).toLocaleString("en-IN")}
                      </p>
                      {item.note && (
                        <p className="text-xs text-muted-foreground">{item.note}</p>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </main>
  );
}
