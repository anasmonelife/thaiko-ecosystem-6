import { createServerFn } from "@tanstack/react-start";
import type { CatalogueProduct, ProductCategory } from "./types";

interface DbCategoryRow {
  id: string;
  slug: string;
  name_ml: string;
  name_en: string;
  description_ml: string;
  description_en: string;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface DbProductRow {
  id: string;
  category_id: string | null;
  sku: string;
  slug: string;
  name_ml: string;
  name_en: string;
  description_ml: string;
  description_en: string;
  price: number;
  sale_price: number | null;
  stock_qty: number;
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
    const { supabasePublic } = await import("@/integrations/supabase/client.server");

    const [catRes, prodRes] = await Promise.all([
      supabasePublic
        .from("product_categories" as never)
        .select("*")
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      supabasePublic
        .from("products" as never)
        .select(
          "id, category_id, sku, slug, name_ml, name_en, description_ml, description_en, price, sale_price, stock_qty, images, is_featured",
        )
        .eq("is_active", true)
        .order("is_featured", { ascending: false })
        .order("sort_order", { ascending: true }),
    ]);

    const catRows = (catRes.data ?? []) as unknown as DbCategoryRow[];
    const prodRows = (prodRes.data ?? []) as unknown as DbProductRow[];

    const catMap = new Map<string, DbCategoryRow>();
    for (const c of catRows) catMap.set(c.id, c);

    return {
      categories: catRows.map((c) => ({
        id: c.id,
        slug: c.slug,
        nameMl: c.name_ml,
        nameEn: c.name_en,
        descriptionMl: c.description_ml,
        descriptionEn: c.description_en,
        imageUrl: c.image_url,
        sortOrder: c.sort_order,
        isActive: c.is_active,
        createdAt: c.created_at,
        updatedAt: c.updated_at,
      })),
      products: prodRows.map((p) => {
        const cat = p.category_id ? catMap.get(p.category_id) : undefined;
        return {
          id: p.id,
          categoryId: p.category_id,
          categoryNameMl: cat?.name_ml ?? null,
          categoryNameEn: cat?.name_en ?? null,
          sku: p.sku,
          slug: p.slug,
          nameMl: p.name_ml,
          nameEn: p.name_en,
          descriptionMl: p.description_ml,
          descriptionEn: p.description_en,
          price: Number(p.price),
          salePrice: p.sale_price === null ? null : Number(p.sale_price),
          inStock: p.stock_qty > 0,
          stockQty: p.stock_qty,
          images: parseImages(p.images),
          isFeatured: p.is_featured,
        };
      }),
    };
  },
);
