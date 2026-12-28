import { createFileRoute, redirect } from "@tanstack/react-router";
import { ChevronDown, ChevronUp, Loader2, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { LoadError, PageHeader } from "@/components/page-header";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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

interface SubcategoryRow {
  id: string;
  category_id: string;
  name_en: string;
  name_ml: string;
  sort_order: number;
  is_active: boolean;
}

function table(name: "garment_categories" | "garment_subcategories") {
  return (supabase as unknown as {
    from: (tableName: string) => ReturnType<typeof supabase.from>;
  }).from(name);
}

function toSlug(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const Route = createFileRoute("/_authenticated/categories")({
  beforeLoad: ({ context }) => {
    if (!canManageGarmentModels(context.me.roles)) throw redirect({ to: "/dashboard" });
  },
  head: () => ({
    meta: pageMeta(
      "വിഭാഗങ്ങൾ (Garment Categories) – THAIKO",
      "Manage garment categories, sub-categories and model code prefixes in Thaiko.",
    ),
  }),
  component: CategoriesPage,
});

function CategoriesPage() {
  const { me } = Route.useRouteContext();
  const canEdit = canManageGarmentModels(me.roles);

  const [rows, setRows] = useState<CategoryRow[]>([]);
  const [subcategories, setSubcategories] = useState<SubcategoryRow[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>("churidar");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const [nameMl, setNameMl] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [codePrefix, setCodePrefix] = useState("");
  const [saving, setSaving] = useState(false);

  const [subMl, setSubMl] = useState("");
  const [subEn, setSubEn] = useState("");
  const [savingSub, setSavingSub] = useState(false);
  const [deletingCat, setDeletingCat] = useState<CategoryRow | null>(null);
  const [deletingSub, setDeletingSub] = useState<SubcategoryRow | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    const [catRes, subRes] = await Promise.all([
      table("garment_categories")
        .select("id, name_en, name_ml, code_prefix, sort_order, is_active")
        .order("sort_order", { ascending: true })
        .order("name_en", { ascending: true }),
      table("garment_subcategories")
        .select("id, category_id, name_en, name_ml, sort_order, is_active")
        .order("sort_order", { ascending: true })
        .order("name_en", { ascending: true }),
    ]);

    setLoading(false);
    if (catRes.error || subRes.error) {
      setFailed(true);
      return;
    }
    setRows((catRes.data ?? []) as unknown as CategoryRow[]);
    setSubcategories((subRes.data ?? []) as unknown as SubcategoryRow[]);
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
    const { error } = await table("garment_categories").insert({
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
    const { error } = await table("garment_categories")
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

  async function handleDelete(row: CategoryRow): Promise<boolean> {
    try {
      const { error } = await table("garment_categories").delete().eq("id", row.id);
      if (error) {
        toast.error("വിഭാഗം നീക്കം ചെയ്യാൻ കഴിഞ്ഞില്ല (Could not delete category)");
        return false;
      }
      setRows((prev) => prev.filter((item) => item.id !== row.id));
      setSubcategories((prev) => prev.filter((item) => item.category_id !== row.id));
      toast.success("വിഭാഗം നീക്കം ചെയ്തു (Category deleted)");
      return true;
    } catch {
      toast.error("വിഭാഗം നീക്കം ചെയ്യാൻ കഴിഞ്ഞില്ല (Could not delete category)");
      return false;
    }
  }

  async function confirmDeleteCategory() {
    if (!deletingCat || deleteBusy) return;
    setDeleteBusy(true);
    try {
      if (await handleDelete(deletingCat)) setDeletingCat(null);
    } finally {
      setDeleteBusy(false);
    }
  }

  async function handleAddSub(event: FormEvent<HTMLFormElement>, categoryId: string) {
    event.preventDefault();
    if (!subMl.trim() || !subEn.trim()) {
      toast.error("സബ് വിഭാഗത്തിന്റെ പേരുകൾ നൽകുക (Enter Malayalam and English names)");
      return;
    }
    const existingCount = subcategories.filter((s) => s.category_id === categoryId).length;
    setSavingSub(true);
    const { error } = await table("garment_subcategories").insert({
      category_id: categoryId,
      name_ml: subMl.trim(),
      name_en: subEn.trim(),
      sort_order: existingCount + 1,
      is_active: true,
    } as never);
    setSavingSub(false);

    if (error) {
      toast.error("സബ് വിഭാഗം ചേർക്കാൻ കഴിഞ്ഞില്ല (Could not add sub-category)");
      return;
    }
    setSubMl("");
    setSubEn("");
    toast.success("സബ് വിഭാഗം ചേർത്തു (Sub-category added)");
    void load();
  }

  async function toggleSubActive(sub: SubcategoryRow) {
    const { error } = await table("garment_subcategories")
      .update({ is_active: !sub.is_active } as never)
      .eq("id", sub.id);
    if (error) {
      toast.error("അപ്ഡേറ്റ് ചെയ്യാൻ കഴിഞ്ഞില്ല (Could not update sub-category)");
      return;
    }
    setSubcategories((prev) =>
      prev.map((item) => (item.id === sub.id ? { ...item, is_active: !sub.is_active } : item)),
    );
  }

  async function handleDeleteSub(sub: SubcategoryRow): Promise<boolean> {
    try {
      const { error } = await table("garment_subcategories").delete().eq("id", sub.id);
      if (error) {
        toast.error("നീക്കം ചെയ്യാൻ കഴിഞ്ഞില്ല (Could not delete sub-category)");
        return false;
      }
      setSubcategories((prev) => prev.filter((item) => item.id !== sub.id));
      toast.success("സബ് വിഭാഗം നീക്കം ചെയ്തു (Sub-category deleted)");
      return true;
    } catch {
      toast.error("നീക്കം ചെയ്യാൻ കഴിഞ്ഞില്ല (Could not delete sub-category)");
      return false;
    }
  }

  async function confirmDeleteSubcategory() {
    if (!deletingSub || deleteBusy) return;
    setDeleteBusy(true);
    try {
      if (await handleDeleteSub(deletingSub)) setDeletingSub(null);
    } finally {
      setDeleteBusy(false);
    }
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
        subtitle="Garment Categories, Sub-categories & code prefixes"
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
        <div className="space-y-3">
          {rows.map((row) => {
            const subs = subcategories.filter((s) => s.category_id === row.id);
            const isOpen = expandedId === row.id;

            return (
              <div key={row.id} className="rounded-2xl border bg-card p-4">
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setExpandedId(isOpen ? null : row.id);
                      setSubMl("");
                      setSubEn("");
                    }}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    {isOpen ? (
                      <ChevronUp className="size-4 shrink-0 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">
                        {row.name_ml}{" "}
                        <span className="font-normal text-muted-foreground">({row.name_en})</span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Code: <span className="font-medium text-foreground">{row.code_prefix}</span>
                        {" · "}
                        {subs.length} sub-categories
                        {row.is_active ? "" : " · Inactive"}
                      </p>
                    </div>
                  </button>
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
                      onClick={() => setDeletingCat(row)}
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                </div>

                {isOpen ? (
                  <div className="mt-4 space-y-3 border-t pt-4">
                    <p className="text-xs font-medium text-muted-foreground">
                      സബ് വിഭാഗങ്ങൾ (Sub-categories under {row.name_en})
                    </p>

                    {subs.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        ഇതുവരെ സബ് വിഭാഗങ്ങളൊന്നുമില്ല (No sub-categories yet).
                      </p>
                    ) : (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {subs.map((sub) => (
                          <div
                            key={sub.id}
                            className="flex items-center justify-between gap-2 rounded-xl border bg-background px-3 py-2"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-foreground">
                                {sub.name_ml}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">
                                {sub.name_en}
                                {sub.is_active ? "" : " · Inactive"}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => void toggleSubActive(sub)}
                              >
                                {sub.is_active ? "നിർജ്ജീവം" : "സജീവം"}
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Delete ${sub.name_en}`}
                                onClick={() => setDeletingSub(sub)}
                              >
                                <Trash2 className="size-4 text-destructive" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <form
                      onSubmit={(e) => void handleAddSub(e, row.id)}
                      className="grid gap-2 pt-1 sm:grid-cols-[1fr_1fr_auto]"
                    >
                      <Input
                        value={subMl}
                        onChange={(e) => setSubMl(e.target.value)}
                        placeholder="സ്ലീവ്‌ലെസ് (Malayalam)"
                        required
                      />
                      <Input
                        value={subEn}
                        onChange={(e) => setSubEn(e.target.value)}
                        placeholder="Sleeveless (English)"
                        required
                      />
                      <Button type="submit" disabled={savingSub} size="sm" className="h-10">
                        {savingSub ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Plus className="size-4" />
                        )}
                        ചേർക്കുക
                      </Button>
                    </form>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      <AlertDialog
        open={deletingCat !== null}
        onOpenChange={(open) => {
          if (!open && !deleteBusy) setDeletingCat(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>വിഭാഗം നീക്കണോ? (Delete category?)</AlertDialogTitle>
            <AlertDialogDescription>
              {deletingCat?.name_ml} ({deletingCat?.name_en}) ഈ വിഭാഗം നീക്കം ചെയ്യപ്പെടും · This category will
              be removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteBusy}>വേണ്ട (Cancel)</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteBusy}
              onClick={(event) => {
                event.preventDefault();
                void confirmDeleteCategory();
              }}
            >
              {deleteBusy ? "നീക്കുന്നു… (Deleting…)" : "നീക്കുക (Delete)"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={deletingSub !== null}
        onOpenChange={(open) => {
          if (!open && !deleteBusy) setDeletingSub(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>സബ് വിഭാഗം നീക്കണോ? (Delete sub-category?)</AlertDialogTitle>
            <AlertDialogDescription>
              {deletingSub?.name_ml} ({deletingSub?.name_en}) ഈ സബ് വിഭാഗം നീക്കം ചെയ്യപ്പെടും · This
              sub-category will be removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteBusy}>വേണ്ട (Cancel)</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteBusy}
              onClick={(event) => {
                event.preventDefault();
                void confirmDeleteSubcategory();
              }}
            >
              {deleteBusy ? "നീക്കുന്നു… (Deleting…)" : "നീക്കുക (Delete)"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
