import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  Loader2,
  Package,
  Scissors,
  Search,
  ShoppingBag,
  ShoppingCart,
} from "lucide-react";
import { toast } from "sonner";

import { Brand } from "@/components/brand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addToCart, countCartItems, loadCart, saveCart } from "@/lib/cart/store";
import { getCustomerSession } from "@/lib/customer-auth.functions";
import { listCustomerCatalogue } from "@/lib/products/catalogue.functions";
import {
  formatINR,
  type CatalogueProduct,
  type ProductCategory,
} from "@/lib/products/types";

export const Route = createFileRoute("/customer/products")({
  head: () => ({
    meta: [
      { title: "THAIKO – ഉൽപ്പന്നങ്ങൾ (Shop & Products)" },
      {
        name: "description",
        content: "Browse Thaiko clothing categories, prices, and stitching options.",
      },
      { property: "og:title", content: "THAIKO – Shop & Products" },
      {
        property: "og:description",
        content: "Curated clothing with optional Thaiko stitching services.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CustomerProductsPage,
});

function CustomerProductsPage() {
  const navigate = useNavigate();
  const sessionFn = useServerFn(getCustomerSession);
  const catalogueFn = useServerFn(listCustomerCatalogue);

  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [products, setProducts] = useState<CatalogueProduct[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [cartCount, setCartCount] = useState(0);

  const [activeProduct, setActiveProduct] = useState<CatalogueProduct | null>(null);
  const [detailQty, setDetailQty] = useState(1);
  const [detailStitching, setDetailStitching] = useState(false);

  useEffect(() => {
    setCartCount(countCartItems(loadCart()));
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const session = await sessionFn();
        if (!active) return;
        if (!session.ok || !session.customer) {
          void navigate({ to: "/customer/login" });
          return;
        }
        const catalogue = await catalogueFn();
        if (!active) return;
        setCategories(catalogue.categories);
        setProducts(catalogue.products);
      } catch {
        if (active) {
          toast.error("ഉൽപ്പന്നങ്ങൾ ലോഡ് ചെയ്യാനായില്ല (Failed to load products)");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [sessionFn, catalogueFn, navigate]);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory =
        selectedCategoryId === "all" || product.categoryId === selectedCategoryId;
      if (!matchesCategory) return false;
      if (!query) return true;
      return (
        product.nameMl.toLowerCase().includes(query) ||
        product.nameEn.toLowerCase().includes(query) ||
        product.sku.toLowerCase().includes(query) ||
        (product.categoryNameMl ?? "").toLowerCase().includes(query) ||
        (product.categoryNameEn ?? "").toLowerCase().includes(query)
      );
    });
  }, [products, selectedCategoryId, search]);

  function openProductDetail(product: CatalogueProduct) {
    setActiveProduct(product);
    setDetailQty(1);
    setDetailStitching(false);
  }

  function handleAddToCart(
    product: CatalogueProduct,
    quantity: number,
    stitchingRequired: boolean,
  ) {
    if (!product.inStock) {
      toast.error("സ്റ്റോക്ക് ലഭ്യമല്ല (Out of stock)");
      return;
    }
    const safeStitching = product.stitchingEligible && stitchingRequired;
    const next = addToCart(loadCart(), product.id, quantity, safeStitching);
    saveCart(next);
    setCartCount(countCartItems(next));
    toast.success("കാർട്ടിലേക്ക് ചേർത്തു (Added to cart)");
    setActiveProduct(null);
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-6 px-4 py-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <Button asChild variant="ghost" size="icon" aria-label="Back to Customer Home">
            <Link to="/customer">
              <ArrowLeft className="size-5" />
            </Link>
          </Button>
          <Brand />
        </div>

        <Button asChild variant="outline" size="sm">
          <Link to="/customer/cart">
            <ShoppingCart className="mr-2 size-4" />
            കാർട്ട് (Cart)
            {cartCount > 0 ? (
              <Badge variant="default" className="ml-2 px-1.5 py-0 text-xs">
                {cartCount}
              </Badge>
            ) : null}
          </Link>
        </Button>
      </header>

      <section className="space-y-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            ഉൽപ്പന്നങ്ങൾ (Shop &amp; Products)
          </h1>
          <p className="text-sm text-muted-foreground">
            വസ്ത്രങ്ങൾ തിരഞ്ഞെടുക്കുക, തയ്യൽ സൗകര്യം ലഭ്യമായവയ്ക്ക് ഓർഡറിനൊപ്പം സ്റ്റിച്ചിംഗ് ചേർക്കുക.
          </p>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ഉൽപ്പന്നം തിരയുക (Search by name, category, or SKU)..."
            className="pl-9"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          <Button
            variant={selectedCategoryId === "all" ? "default" : "outline"}
            size="sm"
            onClick={() => setSelectedCategoryId("all")}
            className="shrink-0"
          >
            എല്ലാം (All)
          </Button>
          {categories.map((cat) => (
            <Button
              key={cat.id}
              variant={selectedCategoryId === cat.id ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedCategoryId(cat.id)}
              className="shrink-0"
            >
              {cat.nameMl} ({cat.nameEn})
            </Button>
          ))}
        </div>
      </section>

      {filteredProducts.length === 0 ? (
        <Card className="rounded-2xl">
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center text-muted-foreground">
            <Package className="size-8" />
            <p className="font-medium text-foreground">
              ഉൽപ്പന്നങ്ങൾ ഒന്നും കണ്ടെത്തിയില്ല (No products found)
            </p>
            <p className="text-sm">
              മറ്റൊരു കാറ്റഗറിയോ തിരയൽ പദമോ ശ്രമിക്കുക.
            </p>
          </CardContent>
        </Card>
      ) : (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProducts.map((product) => {
            const cover = product.images[0] ?? null;
            const displayPrice = product.salePrice ?? product.price;
            const hasDiscount =
              product.salePrice !== null && product.salePrice < product.price;

            return (
              <Card
                key={product.id}
                className="flex flex-col overflow-hidden rounded-2xl border-border"
              >
                <button
                  type="button"
                  onClick={() => openProductDetail(product)}
                  className="relative aspect-[4/3] w-full overflow-hidden bg-muted text-left"
                >
                  {cover ? (
                    <img
                      src={cover}
                      alt={product.nameMl || product.nameEn}
                      className="size-full object-cover transition-transform duration-200 hover:scale-105"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center text-muted-foreground">
                      <ShoppingBag className="size-10" />
                    </div>
                  )}
                  {!product.inStock ? (
                    <Badge
                      variant="destructive"
                      className="absolute right-2 top-2"
                    >
                      സ്റ്റോക്ക് ഇല്ല (Out of stock)
                    </Badge>
                  ) : product.isFeatured ? (
                    <Badge className="absolute left-2 top-2">
                      പ്രത്യേകം (Featured)
                    </Badge>
                  ) : null}
                </button>

                <CardHeader className="pb-2">
                  {product.categoryNameMl ? (
                    <p className="text-xs text-muted-foreground">
                      {product.categoryNameMl}
                      {product.categoryNameEn ? ` · ${product.categoryNameEn}` : ""}
                    </p>
                  ) : null}
                  <CardTitle className="text-base leading-snug">
                    {product.nameMl || product.nameEn}
                  </CardTitle>
                  {product.nameMl && product.nameEn ? (
                    <p className="text-xs text-muted-foreground">{product.nameEn}</p>
                  ) : null}
                </CardHeader>

                <CardContent className="flex-1 space-y-2 pb-3">
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-semibold text-foreground">
                      {formatINR(displayPrice)}
                    </span>
                    {hasDiscount ? (
                      <span className="text-sm text-muted-foreground line-through">
                        {formatINR(product.price)}
                      </span>
                    ) : null}
                  </div>

                  {product.stitchingEligible ? (
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">
                      <Scissors className="size-3.5" />
                      തയ്യൽ ലഭ്യം (+{formatINR(product.stitchingPrice)})
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      തയ്യൽ ഓപ്ഷൻ ലഭ്യമല്ല (No stitching add-on)
                    </p>
                  )}
                </CardContent>

                <CardFooter className="gap-2 pt-0">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => openProductDetail(product)}
                  >
                    വിശദാംശങ്ങൾ (Details)
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1"
                    disabled={!product.inStock}
                    onClick={() => handleAddToCart(product, 1, false)}
                  >
                    <ShoppingCart className="mr-1.5 size-4" />
                    ചേർക്കുക (Add)
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </section>
      )}

      <Dialog
        open={activeProduct !== null}
        onOpenChange={(open) => {
          if (!open) setActiveProduct(null);
        }}
      >
        {activeProduct ? (
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {activeProduct.nameMl || activeProduct.nameEn}
              </DialogTitle>
              <DialogDescription>
                {activeProduct.nameEn}
                {activeProduct.sku ? ` · SKU: ${activeProduct.sku}` : ""}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              {activeProduct.images[0] ? (
                <div className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-muted">
                  <img
                    src={activeProduct.images[0]}
                    alt={activeProduct.nameMl || activeProduct.nameEn}
                    className="size-full object-cover"
                  />
                </div>
              ) : null}

              <div className="flex items-baseline gap-2">
                <span className="text-xl font-semibold text-foreground">
                  {formatINR(activeProduct.salePrice ?? activeProduct.price)}
                </span>
                {activeProduct.salePrice !== null &&
                activeProduct.salePrice < activeProduct.price ? (
                  <span className="text-sm text-muted-foreground line-through">
                    {formatINR(activeProduct.price)}
                  </span>
                ) : null}
              </div>

              {(activeProduct.descriptionMl || activeProduct.descriptionEn) ? (
                <div className="space-y-1 text-sm text-muted-foreground">
                  {activeProduct.descriptionMl ? (
                    <p>{activeProduct.descriptionMl}</p>
                  ) : null}
                  {activeProduct.descriptionEn ? (
                    <p>{activeProduct.descriptionEn}</p>
                  ) : null}
                </div>
              ) : null}

              <p className="text-sm text-muted-foreground">
                സ്റ്റോക്ക് (Stock):{" "}
                <span className="font-medium text-foreground">
                  {activeProduct.inStock
                    ? `${activeProduct.stockQty} എണ്ണം ലഭ്യം`
                    : "സ്റ്റോക്ക് തീർന്നു (Out of stock)"}
                </span>
              </p>

              {activeProduct.stitchingEligible ? (
                <div className="flex items-start gap-3 rounded-xl border border-border bg-secondary/40 p-3">
                  <Checkbox
                    id="detail-stitching"
                    checked={detailStitching}
                    onCheckedChange={(checked) =>
                      setDetailStitching(checked === true)
                    }
                  />
                  <div className="space-y-0.5">
                    <Label
                      htmlFor="detail-stitching"
                      className="flex items-center gap-1.5 font-medium"
                    >
                      <Scissors className="size-4" />
                      തയ്യൽ കൂടി ചേർക്കുക (Add Stitching)
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      അധിക ചാർജ്: {formatINR(activeProduct.stitchingPrice)} / എണ്ണം
                    </p>
                  </div>
                </div>
              ) : null}

              <div className="flex items-center gap-3">
                <Label htmlFor="detail-qty">എണ്ണം (Qty)</Label>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-8"
                    onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                    disabled={detailQty <= 1}
                  >
                    −
                  </Button>
                  <Input
                    id="detail-qty"
                    type="number"
                    min={1}
                    max={Math.max(1, activeProduct.stockQty)}
                    value={detailQty}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isInteger(val) && val >= 1) {
                        setDetailQty(
                          Math.min(val, Math.max(1, activeProduct.stockQty)),
                        );
                      }
                    }}
                    className="w-16 text-center"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-8"
                    onClick={() =>
                      setDetailQty((q) =>
                        Math.min(Math.max(1, activeProduct.stockQty), q + 1),
                      )
                    }
                    disabled={detailQty >= activeProduct.stockQty}
                  >
                    +
                  </Button>
                </div>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                variant="outline"
                onClick={() => setActiveProduct(null)}
              >
                അടയ്ക്കുക (Close)
              </Button>
              <Button
                disabled={!activeProduct.inStock}
                onClick={() =>
                  handleAddToCart(activeProduct, detailQty, detailStitching)
                }
              >
                <ShoppingCart className="mr-2 size-4" />
                കാർട്ടിലേക്ക് ചേർക്കുക (Add to Cart)
              </Button>
            </DialogFooter>
          </DialogContent>
        ) : null}
      </Dialog>
    </main>
  );
}
