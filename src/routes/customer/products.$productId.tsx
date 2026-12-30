import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  Loader2,
  Minus,
  Package,
  Plus,
  Scissors,
  ShoppingCart,
} from "lucide-react";
import { toast } from "sonner";

import { StorefrontShell } from "@/components/customer/storefront-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  addToCart,
  countCartItems,
  loadCart,
  saveCart,
} from "@/lib/cart/store";
import { listCustomerCatalogue } from "@/lib/products/catalogue.functions";
import { formatINR, type CatalogueProduct } from "@/lib/products/types";

export const Route = createFileRoute("/customer/products/$productId")({
  head: () => ({
    meta: [
      { title: "Product Details – THAIKO" },
      {
        name: "description",
        content: "View product details, pricing, and custom stitching options.",
      },
      { property: "og:title", content: "Product Details – THAIKO" },
      {
        property: "og:description",
        content: "Shop Thaiko fabrics and outfits with doorstep stitching.",
      },
      { property: "og:type", content: "product" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CustomerProductDetailPage,
});

function CustomerProductDetailPage() {
  const { productId } = Route.useParams();
  const navigate = useNavigate();
  const catalogueFn = useServerFn(listCustomerCatalogue);

  const [loading, setLoading] = useState(true);
  const [product, setProduct] = useState<CatalogueProduct | null>(null);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [stitchingRequired, setStitchingRequired] = useState(false);
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    setCartCount(countCartItems(loadCart()));
    let active = true;
    catalogueFn()
      .then((res) => {
        if (!active) return;
        const found = res.products.find((p) => p.id === productId) ?? null;
        setProduct(found);
        setActiveImageIdx(0);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [catalogueFn, productId]);

  function handleAddToCart() {
    if (!product) return;
    if (!product.inStock) {
      toast.error("സ്റ്റോക്ക് ലഭ്യമല്ല (Out of stock)");
      return;
    }
    const safeStitching = product.stitchingEligible && stitchingRequired;
    const next = addToCart(loadCart(), product.id, quantity, safeStitching);
    saveCart(next);
    setCartCount(countCartItems(next));
    window.dispatchEvent(new Event("thk-cart-updated"));
    toast.success("കാർട്ടിലേക്ക് ചേർത്തു (Added to cart)");
  }

  const activeImage = product?.images[activeImageIdx] ?? product?.images[0];
  const hasDiscount =
    product !== null &&
    product.salePrice !== null &&
    product.salePrice < product.price;
  const unitPrice = product
    ? hasDiscount
      ? product.salePrice!
      : product.price
    : 0;
  const lineTotal =
    (unitPrice +
      (product?.stitchingEligible && stitchingRequired
        ? product.stitchingPrice
        : 0)) *
    quantity;

  return (
    <StorefrontShell cartCountOverride={cartCount}>
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
        <Button asChild variant="ghost" size="sm">
          <Link to="/customer/products">
            <ArrowLeft className="mr-1.5 size-4" />
            തിരികെ ഉൽപ്പന്നങ്ങളിലേക്ക് (Back to Shop)
          </Link>
        </Button>

        {loading ? (
          <div className="flex min-h-[320px] items-center justify-center">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : !product ? (
          <Card className="rounded-2xl">
            <CardContent className="space-y-3 py-12 text-center">
              <p className="font-semibold">
                ഉൽപ്പന്നം കണ്ടെത്താനായില്ല (Product not found)
              </p>
              <Button onClick={() => void navigate({ to: "/customer/products" })}>
                എല്ലാ ഉൽപ്പന്നങ്ങളും കാണുക (Browse Shop)
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-8 md:grid-cols-2">
            {/* Gallery */}
            <div className="space-y-3">
              <div className="aspect-[4/5] w-full overflow-hidden rounded-2xl border border-border bg-muted">
                {activeImage ? (
                  <img
                    src={activeImage}
                    alt={product.nameEn}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                    <Package className="size-12 opacity-40" />
                  </div>
                )}
              </div>

              {product.images.length > 1 ? (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {product.images.map((img, idx) => (
                    <button
                      key={img}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      className={`size-16 shrink-0 overflow-hidden rounded-lg border-2 ${
                        idx === activeImageIdx
                          ? "border-primary"
                          : "border-transparent"
                      }`}
                    >
                      <img
                        src={img}
                        alt={`${product.nameEn} ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Details */}
            <div className="space-y-5">
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  {product.categoryNameEn ? (
                    <Badge variant="outline">
                      {product.categoryNameMl} · {product.categoryNameEn}
                    </Badge>
                  ) : null}
                  {product.inStock ? (
                    <Badge variant="secondary">ലഭ്യമാണ് (In Stock)</Badge>
                  ) : (
                    <Badge variant="destructive">സ്റ്റോക്കില്ല (Out of Stock)</Badge>
                  )}
                </div>

                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  {product.nameMl}
                </h1>
                <p className="text-base text-muted-foreground">{product.nameEn}</p>
                {product.sku ? (
                  <p className="font-mono text-xs text-muted-foreground">
                    SKU: {product.sku}
                  </p>
                ) : null}
              </div>

              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-bold text-primary">
                  {formatINR(unitPrice)}
                </span>
                {hasDiscount ? (
                  <span className="text-base text-muted-foreground line-through">
                    {formatINR(product.price)}
                  </span>
                ) : null}
              </div>

              {product.descriptionMl || product.descriptionEn ? (
                <div className="space-y-1.5 text-sm leading-relaxed text-muted-foreground">
                  {product.descriptionMl ? <p>{product.descriptionMl}</p> : null}
                  {product.descriptionEn ? <p>{product.descriptionEn}</p> : null}
                </div>
              ) : null}

              {product.stitchingEligible ? (
                <div className="flex items-start gap-3 rounded-2xl border border-border bg-muted/40 p-4">
                  <Checkbox
                    id="detail-stitching"
                    checked={stitchingRequired}
                    onCheckedChange={(checked) =>
                      setStitchingRequired(checked === true)
                    }
                  />
                  <div className="space-y-0.5">
                    <Label
                      htmlFor="detail-stitching"
                      className="flex cursor-pointer items-center gap-1.5 font-medium"
                    >
                      <Scissors className="size-4 text-primary" />
                      തയ്യൽ ഉൾപ്പെടുത്തുക (Add Custom Stitching)
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      +{formatINR(product.stitchingPrice)} per piece
                    </p>
                  </div>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center rounded-xl border border-border">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                  >
                    <Minus className="size-4" />
                  </Button>
                  <span className="w-10 text-center text-sm font-semibold">
                    {quantity}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setQuantity((q) => q + 1)}
                    aria-label="Increase quantity"
                  >
                    <Plus className="size-4" />
                  </Button>
                </div>

                <Button
                  size="lg"
                  className="flex-1 rounded-full"
                  disabled={!product.inStock}
                  onClick={handleAddToCart}
                >
                  <ShoppingCart className="mr-2 size-4" />
                  കാർട്ടിലേക്ക് ചേർക്കുക • {formatINR(lineTotal)}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </StorefrontShell>
  );
}
