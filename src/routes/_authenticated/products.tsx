import { createFileRoute, redirect } from "@tanstack/react-router";
import { Eye, Loader2, Pencil, Plus, Search, Star, Trash2, Upload } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { bi } from "@/lib/bilingual";
import { pageMeta } from "@/lib/head";
import { uploadProductImage } from "@/lib/image-file";
import {
  createProduct,
  deleteProduct,
  fetchAllProductCategories,
  fetchAllProducts,
  toggleProductFlag,
  updateProduct,
} from "@/lib/products/store";
import {
  formatINR,
  productFormSchema,
  type Product,
  type ProductCategory,
} from "@/lib/products/types";
import { canManageProducts } from "@/lib/roles";

export const Route = createFileRoute("/_authenticated/products")({
  beforeLoad: ({ context }) => {
    if (!canManageProducts(context.me.roles)) throw redirect({ to: "/dashboard" });
  },
  head: () => ({
    meta: pageMeta(
      "ഉൽപ്പന്നങ്ങൾ (Products) – THAIKO",
      "Manage Thaiko store products, categories, pricing, stock, featured items and previews.",
    ),
  }),
  component: ProductsPage,
});

interface FormState {
  categoryId: string;
  sku: string;
  nameMl: string;
  nameEn: string;
  descriptionMl: string;
  descriptionEn: string;
  price: string;
  salePrice: string;
  stockQty: string;
  images: string[];
  isActive: boolean;
  isFeatured: boolean;
  sortOrder: string;
  stitchingEligible: boolean;
stitchingPrice: string;
}

const EMPTY_FORM: FormState = {
  categoryId: "none",
  sku: "",
  nameMl: "",
  nameEn: "",
  descriptionMl: "",
  descriptionEn: "",
  price: "",
  salePrice: "",
  stockQty: "0",
  images: [],
  isActive: true,
  isFeatured: false,
  sortOrder: "0",
  stitchingEligible: false,
stitchingPrice: "0",
};

function generateNextSku(
  categoryId: string,
  categories: ProductCategory[],
  products: Product[],
): string {
  const cat = categories.find((c) => c.id === categoryId);
  const rawPrefix = (cat?.codePrefix?.trim() || "THK")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  const prefix = rawPrefix || "THK";

  const pattern = new RegExp(`^${prefix}-(\\d+)$`, "i");
  let maxNum = 0;

  for (const p of products) {
    const match = pattern.exec(p.sku.trim());
    if (match?.[1]) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }

  return `${prefix}-${String(maxNum + 1).padStart(3, "0")}`;
}


