import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ClipboardList, Loader2, Plus, Scissors } from "lucide-react";
import { toast } from "sonner";

import { Brand } from "@/components/brand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCustomerSession } from "@/lib/customer-auth.functions";
import { pageMeta } from "@/lib/head";
import { formatINR } from "@/lib/products/types";
import { listCustomerStitchingBookings } from "@/lib/stitching/stitching.functions";
import {
  COLLECTION_METHOD_LABELS,
  STITCHING_STATUS_LABELS,
  type CollectionMethod,
  type StitchingBookingView,
  type StitchingStatus,
} from "@/lib/stitching/types";

export const Route = createFileRoute("/customer/stitching/bookings/")({
  head: () => ({
    meta: pageMeta(
      "THAIKO – തയ്യൽ ബുക്കിംഗുകൾ (My Stitching Bookings)",
      "View all your Thaiko stitching bookings and track their status.",
    ),
  }),
  component: CustomerStitchingBookingsPage,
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

function CustomerStitchingBookingsPage() {
  const navigate = useNavigate();
  const sessionFn = useServerFn(getCustomerSession);
  const listFn = useServerFn(listCustomerStitchingBookings);

  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState<StitchingBookingView[]>([]);

  useEffect(() => {
    let active = true;
    async function load() {
      const session = await sessionFn();
      if (!active) return;
      if (!session.ok || !session.customer) {
        void navigate({ to: "/customer/login" });
        return;
      }

      const res = await listFn();
      if (!active) return;
      if (!res.ok) {
        toast.error(
          res.error ?? "ബുക്കിംഗുകൾ ലഭ്യമാക്കാൻ കഴിഞ്ഞില്ല (Could not load bookings)",
        );
        setLoading(false);
        return;
      }
      setBookings(res.bookings);
      setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, [sessionFn, listFn, navigate]);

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
          <Button asChild size="sm">
            <Link to="/customer/stitching">
              <Plus className="mr-2 size-4" />
              പുതിയ ബുക്കിംഗ് (New Booking)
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
          എന്റെ തയ്യൽ ബുക്കിംഗുകൾ (My Stitching Bookings)
        </h1>
        <p className="text-sm text-muted-foreground">
          നിങ്ങളുടെ എല്ലാ തയ്യൽ ബുക്കിംഗുകളും നിലവിലെ സ്റ്റാറ്റസും ഇവിടെ കാണാം.
        </p>
      </section>

      {bookings.length === 0 ? (
        <Card className="rounded-2xl">
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <ClipboardList className="size-10 text-muted-foreground" />
            <p className="font-semibold text-foreground">
              ഇതുവരെ തയ്യൽ ബുക്കിംഗുകൾ ഇല്ല (No stitching bookings yet)
            </p>
            <Button asChild className="mt-2">
              <Link to="/customer/stitching">
                <Plus className="mr-2 size-4" />
                തയ്യൽ ബുക്ക് ചെയ്യുക (Book Stitching)
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => (
            <Card key={booking.id} className="rounded-2xl">
              <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
                <div>
                  <CardTitle className="text-base font-semibold">
                    #{booking.bookingNumber}
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    {new Date(booking.createdAt).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </div>
                <Badge
                  variant={booking.status === "cancelled" ? "destructive" : "secondary"}
                >
                  {statusLabel(booking.status)}
                </Badge>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-0">
                <div className="space-y-0.5 text-sm">
                  <p className="text-muted-foreground">
                    എണ്ണം (Qty): {booking.quantity}
                    {booking.modelVersion != null
                      ? ` · v${booking.modelVersion}`
                      : " · എക്സ്പെർട്ട് സ്ഥിരീകരിക്കും (Pending expert confirmation)"}
                  </p>
                  <p className="text-muted-foreground">
                    കളക്ഷൻ (Collection): {methodLabel(booking.collectionMethod)}
                  </p>
                  <p className="font-semibold text-foreground">
                    ആകെ തുക (Server Total): {formatINR(booking.totalAmount)}
                  </p>
                </div>
                <Button asChild size="sm" variant="outline">
                  <Link
                    to="/customer/stitching/bookings/$bookingId"
                    params={{ bookingId: booking.id }}
                  >
                    ട്രാക്കിംഗ് &amp; വിശദാംശങ്ങൾ (View &amp; Track)
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
