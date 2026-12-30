import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, MapPin, Pencil, Plus, Save } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { canManageStitching } from "@/lib/roles";
import {
  listStaffCollectionPoints,
  upsertStaffCollectionPoint,
} from "@/lib/stitching/stitching.functions";
import type { AdminCollectionPointView } from "@/lib/stitching/types";

export const Route = createFileRoute("/_authenticated/stitching/collection-points")({
  head: () => ({
    meta: [
      { title: "കളക്ഷൻ പോയിന്റുകൾ (Collection Points) | THAIKO" },
      {
        name: "description",
        content: "Manage fabric drop-off collection points for Thaiko stitching bookings.",
      },
      { property: "og:title", content: "THAIKO – Collection Points" },
      {
        property: "og:description",
        content: "Create and update fabric collection points for customer drop-offs.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StaffCollectionPointsPage,
});

const EMPTY_FORM = {
  id: "",
  nameMl: "",
  nameEn: "",
  wardNumber: "",
  address: "",
  contactPhone: "",
  openingHours: "",
  sortOrder: "0",
  isActive: true,
};

function StaffCollectionPointsPage() {
  const { me } = Route.useRouteContext();
  const allowed = canManageStitching(me.roles);

  const listFn = useServerFn(listStaffCollectionPoints);
  const upsertFn = useServerFn(upsertStaffCollectionPoint);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [points, setPoints] = useState<AdminCollectionPointView[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);

  async function loadPoints() {
    setLoading(true);
    try {
      const res = await listFn();
      if (!res.ok) {
        toast.error(res.error ?? "കളക്ഷൻ പോയിന്റുകൾ ലഭ്യമാക്കാൻ കഴിഞ്ഞില്ല");
        return;
      }
      setPoints(res.points);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!allowed) {
      setLoading(false);
      return;
    }
    void loadPoints();
  }, [allowed]);

  function startEdit(pt: AdminCollectionPointView) {
    setForm({
      id: pt.id,
      nameMl: pt.nameMl,
      nameEn: pt.nameEn,
      wardNumber: pt.wardNumber != null ? String(pt.wardNumber) : "",
      address: pt.address,
      contactPhone: pt.contactPhone ?? "",
      openingHours: pt.openingHours ?? "",
      sortOrder: String(pt.sortOrder),
      isActive: pt.isActive,
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await upsertFn({
        data: {
          ...(form.id ? { id: form.id } : {}),
          nameMl: form.nameMl.trim(),
          nameEn: form.nameEn.trim(),
          wardNumber: form.wardNumber.trim() ? Number(form.wardNumber) : null,
          address: form.address.trim(),
          contactPhone: form.contactPhone.trim() || null,
          openingHours: form.openingHours.trim() || null,
          sortOrder: form.sortOrder.trim() ? Number(form.sortOrder) : 0,
          isActive: form.isActive,
        },
      });
      if (!res.ok) {
        toast.error(res.error ?? "കളക്ഷൻ പോയിന്റ് സേവ് ചെയ്യാൻ കഴിഞ്ഞില്ല");
        return;
      }
      toast.success(form.id ? "കളക്ഷൻ പോയിന്റ് അപ്ഡേറ്റ് ചെയ്തു" : "പുതിയ കളക്ഷൻ പോയിന്റ് ചേർത്തു");
      setForm(EMPTY_FORM);
      await loadPoints();
    } catch {
      toast.error("വിവരങ്ങൾ ശരിയായി നൽകുക (Check collection point inputs)");
    } finally {
      setSaving(false);
    }
  }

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
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground">
          <MapPin className="size-6 text-primary" />
          കളക്ഷൻ പോയിന്റുകൾ (Collection Points)
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          ഉപഭോക്താക്കൾക്ക് തുണി നൽകാവുന്ന പോയിന്റുകൾ ചേർക്കുകയും പുതുക്കുകയും ചെയ്യുക.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button asChild size="sm" variant="outline">
          <Link to="/stitching/bookings">ബുക്കിംഗുകൾ (Bookings)</Link>
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link to="/stitching/pricing">നിരക്കുകൾ (Pricing)</Link>
        </Button>
        <Button asChild size="sm">
          <Link to="/stitching/collection-points">കളക്ഷൻ പോയിന്റുകൾ (Collection Points)</Link>
        </Button>
      </div>

      <Card className="rounded-2xl">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">
            {form.id ? "പോയിന്റ് തിരുത്തുക (Edit Point)" : "പുതിയ പോയിന്റ് ചേർക്കുക (Add Point)"}
          </CardTitle>
          {form.id ? (
            <Button variant="ghost" size="sm" onClick={() => setForm(EMPTY_FORM)}>
              <Plus className="mr-1 size-4" />
              പുതിയത് (New)
            </Button>
          ) : null}
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="nameMl">പേര് മലയാളം (Name ML)</Label>
              <Input
                id="nameMl"
                required
                value={form.nameMl}
                onChange={(e) => setForm({ ...form, nameMl: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="nameEn">പേര് ഇംഗ്ലീഷ് (Name EN)</Label>
              <Input
                id="nameEn"
                required
                value={form.nameEn}
                onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="address">വിലാസം (Address)</Label>
              <Textarea
                id="address"
                required
                rows={2}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="wardNumber">വാർഡ് നമ്പർ (Ward)</Label>
              <Input
                id="wardNumber"
                type="number"
                min="1"
                max="200"
                value={form.wardNumber}
                onChange={(e) => setForm({ ...form, wardNumber: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contactPhone">ഫോൺ (Contact Phone)</Label>
              <Input
                id="contactPhone"
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="openingHours">സമയം (Opening Hours)</Label>
              <Input
                id="openingHours"
                value={form.openingHours}
                onChange={(e) => setForm({ ...form, openingHours: e.target.value })}
                placeholder="9:00 AM - 6:00 PM"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sortOrder">ക്രമം (Sort Order)</Label>
              <Input
                id="sortOrder"
                type="number"
                min="0"
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              />
              സജീവം (Active)
            </label>
            <div className="md:col-span-2">
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : (
                  <Save className="mr-2 size-4" />
                )}
                സേവ് ചെയ്യുക (Save Point)
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 size-5 animate-spin" />
          ലോഡ് ചെയ്യുന്നു... (Loading...)
        </div>
      ) : (
        <div className="space-y-3">
          {points.map((pt) => (
            <Card key={pt.id} className="rounded-2xl">
              <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-5">
                <div className="space-y-1 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-foreground">
                      {pt.nameMl} ({pt.nameEn})
                    </span>
                    <Badge variant={pt.isActive ? "secondary" : "destructive"}>
                      {pt.isActive ? "സജീവം (Active)" : "നിർജ്ജീവം (Inactive)"}
                    </Badge>
                  </div>
                  <p className="text-muted-foreground">{pt.address}</p>
                  <p className="text-xs text-muted-foreground">
                    വാർഡ്: {pt.wardNumber ?? "—"} · ഫോൺ: {pt.contactPhone ?? "—"} ·{" "}
                    {pt.openingHours ?? "—"}
                  </p>
                </div>
                <Button size="sm" variant="outline" onClick={() => startEdit(pt)}>
                  <Pencil className="mr-2 size-4" />
                  തിരുത്തുക (Edit)
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