function ProductsPage() {
  const { me } = Route.useRouteContext();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive" | "featured">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
const [skuManuallyEdited, setSkuManuallyEdited] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
   const [uploading, setUploading] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState("");

  const [previewing, setPreviewing] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const [prods, cats] = await Promise.all([fetchAllProducts(), fetchAllProductCategories()]);
      setProducts(prods);
      setCategories(cats);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, ProductCategory>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (statusFilter === "active" && !p.isActive) return false;
      if (statusFilter === "inactive" && p.isActive) return false;
      if (statusFilter === "featured" && !p.isFeatured) return false;
      if (categoryFilter !== "all" && p.categoryId !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.nameMl.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
      );
    });
  }, [products, query, statusFilter, categoryFilter]);


  
    function openCreate() {
    setEditing(null);
    setSkuManuallyEdited(false);
    setForm({
      ...EMPTY_FORM,
      sku: generateNextSku(EMPTY_FORM.categoryId, categories, products),
    });
    setDialogOpen(true);
  }


  function openEdit(product: Product) {
    setEditing(product);
    setForm({
      categoryId: product.categoryId ?? "none",
      sku: product.sku,
      nameMl: product.nameMl,
      nameEn: product.nameEn,
      descriptionMl: product.descriptionMl,
      descriptionEn: product.descriptionEn,
      price: String(product.price),
      salePrice: product.salePrice === null ? "" : String(product.salePrice),
      stockQty: String(product.stockQty),
      images: product.images,
      isActive: product.isActive,
      isFeatured: product.isFeatured,
      sortOrder: String(product.sortOrder),
            stitchingEligible: product.stitchingEligible,
      stitchingPrice: String(product.stitchingPrice),

    });
    setDialogOpen(true);
  }

  async function handleImagePick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadProductImage(file);
      setForm((prev) => ({ ...prev, images: [...prev.images, url].slice(0, 8) }));
      toast.success(bi("ചിത്രം അപ്‌ലോഡ് ചെയ്തു", "Image uploaded"));
    } catch {
      toast.error(bi("ചിത്രം അപ്‌ലോഡ് ചെയ്യാൻ കഴിഞ്ഞില്ല", "Image upload failed"));
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  function handleAddImageUrl() {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(trimmed);
    } catch {
      toast.error(bi("സാധുവായ ചിത്ര ലിങ്ക് നൽകുക", "Enter a valid image URL"));
      return;
    }
    if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
      toast.error(bi("http:// അല്ലെങ്കിൽ https:// ലിങ്ക് ഉപയോഗിക്കുക", "Use an http:// or https:// URL"));
      return;
    }
    if (form.images.length >= 8) {
      toast.error(bi("പരമാവധി 8 ചിത്രങ്ങൾ മാത്രം", "Maximum 8 images allowed"));
      return;
    }
    if (form.images.includes(parsedUrl.href)) {
      toast.error(bi("ഈ ചിത്രം ഇതിനകം ചേർത്തിട്ടുണ്ട്", "This image is already added"));
      return;
    }
    setForm((prev) => ({ ...prev, images: [...prev.images, parsedUrl.href] }));
    setImageUrlInput("");
  }

  
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = productFormSchema.safeParse({
      categoryId: form.categoryId === "none" ? null : form.categoryId,
      sku: form.sku,
      nameMl: form.nameMl,
      nameEn: form.nameEn,
      descriptionMl: form.descriptionMl,
      descriptionEn: form.descriptionEn,
      price: Number(form.price),
      salePrice: form.salePrice.trim() === "" ? null : Number(form.salePrice),
      stockQty: Number(form.stockQty),
      images: form.images,
      isActive: form.isActive,
      isFeatured: form.isFeatured,
      sortOrder: Number(form.sortOrder || "0"),
            stitchingEligible: form.stitchingEligible,
      stitchingPrice: form.stitchingEligible ? Number(form.stitchingPrice || "0") : 0,

    });

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      toast.error(firstIssue?.message ?? bi("വിവരങ്ങൾ ശരിയായി നൽകുക", "Please check the fields"));
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        const updated = await updateProduct(editing.id, parsed.data);
        setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        toast.success(bi("ഉൽപ്പന്നം പുതുക്കി", "Product updated"));
      } else {
        const created = await createProduct(parsed.data, me.id);
        setProducts((prev) => [created, ...prev]);
        toast.success(bi("ഉൽപ്പന്നം ചേർത്തു", "Product created"));
      }
      setDialogOpen(false);
    } catch {
      toast.error(bi("സേവ് ചെയ്യാൻ കഴിഞ്ഞില്ല — SKU തനതായിരിക്കണം", "Could not save product — SKU must be unique"));
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(product: Product, field: "is_active" | "is_featured") {
    const nextValue = field === "is_active" ? !product.isActive : !product.isFeatured;
    try {
      await toggleProductFlag(product.id, field, nextValue);
      setProducts((prev) =>
        prev.map((item) =>
          item.id === product.id
            ? {
                ...item,
                isActive: field === "is_active" ? nextValue : item.isActive,
                isFeatured: field === "is_featured" ? nextValue : item.isFeatured,
              }
            : item,
        ),
      );
    } catch {
      toast.error(bi("അപ്ഡേറ്റ് ചെയ്യാൻ കഴിഞ്ഞില്ല", "Could not update product"));
    }
  }

  async function confirmDelete() {
    if (!deleting || deleteBusy) return;
    setDeleteBusy(true);
    try {
      await deleteProduct(deleting.id);
      setProducts((prev) => prev.filter((item) => item.id !== deleting.id));
      toast.success(bi("ഉൽപ്പന്നം നീക്കം ചെയ്തു", "Product deleted"));
      setDeleting(null);
    } catch {
      toast.error(bi("നീക്കം ചെയ്യാൻ കഴിഞ്ഞില്ല", "Could not delete product"));
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="ഉൽപ്പന്നങ്ങൾ"
        subtitle="Products Management — Admin only"
        action={
          <Button onClick={openCreate}>
            <Plus className="size-4" /> {bi("പുതിയ ഉൽപ്പന്നം", "Add Product")}
          </Button>
        }
      />

      {/* Search & Filters */}
      <div className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={bi("പേര് / SKU തിരയുക", "Search name or SKU")}
            className="pl-9"
          />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger>
            <SelectValue placeholder={bi("വിഭാഗം", "Category")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{bi("എല്ലാ വിഭാഗങ്ങളും", "All categories")}</SelectItem>
            {categories.map((cat) => (
              <SelectItem key={cat.id} value={cat.id}>
                {cat.nameMl} ({cat.nameEn})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{bi("എല്ലാം", "All")}</SelectItem>
            <SelectItem value="active">{bi("സജീവം", "Active")}</SelectItem>
            <SelectItem value="inactive">{bi("നിർജ്ജീവം", "Inactive")}</SelectItem>
            <SelectItem value="featured">{bi("ഫീച്ചേർഡ്", "Featured")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Product List */}
      {failed ? (
        <LoadError onRetry={() => void load()} />
      ) : loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border bg-card p-8 text-center text-muted-foreground">
          {bi("ഉൽപ്പന്നങ്ങൾ ഒന്നും കണ്ടെത്തിയില്ല", "No products found")}
        </div>
      ) : (
        <div className="grid gap-3">
          {filtered.map((product) => {
            const cat = product.categoryId ? categoryMap.get(product.categoryId) : undefined;
            const thumb = product.images[0];
            return (
              <article
                key={product.id}
                className="flex flex-col gap-4 rounded-2xl border bg-card p-4 sm:flex-row sm:items-center"
              >
                {thumb ? (
                  <img
                    src={thumb}
                    alt={product.nameEn}
                    className="size-20 shrink-0 rounded-xl object-cover"
                  />
                ) : (
                  <div className="flex size-20 shrink-0 items-center justify-center rounded-xl bg-muted text-xs text-muted-foreground">
                    No image
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate font-semibold text-foreground">{product.nameMl}</h2>
                    <span className="text-sm text-muted-foreground">({product.nameEn})</span>
                    {product.isFeatured ? (
                      <Badge variant="secondary">
                        <Star className="mr-1 size-3" /> {bi("ഫീച്ചേർഡ്", "Featured")}
                      </Badge>
                    ) : null}
                    {!product.isActive ? (
                      <Badge variant="outline">{bi("നിർജ്ജീവം", "Inactive")}</Badge>
                    ) : null}
                                        {product.stitchingEligible ? (
                      <Badge variant="outline">
                        {bi("തയ്യൽ ലഭ്യം", "Stitching")} · {formatINR(product.stitchingPrice)}
                      </Badge>
                    ) : null}

                  </div>
                  <p className="text-xs text-muted-foreground">
                    SKU: {product.sku}
                    {cat ? ` · ${cat.nameMl} (${cat.nameEn})` : ""}
                    {" · "}
                    {bi("സ്റ്റോക്ക്", "Stock")}: {product.stockQty}
                  </p>
                  <p className="text-sm font-semibold text-foreground">
                    {product.salePrice !== null ? (
                      <>
                        {formatINR(product.salePrice)}{" "}
                        <span className="ml-1 font-normal text-muted-foreground line-through">
                          {formatINR(product.price)}
                        </span>
                      </>
                    ) : (
                      formatINR(product.price)
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleToggle(product, "is_featured")}
                  >
                    <Star className="size-4" />
                    {product.isFeatured ? bi("മാറ്റുക", "Unfeature") : bi("ഫീച്ചർ", "Feature")}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleToggle(product, "is_active")}
                  >
                    {product.isActive ? bi("നിർജ്ജീവം", "Deactivate") : bi("സജീവം", "Activate")}
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={`Preview ${product.nameEn}`}
                    onClick={() => setPreviewing(product)}
                  >
                    <Eye className="size-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={`Edit ${product.nameEn}`}
                    onClick={() => openEdit(product)}
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={`Delete ${product.nameEn}`}
                    onClick={() => setDeleting(product)}
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editing ? bi("ഉൽപ്പന്നം എഡിറ്റ് ചെയ്യുക", "Edit Product") : bi("പുതിയ ഉൽപ്പന്നം", "New Product")}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                <Label htmlFor="prod-sku">SKU</Label>
                <Input
                  id="prod-sku"
                  value={form.sku}
                  onChange={(e) => {
                    setSkuManuallyEdited(true);
                    setForm((p) => ({ ...p, sku: e.target.value }));
                  }}
                  placeholder="THK-001"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>{bi("വിഭാഗം", "Category")}</Label>
                <Select
                  value={form.categoryId}
                  onValueChange={(v) =>
                    setForm((p) => ({
                      ...p,
                      categoryId: v,
                      sku:
                        !editing && !skuManuallyEdited
                          ? generateNextSku(v, categories, products)
                          : p.sku,
                    }))
                  }
                >

                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{bi("വിഭാഗം ഇല്ല", "None")}</SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.nameMl} ({cat.nameEn})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-ml">{bi("പേര് (മലയാളം)", "Name (Malayalam)")}</Label>
                <Input
                  id="prod-ml"
                  value={form.nameMl}
                  onChange={(e) => setForm((p) => ({ ...p, nameMl: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-en">Name (English)</Label>
                <Input
                  id="prod-en"
                  value={form.nameEn}
                  onChange={(e) => setForm((p) => ({ ...p, nameEn: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-price">{bi("വില (₹)", "Price (INR)")}</Label>
                <Input
                  id="prod-price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.price}
                  onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-sale">{bi("ഓഫർ വില (₹)", "Sale Price (optional)")}</Label>
                <Input
                  id="prod-sale"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.salePrice}
                  onChange={(e) => setForm((p) => ({ ...p, salePrice: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-stock">{bi("സ്റ്റോക്ക്", "Stock Quantity")}</Label>
                <Input
                  id="prod-stock"
                  type="number"
                  min="0"
                  value={form.stockQty}
                  onChange={(e) => setForm((p) => ({ ...p, stockQty: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-sort">{bi("ക്രമം", "Sort Order")}</Label>
                <Input
                  id="prod-sort"
                  type="number"
                  min="0"
                  value={form.sortOrder}
                  onChange={(e) => setForm((p) => ({ ...p, sortOrder: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prod-desc-ml">{bi("വിവരണം (മലയാളം)", "Description (Malayalam)")}</Label>
                <Textarea
                  id="prod-desc-ml"
                  value={form.descriptionMl}
                  onChange={(e) => setForm((p) => ({ ...p, descriptionMl: e.target.value }))}
                  rows={3}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-desc-en">Description (English)</Label>
                <Textarea
                  id="prod-desc-en"
                  value={form.descriptionEn}
                  onChange={(e) => setForm((p) => ({ ...p, descriptionEn: e.target.value }))}
                  rows={3}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>{bi("ചിത്രങ്ങൾ", "Images")}</Label>
              <div className="flex flex-wrap gap-2">
                {form.images.map((url, idx) => (
                  <div key={url} className="relative">
                    <img src={url} alt="" className="size-16 rounded-lg object-cover" />
                    <button
                      type="button"
                      className="absolute -top-1 -right-1 rounded-full bg-destructive px-1.5 text-xs text-destructive-foreground"
                      onClick={() =>
                        setForm((p) => ({ ...p, images: p.images.filter((_, i) => i !== idx) }))
                      }
                    >
                      ×
                    </button>
                  </div>
                ))}
                <label className="flex size-16 cursor-pointer items-center justify-center rounded-lg border border-dashed text-muted-foreground hover:bg-accent">
                  {uploading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleImagePick(e)}
                    disabled={uploading}
                  />
                </label>
              </div>
              <div className="flex gap-2">
                <Input
                  type="url"
                  inputMode="url"
                  placeholder="https://example.com/product.jpg"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddImageUrl();
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleAddImageUrl}
                  disabled={!imageUrlInput.trim() || form.images.length >= 8}
                >
                  {bi("ചേർക്കുക", "Add")}
                </Button>
              </div>

              
            </div>

            <div className="flex flex-wrap gap-6 pt-1">
              <label className="flex items-center gap-2 text-sm">
                <Switch
                  checked={form.isActive}
                  onCheckedChange={(checked) => setForm((p) => ({ ...p, isActive: checked }))}
                />
                {bi("സജീവം", "Active")}
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Switch
                  checked={form.isFeatured}
                  onCheckedChange={(checked) => setForm((p) => ({ ...p, isFeatured: checked }))}
                />
                {bi("ഫീച്ചേർഡ്", "Featured")}
              </label>
                            <label className="flex items-center gap-2 text-sm">
                <Switch
                  checked={form.stitchingEligible}
                  onCheckedChange={(checked) =>
                    setForm((p) => ({
                      ...p,
                      stitchingEligible: checked,
                      stitchingPrice: checked ? p.stitchingPrice : "0",
                    }))
                  }
                />
                {bi("തയ്യൽ ലഭ്യമാണ്", "Stitching Eligible")}
              </label>
            {form.stitchingEligible ? (
              <div className="space-y-1.5 sm:max-w-xs">
                <Label htmlFor="prod-stitching-price">
                  {bi("തയ്യൽ ചാർജ് (₹)", "Stitching Price (INR)")}
                </Label>
                <Input
                  id="prod-stitching-price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.stitchingPrice}
                  onChange={(e) => setForm((p) => ({ ...p, stitchingPrice: e.target.value }))}
                  required
                />
              </div>
            ) : null}

            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                {bi("റദ്ദാക്കുക", "Cancel")}
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="size-4 animate-spin" /> : null}
                {bi("സേവ് ചെയ്യുക", "Save")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={previewing !== null} onOpenChange={(open) => !open && setPreviewing(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{bi("ഉൽപ്പന്ന പ്രിവ്യൂ", "Product Preview")}</DialogTitle>
          </DialogHeader>
          {previewing ? (
            <div className="space-y-3">
              {previewing.images[0] ? (
                <img
                  src={previewing.images[0]}
                  alt={previewing.nameEn}
                  className="aspect-[4/3] w-full rounded-xl object-cover"
                />
              ) : null}
              <h3 className="text-lg font-bold text-foreground">{previewing.nameMl}</h3>
              <p className="text-sm text-muted-foreground">{previewing.nameEn}</p>
              <p className="text-xl font-bold text-foreground">
                {formatINR(previewing.salePrice ?? previewing.price)}
                {previewing.salePrice !== null ? (
                  <span className="ml-2 text-sm font-normal text-muted-foreground line-through">
                    {formatINR(previewing.price)}
                  </span>
                ) : null}
              </p>
              <p className="text-sm text-foreground">{previewing.descriptionMl || previewing.descriptionEn}</p>
              <p className="text-xs text-muted-foreground">
                SKU: {previewing.sku} · {bi("സ്റ്റോക്ക്", "Stock")}: {previewing.stockQty}
              </p>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open && !deleteBusy) setDeleting(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{bi("ഉൽപ്പന്നം നീക്കണോ?", "Delete product?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting?.nameMl} ({deleting?.nameEn}) നീക്കം ചെയ്യപ്പെടും.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteBusy}>{bi("വേണ്ട", "Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteBusy}
              onClick={(e) => {
                e.preventDefault();
                void confirmDelete();
              }}
            >
              {deleteBusy ? bi("നീക്കുന്നു…", "Deleting…") : bi("നീക്കുക", "Delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
