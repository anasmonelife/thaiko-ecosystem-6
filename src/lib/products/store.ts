import { supabase } from "@/integrations/supabase/client";
import { toProductSlug, type Product, type ProductCategory, type ProductFormInput } from "./types";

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

interface DbProductRow {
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
  stock_quantity: number;
  images: unknown;
  is_active: boolean;
  is_featured: boolean;
  display_order: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  stitching_eligible: boolean;
stitching_price: number | string;

}

const PRODUCT_COLUMNS =
  "id, category_id, sku, slug, name_ml, name, description_ml, description, price, sale_price, stock_quantity, images, is_active, is_featured, display_order, created_by, created_at, updated_at";

const CATEGORY_COLUMNS =
  "id, code_prefix, name_ml, name_en, sort_order, is_active, created_at, updated_at";

function parseImages(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === "string");
}

function mapCategory(row: DbGarmentCategoryRow): ProductCategory {
  return {
    id: row.id,
    codePrefix: row.code_prefix,
    nameMl: row.name_ml,
    nameEn: row.name_en,
    sortOrder: row.sort_order,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapProduct(row: DbProductRow): Product {
  return {
    id: row.id,
    categoryId: row.category_id,
    sku: row.sku ?? "",
    slug: row.slug,
    nameMl: row.name_ml,
    nameEn: row.name,
    descriptionMl: row.description_ml,
    descriptionEn: row.description,
    price: Number(row.price),
    salePrice: row.sale_price === null ? null : Number(row.sale_price),
    stockQty: Number(row.stock_quantity),
    images: parseImages(row.images),
    isActive: row.is_active,
    isFeatured: row.is_featured,
    sortOrder: Number(row.display_order),
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    stitchingEligible: Boolean(row.stitching_eligible),
stitchingPrice: Number(row.stitching_price ?? 0),

  };
}

export async function fetchAllProductCategories(): Promise<ProductCategory[]> {
  const { data, error } = await supabase
    .from("garment_categories")
    .select(CATEGORY_COLUMNS)
    .order("sort_order", { ascending: true })
    .order("name_en", { ascending: true });
  if (error) throw error;
  const rows = (data ?? []) as unknown as DbGarmentCategoryRow[];
  return rows.map((row) => mapCategory(row));
}

export async function fetchAllProducts(): Promise<Product[]> {
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_COLUMNS)
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) throw error;
  const rows = (data ?? []) as unknown as DbProductRow[];
  return rows.map((row) => mapProduct(row));
}

export async function createProduct(input: ProductFormInput, userId: string): Promise<Product> {
  const slugBase = toProductSlug(input.nameEn) || toProductSlug(input.sku) || "product";
  const slug = `${slugBase}-${toProductSlug(input.sku)}`;

  const payload = {
    category_id: input.categoryId,
    sku: input.sku.toUpperCase(),
    slug,
    name_ml: input.nameMl,
    name: input.nameEn,
    description_ml: input.descriptionMl,
    description: input.descriptionEn,
    price: input.price,
    sale_price: input.salePrice,
    stock_quantity: input.stockQty,
    images: input.images,
    is_active: input.isActive,
    is_featured: input.isFeatured,
    display_order: input.sortOrder,
    created_by: userId,
    stitching_eligible: input.stitchingEligible,
stitching_price: input.stitchingEligible ? input.stitchingPrice : 0,

  };

  const { data, error } = await supabase
    .from("products")
    .insert(payload as never)
    .select(PRODUCT_COLUMNS)
    .single();
  if (error) throw error;
  return mapProduct(data as unknown as DbProductRow);
}

export async function updateProduct(id: string, input: ProductFormInput): Promise<Product> {
  const payload = {
    category_id: input.categoryId,
    sku: input.sku.toUpperCase(),
    name_ml: input.nameMl,
    name: input.nameEn,
    description_ml: input.descriptionMl,
    description: input.descriptionEn,
    price: input.price,
    sale_price: input.salePrice,
    stock_quantity: input.stockQty,
    images: input.images,
    is_active: input.isActive,
    is_featured: input.isFeatured,
    display_order: input.sortOrder,
  };

  const { data, error } = await supabase
    .from("products")
    .update(payload as never)
    .eq("id", id)
    .select(PRODUCT_COLUMNS)
    .single();
  if (error) throw error;
  return mapProduct(data as unknown as DbProductRow);
}

export async function toggleProductFlag(
  id: string,
  field: "is_active" | "is_featured",
  value: boolean,
): Promise<void> {
  const { error } = await supabase
    .from("products")
    .update({ [field]: value } as never)
    .eq("id", id);
  if (error) throw error;
}

export async function deleteProduct(id: string): Promise<void> {
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) throw error;
}
