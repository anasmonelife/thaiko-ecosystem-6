import { createServerFn } from "@tanstack/react-start";
import type { CatalogueProduct, ProductCategory } from "./types";

interface DbGarmentCategoryRow {
  id: string;
  code_prefix: string;
  name_ml: string;
  name_en: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface DbCatalogueProductRow {
  id: string;
  category_id: string | null;
  sku: string | null;
  slug: string;
  name_ml: string;
  name: string;
  description_ml: string;
  description: string;
  price: number | string;
  sale_price: number | string | null;
  stitching_eligible: boolean;
  stitching_price: number | string;
  stock_quantity: number;
  images: unknown;
  is_featured: boolean;
}

function parseImages(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === "string");
}

/** Public read of active Thaiko categories & products for the custom-auth Customer Portal. */
export const listCustomerCatalogue = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ categories: ProductCategory[]; products: CatalogueProduct[] }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [catRes, prodRes] = await Promise.all([
      supabaseAdmin
        .from("garment_categories")
        .select("id, code_prefix, name_ml, name_en, sort_order, is_active, created_at, updated_at")
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .order("name_en", { ascending: true }),
      supabaseAdmin
        .from("products")
        .select(
          "id, category_id, sku, slug, name_ml, name, description_ml, description, price, sale_price, stitching_eligible, stitching_price, stock_quantity, images, is_featured",
        )
        .eq("is_active", true)
        .order("is_featured", { ascending: false })
        .order("display_order", { ascending: true })
        .order("created_at", { ascending: false }),
    ]);

    if (catRes.error) throw catRes.error;
    if (prodRes.error) throw prodRes.error;

    const catRows = (catRes.data ?? []) as unknown as DbGarmentCategoryRow[];
    const prodRows = (prodRes.data ?? []) as unknown as DbCatalogueProductRow[];

    const catMap = new Map<string, DbGarmentCategoryRow>();
    for (const c of catRows) catMap.set(c.id, c);

    return {
      categories: catRows.map((c) => ({
        id: c.id,
        codePrefix: c.code_prefix,
        nameMl: c.name_ml,
        nameEn: c.name_en,
        sortOrder: c.sort_order,
        isActive: c.is_active,
        createdAt: c.created_at,
        updatedAt: c.updated_at,
      })),
      products: prodRows.map((p) => {
        const cat = p.category_id ? catMap.get(p.category_id) : undefined;
        const stitchingEligible = Boolean(p.stitching_eligible);
        return {
          id: p.id,
          categoryId: p.category_id,
          categoryNameMl: cat?.name_ml ?? null,
          categoryNameEn: cat?.name_en ?? null,
          sku: p.sku ?? "",
          slug: p.slug,
          nameMl: p.name_ml,
          nameEn: p.name,
          descriptionMl: p.description_ml,
          descriptionEn: p.description,
          price: Number(p.price),
          salePrice: p.sale_price === null ? null : Number(p.sale_price),
          stitchingEligible,
          stitchingPrice: stitchingEligible ? Number(p.stitching_price ?? 0) : 0,
          inStock: p.stock_quantity > 0,
          stockQty: p.stock_quantity,
          images: parseImages(p.images),
          isFeatured: p.is_featured,
        };
      }),
    };
  },
);
