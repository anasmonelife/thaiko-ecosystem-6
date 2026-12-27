import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { Copy, Eye, LayoutGrid, List, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ModelPreview } from "@/components/garments/model-preview";
import { formatDate } from "@/components/garments/preview-publish-step";
import { StatusBadge } from "@/components/garments/status-badge";
import { PageHeader } from "@/components/page-header";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { bi } from "@/lib/bilingual";
import {
  canManageGarmentModels,
  CATEGORIES,
  categoryOf,
  duplicateModel,
  STATUSES,
  versionLabel,
  type GarmentModel,
} from "@/lib/garment-models";
import { deleteGarmentModel, upsertGarmentModel, useGarmentModels } from "@/lib/garment-store";
import { pageMeta } from "@/lib/head";
import { cn } from "@/lib/utils";

type LibrarySearch = { q?: string; category?: string; status?: string; view?: "list" };

export const Route = createFileRoute("/_authenticated/models/")({
  validateSearch: (search: Record<string, unknown>): LibrarySearch => {
    const result: LibrarySearch = {};
    const q = search["q"];
    const category = search["category"];
    const status = search["status"];
    if (typeof q === "string" && q) result.q = q;
    if (typeof category === "string" && category) result.category = category;
    if (typeof status === "string" && status) result.status = status;
    if (search["view"] === "list") result.view = "list";
    return result;
  },
  beforeLoad: ({ context }) => {
    if (!canManageGarmentModels(context.me.roles)) throw redirect({ to: "/dashboard" });
  },
  head: () => ({
    meta: pageMeta(
      "വസ്ത്ര മോഡലുകൾ (Garment Models) – THAIKO",
      "Garment model library: search, filter, create, edit, duplicate and publish stitching models.",
    ),
  }),
  component: ModelLibraryPage,
});

const ALL = "all";

function ModelLibraryPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const models = useGarmentModels();
  const [text, setText] = useState(search.q ?? "");
  const [viewing, setViewing] = useState<GarmentModel | null>(null);
  const [deleting, setDeleting] = useState<GarmentModel | null>(null);

  const category = search.category ?? "";
  const status = search.status ?? "";
  const listView = search.view === "list";

  function apply(next: { q: string; category: string; status: string; list: boolean }) {
    const result: LibrarySearch = {};
    if (next.q) result.q = next.q;
    if (next.category) result.category = next.category;
    if (next.status) result.status = next.status;
    if (next.list) result.view = "list";
    void navigate({ to: ".", replace: true, search: result });
  }
  const currentFilters = { q: text.trim(), category, status, list: listView };

  const needle = (search.q ?? "").trim().toLowerCase();
  const visible = models.filter((model) => {
    if (category && model.category !== category) return false;
    if (status && model.status !== status) return false;
    if (!needle) return true;
    const info = categoryOf(model.category);
    return [model.name, model.code, info.en, info.ml].some((value) =>
      value.toLowerCase().includes(needle),
    );
  });

  function handleDuplicate(model: GarmentModel) {
    const copy = duplicateModel(
      model,
      models.map((item) => item.code),
      new Date().toISOString(),
      () => crypto.randomUUID(),
    );
    if (upsertGarmentModel(copy)) {
      toast.success(bi("പകർപ്പ് ഡ്രാഫ്റ്റായി ചേർത്തു", `Copy added as draft ${copy.code}`));
    } else {
      toast.error(bi("പകർപ്പ് ഉണ്ടാക്കാനായില്ല", "Could not duplicate: this browser is out of space"));
    }
  }

  function handleDelete() {
    if (!deleting) return;
    if (deleteGarmentModel(deleting.id)) {
      toast.success(bi("മോഡൽ നീക്കി", "Model deleted"));
    } else {
      toast.error(bi("നീക്കാനായില്ല", "Could not delete"));
    }
    setDeleting(null);
  }

  return (
    <>
      <PageHeader
        title="വസ്ത്ര മോഡലുകൾ"
        subtitle={`Garment Model Library · ${models.length} models`}
        action={
          <Button asChild size="lg">
            <Link to="/models/new">
              <Plus className="size-5" /> {bi("പുതിയ മോഡൽ", "New Model")}
            </Link>
          </Button>
        }
      />

      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem_auto]">
          <div className="relative min-w-0">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                apply({ ...currentFilters, q: event.target.value.trim() });
              }}
              placeholder="പേര് അല്ലെങ്കിൽ കോഡ് തിരയുക · Search name or code"
              aria-label={bi("മോഡൽ തിരയുക", "Search models")}
              className="h-11 pl-9"
            />
          </div>
          <Select
            value={category || ALL}
            onValueChange={(value) => apply({ ...currentFilters, category: value === ALL ? "" : value })}
          >
            <SelectTrigger className="h-11" aria-label={bi("വിഭാഗം", "Category")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>എല്ലാ വിഭാഗങ്ങളും · All categories</SelectItem>
              {CATEGORIES.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.ml} · {item.en}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div
            role="group"
            aria-label={bi("കാഴ്ച", "View")}
            className="grid grid-cols-2 overflow-hidden rounded-lg border bg-card"
          >
            <button
              type="button"
              aria-pressed={!listView}
              aria-label="Grid view"
              onClick={() => apply({ ...currentFilters, list: false })}
              className={cn(
                "flex h-11 items-center justify-center px-3",
                !listView ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent",
              )}
            >
              <LayoutGrid className="size-5" />
            </button>
            <button
              type="button"
              aria-pressed={listView}
              aria-label="List view"
              onClick={() => apply({ ...currentFilters, list: true })}
              className={cn(
                "flex h-11 items-center justify-center px-3",
                listView ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent",
              )}
            >
              <List className="size-5" />
            </button>
          </div>
        </div>

        <div role="group" aria-label={bi("നില", "Status")} className="flex flex-wrap gap-2">
          {[{ id: "", ml: "എല്ലാം", en: "All" }, ...STATUSES].map((item) => {
            const active = status === item.id;
            return (
              <button
                key={item.id || ALL}
                type="button"
                aria-pressed={active}
                onClick={() => apply({ ...currentFilters, status: item.id })}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-card text-muted-foreground hover:bg-accent",
                )}
              >
                {item.ml} · {item.en}
              </button>
            );
          })}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed bg-card p-8 text-center">
          <p className="text-lg font-semibold text-foreground">
            {models.length === 0 ? "മോഡലുകൾ ഒന്നും ചേർത്തിട്ടില്ല" : "യോജിക്കുന്ന മോഡലുകൾ ഇല്ല"}
          </p>
          <p className="text-sm text-muted-foreground">
            {models.length === 0 ? "No garment models yet." : "No models match these filters."}
          </p>
        </div>
      ) : (
        <ul
          aria-label="Garment models"
          className={cn("mt-5 grid gap-4", listView ? "grid-cols-1" : "grid-cols-2 lg:grid-cols-3")}
        >
          {visible.map((model, index) => (
            <ModelCard
              key={model.id}
              model={model}
              listView={listView}
              eager={index < 3}
              onView={() => setViewing(model)}
              onDuplicate={() => handleDuplicate(model)}
              onDelete={() => setDeleting(model)}
            />
          ))}
        </ul>
      )}

      <Dialog open={viewing !== null} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{viewing?.name}</DialogTitle>
            <DialogDescription>
              {viewing ? `${viewing.code} · ${versionLabel(viewing)}` : ""}
            </DialogDescription>
          </DialogHeader>
          {viewing ? <ModelPreview model={viewing} /> : null}
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{bi("ഈ മോഡൽ നീക്കണോ?", "Delete this model?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting?.name} ({deleting?.code}) സ്ഥിരമായി നീക്കപ്പെടും · This model will be removed
              permanently.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{bi("വേണ്ട", "Cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>{bi("നീക്കുക", "Delete")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function ModelCard({
  model,
  listView,
  eager,
  onView,
  onDuplicate,
  onDelete,
}: {
  model: GarmentModel;
  listView: boolean;
  eager: boolean;
  onView: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const category = categoryOf(model.category);
  const label = model.name || "Untitled";
  const actionClass =
    "flex h-10 items-center justify-center rounded-lg border bg-background text-foreground transition-colors hover:bg-accent";

  return (
    <li
      className={cn(
        "overflow-hidden rounded-2xl border bg-card shadow-xs",
        listView ? "grid grid-cols-[5.5rem_minmax(0,1fr)] sm:grid-cols-[7rem_minmax(0,1fr)]" : "flex flex-col",
      )}
    >
      <div className={cn("bg-muted", listView ? "h-full min-h-32" : "aspect-[3/4]")}>
        {model.images.main ? (
          <img
            src={model.images.main}
            alt={label}
            loading={eager ? "eager" : "lazy"}
            className="size-full object-cover"
          />
        ) : (
          <p className="flex size-full items-center justify-center p-2 text-center text-xs text-muted-foreground">
            ചിത്രം ഇല്ല · No image
          </p>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-muted-foreground">
            {category.ml} · {category.en}
          </p>
          <h2 className="line-clamp-2 font-semibold text-foreground">{label}</h2>
          <p className="text-xs text-muted-foreground">
            {model.code} · {versionLabel(model)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <StatusBadge status={model.status} />
        </div>
        <p className="text-xs text-muted-foreground">
          {model.measurements.length} അളവുകൾ · {formatDate(model.updatedAt)}
        </p>
        <div className="mt-auto grid grid-cols-4 gap-1.5 pt-1">
          <button type="button" onClick={onView} aria-label={`View ${label}`} className={actionClass}>
            <Eye className="size-4" />
          </button>
          <Link
            to="/models/$modelId"
            params={{ modelId: model.id }}
            aria-label={`Edit ${label}`}
            className={actionClass}
          >
            <Pencil className="size-4" />
          </Link>
          <button
            type="button"
            onClick={onDuplicate}
            aria-label={`Duplicate ${label}`}
            className={actionClass}
          >
            <Copy className="size-4" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete ${label}`}
            className={cn(actionClass, "text-destructive")}
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>
    </li>
  );
}
