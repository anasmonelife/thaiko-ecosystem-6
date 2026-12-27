import { createFileRoute } from "@tanstack/react-router";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { LoadError, PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { canManageGarmentModels } from "@/lib/garment-models";
import { pageMeta } from "@/lib/head";

interface CategoryRow {
  id: string;
  name_en: string;
  name_ml: string;
  code_prefix: string;
  sort_order: number;
  is_active: boolean;
}

// Supabase generated types may not include garment_categories yet.
function table() {
  return (supabase as unknown as {
    from: (name: "garment_categories") => ReturnType<typeof supabase.from>;
  }).from("garment_categories");
}

function toSlug(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const Route = createFileRoute("/_authenticated/categories")({
  head: () => ({
    meta: pageMeta(
      "വിഭാഗങ്ങൾ (Garment Categories) – THAIKO",
      "Manage garment categories and model code prefixes in Thaiko.",
    ),
  }),
  component: CategoriesPage,
});

function CategoriesPage() {
  const { me } = Route.useRouteContext();
  const canEdit = canManageGarmentModels(me.roles);

  const [rows, setRows] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const [nameMl, setNameMl] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [codePrefix, setCodePrefix] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    const { data, error } = await table()
      .select("id, name_en, name_ml, code_prefix, sort_order, is_active")
      .order("sort_order", { ascending: true })
      .order("name_en", { ascending: true });

    setLoading(false);
    if (error) {
      setFailed(true);
      return;
    }
    setRows((data ?? []) as unknown as CategoryRow[]);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = toSlug(nameEn);
    const prefix = codePrefix.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
    if (!id || !nameMl.trim() || prefix.length < 2) {
      toast.error("എല്ലാ വിവരങ്ങളും ശരിയായി നൽകുക (Fill Malayalam name, English name and prefix)");
      return;
    }
    setSaving(true);
    const { error } = await table().insert({
      id,
      name_en: nameEn.trim(),
      name_ml: nameMl.trim(),
      code_prefix: prefix,
      sort_order: rows.length + 1,
      is_active: true,
    } as never);
    setSaving(false);

    if (error) {
      toast.error("വിഭാഗം ചേർക്കാൻ കഴിഞ്ഞില്ല — പേരും കോഡും തനതായിരിക്കണം (Could not add category)");
      return;
    }
    setNameMl("");
    setNameEn("");
    setCodePrefix("");
    toast.success("വിഭാഗം ചേർത്തു (Category added)");
    void load();
  }

  async function toggleActive(row: CategoryRow) {
    const { error } = await table()
      .update({ is_active: !row.is_active } as never)
      .eq("id", row.id);
    if (error) {
      toast.error("അപ്ഡേറ്റ് ചെയ്യാൻ കഴിഞ്ഞില്ല (Could not update category)");
      return;
    }
    setRows((prev) =>
      prev.map((item) => (item.id === row.id ? { ...item, is_active: !row.is_active } : item)),
    );
  }

  async function handleDelete(row: CategoryRow) {
    const { error } = await table().delete().eq("id", row.id);
    if (error) {
      toast.error("വിഭാഗം നീക്കം ചെയ്യാൻ കഴിഞ്ഞില്ല (Could not delete category)");
      return;
    }
    setRows((prev) => prev.filter((item) => item.id !== row.id));
    toast.success("വിഭാഗം നീക്കം ചെയ്തു (Category deleted)");
  }

  if (!canEdit) {
    return (
      <div className="rounded-2xl border bg-card p-6 text-center">
        <p className="font-semibold text-foreground">അനുമതിയില്ല</p>
        <p className="text-sm text-muted-foreground">
          Only Admins and Fashion Designers can manage garment categories.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="വിഭാഗങ്ങൾ"
        subtitle="Garment Categories & model code prefixes"
      />

      <form onSubmit={handleAdd} className="rounded-2xl border bg-card p-4 sm:p-5">
        <h2 className="text-base font-semibold text-foreground">
          പുതിയ വിഭാഗം ചേർക്കുക (Add Category)
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="cat-ml">മലയാളം പേര് (Malayalam)</Label>
            <Input
              id="cat-ml"
              value={nameMl}
              onChange={(e) => setNameMl(e.target.value)}
              placeholder="ചുരിദാർ"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cat-en">English Name</Label>
            <Input
              id="cat-en"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder="Churidar"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cat-prefix">കോഡ് (Code Prefix)</Label>
            <Input
              id="cat-prefix"
              value={codePrefix}
              onChange={(e) => setCodePrefix(e.target.value.toUpperCase())}
              placeholder="CHU"
              maxLength={5}
              required
            />
          </div>
        </div>
        <Button type="submit" disabled={saving} className="mt-4">
          {saving ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
          ചേർക്കുക (Add)
        </Button>
      </form>

      {failed ? (
        <LoadError onRetry={() => void load()} />
      ) : loading ? (
        <div className="flex items-center justify-center py-10 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {rows.map((row) => (
            <div
              key={row.id}
              className="flex items-center justify-between gap-3 rounded-2xl border bg-card p-4"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-foreground">
                  {row.name_ml}{" "}
                  <span className="font-normal text-muted-foreground">({row.name_en})</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  Code prefix: <span className="font-medium text-foreground">{row.code_prefix}</span>
                  {row.is_active ? "" : " · Inactive"}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void toggleActive(row)}
                >
                  {row.is_active ? "നിർജ്ജീവം" : "സജീവം"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={`Delete ${row.name_en}`}
                  onClick={() => void handleDelete(row)}
                >
                  <Trash2 className="size-4 text-destructive" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
