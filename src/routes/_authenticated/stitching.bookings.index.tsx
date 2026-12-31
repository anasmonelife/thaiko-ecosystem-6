import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Eye, Loader2, RefreshCw, Scissors, Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button"; 

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { canManageStitching } from "@/lib/roles";
import { listStaffStitchingBookings } from "@/lib/stitching/stitching.functions";
import {
  COLLECTION_METHOD_LABELS,
  STITCHING_STATUS_LABELS,
  STITCHING_STATUSES,
  type CollectionMethod,
  type StitchingBookingView,
  type StitchingStatus,
} from "@/lib/stitching/types";

export const Route = createFileRoute("/_authenticated/stitching/bookings/")({
  head: () => ({
    meta: [
      { title: "തയ്യൽ ബുക്കിംഗുകൾ (Stitching Bookings) | THAIKO" },
      {
        name: "description",
        content: "Manage customer stitching bookings, fabric receipts, and status updates.",
      },
      { property: "og:title", content: "THAIKO – Stitching Bookings Queue" },
      {
        property: "og:description",
        content: "Admin queue for Thaiko stitching bookings and progress tracking.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StaffStitchingBookingsPage,
});

function formatInr(amount: number) {
  return `₹${amount.toFixed(2)}`;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("ml-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function statusLabel(status: string) {
  const entry = STITCHING_STATUS_LABELS[status as StitchingStatus];
  return entry ? `${entry.ml} (${entry.en})` : status;
}

function collectionLabel(method: string | null) {
  if (!method) return "—";
  const entry = COLLECTION_METHOD_LABELS[method as CollectionMethod];
  return entry ? `${entry.ml} (${entry.en})` : method;
}

function StaffStitchingBookingsPage() {
  const { me } = Route.useRouteContext();
  const allowed = canManageStitching(me.roles);
  const listFn = useServerFn(listStaffStitchingBookings);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bookings, setBookings] = useState<StitchingBookingView[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  async function loadBookings() {
    setLoading(true);
    setError(null);
    try {
      const res = await listFn();
      if (!res.ok) {
        setError(res.error ?? "ബുക്കിംഗുകൾ ലഭ്യമാക്കാൻ കഴിഞ്ഞില്ല (Failed to load bookings)");
        return;
      }
      setBookings(res.bookings);
    } catch {
      setError("സെർവർ പിശക് (Server error while loading bookings)");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!allowed) {
      setLoading(false);
      return;
    }
    void loadBookings();
  }, [allowed]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.bookingNumber.toLowerCase().includes(q) ||
        (b.modelId ?? "").toLowerCase().includes(q) ||

       
        (b.fabricDetails ?? "").toLowerCase().includes(q)
      );
    });
  }, [bookings, search, statusFilter]);

  const counts = useMemo(() => {
    const pending = bookings.filter((b) =>
      ["pending", "confirmed", "awaiting_fabric"].includes(b.status),
    ).length;
    const active = bookings.filter((b) =>
      ["fabric_received", "measurement_verified", "cutting", "stitching", "in_progress", "quality_check"].includes(
        b.status,
      ),
    ).length;
    const ready = bookings.filter((b) =>
      ["ready_for_delivery", "delivered", "completed"].includes(b.status),
    ).length;
    return { total: bookings.length, pending, active, ready };
  }, [bookings]);

  if (!allowed) {
    return (
      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle>അനുമതിയില്ല (Access Denied)</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          ഈ പേജ് അഡ്മിൻ / സൂപ്പർ അഡ്മിൻ ഉപയോക്താക്കൾക്ക് മാത്രമാണ് (Admin or Super Admin only).
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground">
            <Scissors className="size-6 text-primary" />
            തയ്യൽ ബുക്കിംഗുകൾ (Stitching Bookings)
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            ബുക്കിംഗ് ക്യൂ, തുണി രസീത്, സ്റ്റാറ്റസ് മാറ്റങ്ങൾ എന്നിവ നിയന്ത്രിക്കുക.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void loadBookings()} disabled={loading}>
          <RefreshCw className={`mr-2 size-4 ${loading ? "animate-spin" : ""}`} />
          പുതുക്കുക (Refresh)
        </Button>
      </div>

      {/* Sub-navigation for Stitching Management */}
      <div className="flex flex-wrap gap-2">
        <Button asChild size="sm">
          <Link to="/stitching/bookings">ബുക്കിംഗുകൾ (Bookings)</Link>
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link to="/stitching/pricing">നിരക്കുകൾ (Pricing)</Link>
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link to="/stitching/collection-points">കളക്ഷൻ പോയിന്റുകൾ (Collection Points)</Link>
        </Button>
      </div>

      {/* Summary cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="rounded-2xl">
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">ആകെ (Total)</p>
            <p className="mt-1 text-2xl font-bold">{counts.total}</p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">തുണി കാത്തിരിക്കുന്നു (Pending/Fabric)</p>
            <p className="mt-1 text-2xl font-bold">{counts.pending}</p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">തയ്യലിൽ (In Production)</p>
            <p className="mt-1 text-2xl font-bold">{counts.active}</p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">തയ്യാർ / പൂർത്തിയായി (Ready/Done)</p>
            <p className="mt-1 text-2xl font-bold">{counts.ready}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="rounded-2xl">
        <CardContent className="flex flex-wrap gap-3 pt-5">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ബുക്കിംഗ് നമ്പർ / മോഡൽ തിരയുക (Search...)"
              className="pl-9"
            />
          </div>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground"
          >
            <option value="all">എല്ലാ സ്റ്റാറ്റസുകളും (All Statuses)</option>
            {STITCHING_STATUSES.map((st) => (
              <option key={st} value={st}>
                {STITCHING_STATUS_LABELS[st].ml} ({STITCHING_STATUS_LABELS[st].en})
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      {/* Queue list */}
      {loading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="mr-2 size-5 animate-spin" />
          ലോഡ് ചെയ്യുന്നു... (Loading...)
        </div>
      ) : error ? (
        <Card className="rounded-2xl border-destructive/40">
          <CardContent className="pt-6 text-sm text-destructive">{error}</CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="rounded-2xl">
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            ബുക്കിംഗുകൾ ഒന്നും കണ്ടെത്തിയില്ല (No stitching bookings found).
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((booking) => (
            <Card key={booking.id} className="rounded-2xl">
              <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-5">
                <div className="min-w-[220px] space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-foreground">{booking.bookingNumber}</span>
                    <Badge variant={booking.status === "cancelled" ? "destructive" : "secondary"}>
                      {statusLabel(booking.status)}
                    </Badge>
                  </div>
                                  <p className="text-sm text-muted-foreground">
                    മോഡൽ (Model):{" "}
                    <span className="text-foreground">
                      {booking.modelId
                        ? `${booking.modelId}${booking.modelVersion != null ? ` · v${booking.modelVersion}` : ""}`
                        : "എക്സ്പെർട്ട് സ്ഥിരീകരിക്കും (Pending expert confirmation)"}
                    </span>{" "}
                    · എണ്ണം (Qty): {booking.quantity}
                  </p>

                  <p className="text-xs text-muted-foreground">
                    {collectionLabel(booking.collectionMethod)} · {formatDate(booking.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">ആകെ (Total)</p>
                    <p className="font-semibold text-foreground">{formatInr(booking.totalAmount)}</p>
                  </div>
                  <Button asChild size="sm" variant="outline">
                    <Link
                      to="/stitching/bookings/$bookingId"
                      params={{ bookingId: booking.id }}
                    >
                      <Eye className="mr-2 size-4" />
                      കാണുക (Open)
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
