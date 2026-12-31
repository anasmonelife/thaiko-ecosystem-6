import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { canViewTailorDashboard } from "@/lib/roles";
import {
  listTailorBookings,
  updateTailorJobStatus,
} from "@/lib/stitching/stitching.functions";
import {
  STITCHING_STATUS_LABELS,
  type StitchingBookingView,
  type StitchingStatus,
  type TailorNextStatus,
} from "@/lib/stitching/types";

export const Route = createFileRoute("/_authenticated/tailor/stitching")({
  head: () => ({
    meta: [
      { title: "തയ്യൽ ജോലികൾ (Tailor Jobs) | THAIKO" },
      {
        name: "description",
        content: "View assigned stitching jobs and update cutting, stitching, and quality check status.",
      },
      { property: "og:title", content: "THAIKO – Tailor Dashboard" },
      {
        property: "og:description",
        content: "Track and progress assigned same-panchayath stitching jobs.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TailorStitchingPage,
});

function statusLabel(status: string) {
  const entry = STITCHING_STATUS_LABELS[status as StitchingStatus];
  return entry ? `${entry.ml} (${entry.en})` : status;
}

function nextActionFor(status: string): { target: TailorNextStatus; label: string } | null {
  switch (status) {
    case "tailor_assigned":
      return { target: "cutting", label: "കട്ടിംഗ് തുടങ്ങുക (Start Cutting)" };
    case "cutting":
      return { target: "stitching", label: "തയ്യൽ തുടങ്ങുക (Start Stitching)" };
    case "stitching":
    case "in_progress":
      return { target: "quality_check", label: "ക്വാളിറ്റി ചെക്ക് (Quality Check)" };
    case "quality_check":
      return { target: "ready_for_delivery", label: "ഡെലിവറിക്ക് തയ്യാർ (Ready for Delivery)" };
    default:
      return null;
  }
}

function TailorStitchingPage() {
  const { me } = Route.useRouteContext();
  const allowed = canViewTailorDashboard(me.roles);

  const listFn = useServerFn(listTailorBookings);
  const updateFn = useServerFn(updateTailorJobStatus);

  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState<StitchingBookingView[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function loadJobs() {
    setLoading(true);
    try {
      const res = await listFn();
      if (!res.ok) {
        toast.error(res.error ?? "ജോലികൾ ലോഡ് ചെയ്യാൻ കഴിഞ്ഞില്ല");
        return;
      }
      setBookings(res.bookings);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!allowed) {
      setLoading(false);
      return;
    }
    void loadJobs();
  }, [allowed]);

  async function handleAdvance(bookingId: string, status: TailorNextStatus) {
    setBusyId(bookingId);
    try {
      const res = await updateFn({ data: { bookingId, status } });
      if (!res.ok) {
        toast.error(res.error ?? "സ്റ്റാറ്റസ് മാറ്റാൻ കഴിഞ്ഞില്ല");
        return;
      }
      toast.success("സ്റ്റാറ്റസ് അപ്ഡേറ്റ് ചെയ്തു (Status updated)");
      await loadJobs();
    } finally {
      setBusyId(null);
    }
  }

  if (!allowed) {
    return (
      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle>അനുമതിയില്ല (Access Denied)</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          ഈ പേജ് ടെയ്‌ലർ / അഡ്മിൻ ഉപയോക്താക്കൾക്ക് മാത്രമാണ്.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            തയ്യൽ ജോലികൾ (Tailor Jobs)
          </h1>
          <p className="text-sm text-muted-foreground">
            നിങ്ങൾക്ക് നിയോഗിച്ച തയ്യൽ ജോലികളുടെ പുരോഗതി അപ്ഡേറ്റ് ചെയ്യുക.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void loadJobs()} disabled={loading}>
          <RefreshCw className="mr-2 size-4" />
          പുതുക്കുക (Refresh)
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          ലോഡ് ചെയ്യുന്നു... (Loading...)
        </div>
      ) : bookings.length === 0 ? (
        <Card className="rounded-2xl">
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            നിലവിൽ തയ്യൽ ജോലികൾ ഒന്നുമില്ല (No tailor jobs assigned yet).
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => {
            const action = nextActionFor(b.status);
            return (
              <Card key={b.id} className="rounded-2xl">
                <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-5">
                  <div className="min-w-[240px] space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">{b.bookingNumber}</span>
                      <Badge variant="secondary">{statusLabel(b.status)}</Badge>
                      {b.panchayathName ? <Badge variant="outline">{b.panchayathName}</Badge> : null}
                    </div>
                    <p className="text-sm text-foreground">
                      മോഡൽ (Model):{" "}
                      {b.modelId
                        ? `${b.modelId}${b.modelVersion != null ? ` (v${b.modelVersion})` : ""}`
                        : "—"}
                      {" · "}എണ്ണം (Qty): {b.quantity}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      അളവ് ID (Measurement Ref):{" "}
                      <span className="font-mono">{b.measurementId ?? "—"}</span>
                    </p>
                  </div>

                  {action ? (
                    <Button
                      size="sm"
                      disabled={busyId === b.id}
                      onClick={() => void handleAdvance(b.id, action.target)}
                    >
                      {busyId === b.id ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
                      {action.label}
                    </Button>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
