import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { IndianRupee, Loader2, Pencil, Plus, Save } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { canManageStitching } from "@/lib/roles";
import {
  listStaffStitchingPricing,
  upsertStaffStitchingPricing,
} from "@/lib/stitching/stitching.functions";
import {
  COLLECTION_METHOD_LABELS,
  COLLECTION_METHODS,
  type CollectionMethod,
  type StitchingPricingView,
} from "@/lib/stitching/types";

export const Route = createFileRoute("/_authenticated/stitching/pricing")({
  head: () => ({
    meta: [
      { title: "തയ്യൽ നിരക്കുകൾ (Stitching Pricing) | THAIKO" },
      {
        name: "description",
        content: "Configure stitching base prices by model, category, or collection method.",
      },
      { property: "og:title", content: "THAIKO – Stitching Pricing" },
      {
        property: "og:description",
        content: "Admin pricing management for Thaiko stitching services.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StaffStitchingPricingPage,
});

type PricingType = "model" | "category" | "collection";

const EMPTY_FORM = {
  id: "" as string,
  pricingType: "model" as PricingType,
  modelId: "",
  categoryId: "",
  collectionMethod: "home_pickup" as CollectionMethod,
  baseStitchingPrice: "",
  collectionCharge: "",
  additionalCharge: "0",
  labelMl: "",
  labelEn: "",
  isActive: true,
  notes: "",
};

function StaffStitchingPricingPage() {
  const { me } = Route.useRouteContext();
  const allowed = canManageStitching(me.roles);

  const listFn = useServerFn(listStaffStitchingPricing);
  const upsertFn = useServerFn(upsertStaffStitchingPricing);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [items, setItems] = useState<StitchingPricingView[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);

  async function loadPricing() {
    setLoading(true);
    try {
      const res = await listFn();
      if (!res.ok) {
        toast.error(res.error ?? "Pricing ലഭ്യമാക്കാൻ കഴിഞ്ഞില്ല");
        return;
      }
      setItems(res.items);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!allowed) {
      setLoading(false);
      return;
    }
    void loadPricing();
  }, [allowed]);

  function startEdit(item: StitchingPricingView) {
    setForm({
      id: item.id,
      pricingType: item.pricingType,
      modelId: item.modelId ?? "",
      categoryId: item.categoryId ?? "",
      collectionMethod: item.collectionMethod ?? "home_pickup",
      baseStitchingPrice: item.baseStitchingPrice != null ? String(item.baseStitchingPrice) : "",
      collectionCharge: item.collectionCharge != null ? String(item.collectionCharge) : "",
      additionalCharge: String(item.additionalCharge ?? 0),
      labelMl: item.labelMl ?? "",
      labelEn: item.labelEn ?? "",
      isActive: item.isActive,
      notes: item.notes ?? "",
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await upsertFn({
        data: {
          ...(form.id ? { id: form.id } : {}),
          pricingType: form.pricingType,
          modelId: form.pricingType === "model" ? form.modelId.trim() || null : null,
          categoryId: form.pricingType === "category" ? form.categoryId.trim() || null : null,
          collectionMethod: form.pricingType === "collection" ? form.collectionMethod : null,
          baseStitchingPrice:
            form.pricingType !== "collection" && form.baseStitchingPrice.trim()
              ? Number(form.baseStitchingPrice)
              : null,
          collectionCharge:
            form.pricingType === "collection" && form.collectionCharge.trim()
              ? Number(form.collectionCharge)
              : null,
          additionalCharge: form.additionalCharge.trim() ? Number(form.additionalCharge) : 0,
          ...(form.labelMl.trim() ? { labelMl: form.labelMl.trim() } : {}),
          ...(form.labelEn.trim() ? { labelEn: form.labelEn.trim() } : {}),
          isActive: form.isActive,
          ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
        },
      });
      if (!res.ok) {
        toast.error(res.error ?? "Pricing സേവ് ചെയ്യാൻ കഴിഞ്ഞില്ല");
        return;
      }
      toast.success(form.id ? "നിരക്ക് അപ്ഡേറ്റ് ചെയ്തു (Updated)" : "പുതിയ നിരക്ക് ചേർത്തു (Added)");
      setForm(EMPTY_FORM);
      await loadPricing();
    } catch {
      toast.error("വിവരങ്ങൾ ശരിയായി നൽകുക (Check pricing inputs)");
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
          <IndianRupee className="size-6 text-primary" />
          തയ്യൽ നിരക്കുകൾ (Stitching Pricing)
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          പുതിയ നിരക്കുകൾ പഴയ ബുക്കിംഗ് snapshot-കളെ ബാധിക്കില്ല.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button asChild size="sm" variant="outline">
          <Link to="/stitching/bookings">ബുക്കിംഗുകൾ (Bookings)</Link>
        </Button>
        <Button asChild size="sm">
          <Link to="/stitching/pricing">നിരക്കുകൾ (Pricing)</Link>
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link to="/stitching/collection-points">കളക്ഷൻ പോയിന്റുകൾ (Collection Points)</Link>
        </Button>
      </div>

      <Card className="rounded-2xl">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">
            {form.id ? "നിരക്ക് തിരുത്തുക (Edit Pricing)" : "പുതിയ നിരക്ക് ചേർക്കുക (Add Pricing)"}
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
              <Label htmlFor="pricingType">തരം (Pricing Type)</Label>
              <select
                id="pricingType"
                value={form.pricingType}
                onChange={(e) => setForm({ ...form, pricingType: e.target.value as PricingType })}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
              >
                <option value="model">മോഡൽ (Model)</option>
                <option value="category">വിഭാഗം (Category)</option>
                <option value="collection">കളക്ഷൻ (Collection)</option>
              </select>
            </div>

            {form.pricingType === "model" ? (
              <div className="space-y-2">
                <Label htmlFor="modelId">മോഡൽ ID (Model ID)</Label>
                <Input
                  id="modelId"
                  required
                  value={form.modelId}
                  onChange={(e) => setForm({ ...form, modelId: e.target.value })}
                />
              </div>
            ) : null}

            {form.pricingType === "category" ? (
              <div className="space-y-2">
                <Label htmlFor="categoryId">വിഭാഗം ID (Category ID)</Label>
                <Input
                  id="categoryId"
                  required
                  value={form.categoryId}
                  onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                />
              </div>
            ) : null}

            {form.pricingType === "collection" ? (
              <div className="space-y-2">
                <Label htmlFor="collectionMethod">കളക്ഷൻ രീതി (Collection Method)</Label>
                <select
                  id="collectionMethod"
                  value={form.collectionMethod}
                  onChange={(e) =>
                    setForm({ ...form, collectionMethod: e.target.value as CollectionMethod })
                  }
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                >
                  {COLLECTION_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {COLLECTION_METHOD_LABELS[m].ml} ({COLLECTION_METHOD_LABELS[m].en})
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            {form.pricingType !== "collection" ? (
              <div className="space-y-2">
                <Label htmlFor="baseStitchingPrice">തയ്യൽ നിരക്ക് ₹ (Base Price)</Label>
                <Input
                  id="baseStitchingPrice"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={form.baseStitchingPrice}
                  onChange={(e) => setForm({ ...form, baseStitchingPrice: e.target.value })}
                />
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="collectionCharge">കളക്ഷൻ ചാർജ് ₹ (Collection Charge)</Label>
                <Input
                  id="collectionCharge"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={form.collectionCharge}
                  onChange={(e) => setForm({ ...form, collectionCharge: e.target.value })}
                />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="additionalCharge">അധിക നിരക്ക് ₹ (Additional Charge)</Label>
              <Input
                id="additionalCharge"
                type="number"
                min="0"
                step="0.01"
                value={form.additionalCharge}
                onChange={(e) => setForm({ ...form, additionalCharge: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="labelMl">ലേബൽ മലയാളം (Label ML)</Label>
              <Input
                id="labelMl"
                value={form.labelMl}
                onChange={(e) => setForm({ ...form, labelMl: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="labelEn">ലേബൽ ഇംഗ്ലീഷ് (Label EN)</Label>
              <Input
                id="labelEn"
                value={form.labelEn}
                onChange={(e) => setForm({ ...form, labelEn: e.target.value })}
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="notes">കുറിപ്പുകൾ (Notes)</Label>
              <Textarea
                id="notes"
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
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
                സേവ് ചെയ്യുക (Save Pricing)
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
          {items.map((item) => (
            <Card key={item.id} className="rounded-2xl">
              <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-5">
                <div className="space-y-1 text-sm">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{item.pricingType}</Badge>
                    <Badge variant={item.isActive ? "secondary" : "destructive"}>
                      {item.isActive ? "സജീവം (Active)" : "നിർജ്ജീവം (Inactive)"}
                    </Badge>
                  </div>
                  <p className="font-semibold text-foreground">
                    {item.labelMl || item.labelEn || item.modelId || item.categoryId || item.collectionMethod}
                  </p>
                  <p className="text-muted-foreground">
                    {item.pricingType === "collection"
                      ? `കളക്ഷൻ: ₹${item.collectionCharge ?? 0}`
                      : `തയ്യൽ: ₹${item.baseStitchingPrice ?? 0}`}{" "}
                    · അധികം: ₹{item.additionalCharge}
                  </p>
                </div>
                <Button size="sm" variant="outline" onClick={() => startEdit(item)}>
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
