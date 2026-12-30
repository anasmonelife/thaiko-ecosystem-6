import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Loader2, Ruler } from "lucide-react";

import { StorefrontShell } from "@/components/customer/storefront-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  listMyCustomerMeasurements,
  type CustomerPortalMeasurement,
} from "@/lib/customers/portal.functions";

export const Route = createFileRoute("/customer/measurements")({
  head: () => ({
    meta: [
      { title: "My Measurements – THAIKO" },
      {
        name: "description",
        content: "View your saved tailoring measurements on Thaiko.",
      },
      { property: "og:title", content: "My Measurements – THAIKO" },
      {
        property: "og:description",
        content: "Access your saved garment measurements anytime.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CustomerMeasurementsPage,
});

function CustomerMeasurementsPage() {
  const navigate = useNavigate();
  const measurementsFn = useServerFn(listMyCustomerMeasurements);

  const [loading, setLoading] = useState(true);
  const [measurements, setMeasurements] = useState<CustomerPortalMeasurement[]>(
    [],
  );

  useEffect(() => {
    let active = true;
    measurementsFn()
      .then((res) => {
        if (!active) return;
        if (!res.ok) {
          void navigate({ to: "/customer/login" });
          return;
        }
        setMeasurements(res.measurements);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [measurementsFn, navigate]);

  return (
    <StorefrontShell>
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        <Button asChild variant="ghost" size="sm">
          <Link to="/customer/account">
            <ArrowLeft className="mr-1.5 size-4" />
            തിരികെ അക്കൗണ്ടിലേക്ക് (Back to Account)
          </Link>
        </Button>

        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            എന്റെ അളവുകൾ (My Measurements)
          </h1>
          <p className="text-sm text-muted-foreground">
            Saved tailoring measurements recorded by Thaiko staff
          </p>
        </div>

        {loading ? (
          <div className="flex min-h-[240px] items-center justify-center">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : measurements.length === 0 ? (
          <Card className="rounded-2xl">
            <CardContent className="space-y-2 py-12 text-center">
              <Ruler className="mx-auto size-8 text-muted-foreground opacity-50" />
              <p className="font-medium">
                അളവുകൾ ഇതുവരെ രേഖപ്പെടുത്തിയിട്ടില്ല (No measurements saved yet)
              </p>
              <p className="text-sm text-muted-foreground">
                Book a stitching service and our tailors will record your exact
                fit here.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {measurements.map((m) => (
              <Card key={m.id} className="rounded-2xl">
                <CardHeader className="flex flex-row items-start justify-between gap-3">
                  <div>
                    <CardTitle className="text-lg">{m.modelName}</CardTitle>
                    <p className="text-xs text-muted-foreground">
                      {m.modelCode} • v{m.modelVersion} • {m.unit}
                    </p>
                  </div>
                  <Badge variant="secondary">{m.status}</Badge>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                    {Object.entries(m.values).map(([key, val]) => (
                      <div
                        key={key}
                        className="rounded-xl border border-border bg-muted/40 px-3 py-2"
                      >
                        <p className="text-xs text-muted-foreground">{key}</p>
                        <p className="font-semibold">
                          {val} {m.unit}
                        </p>
                      </div>
                    ))}
                  </div>
                  {m.notes ? (
                    <p className="text-xs text-muted-foreground">
                      കുറിപ്പ് (Notes): {m.notes}
                    </p>
                  ) : null}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </StorefrontShell>
  );
}
