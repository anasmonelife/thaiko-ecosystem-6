import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { toast } from "sonner";

import { StorefrontShell } from "@/components/customer/storefront-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  getCustomerSession,
  listPublicPanchayaths,
  type PublicPanchayathOption,
} from "@/lib/customer-auth.functions";
import { updateCustomerProfile } from "@/lib/customers/portal.functions";

export const Route = createFileRoute("/customer/profile")({
  head: () => ({
    meta: [
      { title: "Profile – THAIKO" },
      {
        name: "description",
        content: "Update your name and delivery location for Thaiko orders.",
      },
      { property: "og:title", content: "Profile – THAIKO" },
      {
        property: "og:description",
        content: "Manage your Thaiko customer profile details.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CustomerProfilePage,
});

function CustomerProfilePage() {
  const navigate = useNavigate();
  const sessionFn = useServerFn(getCustomerSession);
  const panchayathsFn = useServerFn(listPublicPanchayaths);
  const updateFn = useServerFn(updateCustomerProfile);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [panchayaths, setPanchayaths] = useState<PublicPanchayathOption[]>([]);
  const [phone, setPhone] = useState("");
  const [fullName, setFullName] = useState("");
  const [panchayathId, setPanchayathId] = useState<string>("");
  const [wardNumber, setWardNumber] = useState<string>("");

  useEffect(() => {
    let active = true;
    Promise.all([sessionFn(), panchayathsFn()])
      .then(([session, list]) => {
        if (!active) return;
        if (!session.ok || !session.customer) {
          void navigate({ to: "/customer/login" });
          return;
        }
        setPanchayaths(list);
        setPhone(session.customer.phone);
        setFullName(session.customer.fullName);
        setPanchayathId(session.customer.panchayathId ?? "");
        setWardNumber(
          session.customer.wardNumber ? String(session.customer.wardNumber) : "",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sessionFn, panchayathsFn, navigate]);

  const maxWards = useMemo(() => {
    return panchayaths.find((p) => p.id === panchayathId)?.wardCount ?? 50;
  }, [panchayaths, panchayathId]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const parsedWard = wardNumber.trim() ? Number(wardNumber) : null;
    if (
      parsedWard !== null &&
      (!Number.isInteger(parsedWard) || parsedWard < 1 || parsedWard > maxWards)
    ) {
      toast.error(`1 മുതൽ ${maxWards} വരെയുള്ള വാർഡ് നമ്പർ നൽകുക`);
      return;
    }

    setSaving(true);
    try {
      const res = await updateFn({
        data: {
          fullName: fullName.trim(),
          panchayathId: panchayathId || null,
          wardNumber: parsedWard,
        },
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("പ്രൊഫൈൽ അപ്ഡേറ്റ് ചെയ്തു (Profile updated)");
    } catch {
      toast.error("അപ്ഡേറ്റ് ചെയ്യാൻ കഴിഞ്ഞില്ല (Update failed)");
    } finally {
      setSaving(false);
    }
  }

  return (
    <StorefrontShell>
      <div className="mx-auto max-w-2xl space-y-6 px-4 py-8">
        <Button asChild variant="ghost" size="sm">
          <Link to="/customer/account">
            <ArrowLeft className="mr-1.5 size-4" />
            തിരികെ അക്കൗണ്ടിലേക്ക് (Back to Account)
          </Link>
        </Button>

        {loading ? (
          <div className="flex min-h-[240px] items-center justify-center">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <Card className="rounded-2xl">
            <CardHeader>
              <CardTitle>പ്രൊഫൈൽ (Edit Profile)</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="prof-phone">മൊബൈൽ നമ്പർ (Mobile)</Label>
                  <Input id="prof-phone" value={phone} disabled />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prof-name">പേര് (Full Name)</Label>
                  <Input
                    id="prof-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    minLength={2}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prof-panchayath">പഞ്ചായത്ത് (Panchayath)</Label>
                  <Select
                    value={panchayathId || "none"}
                    onValueChange={(val) =>
                      setPanchayathId(val === "none" ? "" : val)
                    }
                  >
                    <SelectTrigger id="prof-panchayath">
                      <SelectValue placeholder="പഞ്ചായത്ത് തിരഞ്ഞെടുക്കുക" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">തിരഞ്ഞെടുത്തിട്ടില്ല (Not set)</SelectItem>
                      {panchayaths.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name} ({p.district})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prof-ward">വാർഡ് നമ്പർ (Ward Number)</Label>
                  <Input
                    id="prof-ward"
                    type="number"
                    min={1}
                    max={maxWards}
                    value={wardNumber}
                    onChange={(e) => setWardNumber(e.target.value)}
                    placeholder={`1 – ${maxWards}`}
                  />
                </div>

                <Button type="submit" disabled={saving} className="rounded-full">
                  {saving ? (
                    <Loader2 className="mr-2 size-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 size-4" />
                  )}
                  സേവ് ചെയ്യുക (Save Changes)
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </StorefrontShell>
  );
}
