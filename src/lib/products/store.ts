import { supabase } from "@/integrations/supabase/client";
import { toProductSlug, type Product, type ProductCategory, type ProductFormInput } from "./types";

function dbTable(name: "product_categories" | "products") {
  return (supabase as unknown as {
    from: (tableName: string) => ReturnType<typeof supabase.from>;
  }).from(name);
}

function mapCategory(row: Record<string, unknown>): ProductCategory {
  return {
    id: String(row["id"] ?? ""),
    slug: String(row["slug"] ?? ""),
    nameMl: String(row["name_ml"] ?? ""),
    nameEn: String(row["name_en"] ?? ""),
    descriptionMl: String(row["description_ml"] ?? ""),
    descriptionEn: String(row["description_en"] ?? ""),
    imageUrl: typeof row["image_url"] === "string" ? row["image_url"] : null,
    sortOrder: Number(row["sort_order"] ?? 0),
    isActive: Boolean(row["is_active"]),
    createdAt: String(row["created_at"] ?? ""),
    updatedAt: String(row["updated_at"] ?? ""),
  };
}

function mapProduct(row: Record<string, unknown>): Product {
  const rawImages = row["images"];
  const images = Array.isArray(rawImages)
    ? rawImages.filter((item): item is string => typeof item === "string")
    : [];

  return {
    id: String(row["id"] ?? ""),
    categoryId: typeof row["category_id"] === "string" ? row["category_id"] : null,
    sku: String(row["sku"] ?? ""),
    slug: String(row["slug"] ?? ""),
    nameMl: String(row["name_ml"] ?? ""),
    nameEn: String(row["name_en"] ?? ""),
    descriptionMl: String(row["description_ml"] ?? ""),
    descriptionEn: String(row["description_en"] ?? ""),
    price: Number(row["price"] ?? 0),
    salePrice: row["sale_price"] === null || row["sale_price"] === undefined ? null : Number(row["sale_price"]),
    stockQty: Number(row["stock_qty"] ?? 0),
    images,
    isActive: Boolean(row["is_active"]),
    isFeatured: Boolean(row["is_featured"]),
    sortOrder: Number(row["sort_order"] ?? 0),
    createdBy: typeof row["created_by"] === "string" ? row["created_by"] : null,
    createdAt: String(row["created_at"] ?? ""),
    updatedAt: String(row["updated_at"] ?? ""),
  };
}

export async function fetchAllProductCategories(): Promise<ProductCategory[]> {
  const { data, error } = await dbTable("product_categories")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("name_en", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((row) => mapCategory(row as unknown as Record<string, unknown>));
}

export async function fetchAllProducts(): Promise<Product[]> {
  const { data, error } = await dbTable("products")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => mapProduct(row as unknown as Record<string, unknown>));
}

export async function createProduct(input: ProductFormInput, userId: string): Promise<Product> {
  const slugBase = toProductSlug(input.nameEn) || toProductSlug(input.sku) || "product";
  const slug = `${slugBase}-${toProductSlug(input.sku)}`;

  const { data, error } = await dbTable("products")
    .insert({
      category_id: input.categoryId,
      sku: input.sku.toUpperCase(),
      slug,
      name_ml: input.nameMl,
      name_en: input.nameEn,
      description_ml: input.descriptionMl,
      description_en: input.descriptionEn,
      price: input.price,
      sale_price: input.salePrice,
      stock_qty: input.stockQty,
      images: input.images,
      is_active: input.isActive,
      is_featured: input.isFeatured,
      sort_order: input.sortOrder,
      created_by: userId,
    } as never)
    .select("*")
    .single();
  if (error) throw error;
  return mapProduct(data as unknown as Record<string, unknown>);
}

export async function updateProduct(id: string, input: ProductFormInput): Promise<Product> {
  const { data, error } = await dbTable("products")
    .update({
      category_id: input.categoryId,
      sku: input.sku.toUpperCase(),
      name_ml: input.nameMl,
      name_en: input.nameEn,
      description_ml: input.descriptionMl,
      description_en: input.descriptionEn,
      price: input.price,
      sale_price: input.salePrice,
      stock_qty: input.stockQty,
      images: input.images,
      is_active: input.isActive,
      is_featured: input.isFeatured,
      sort_order: input.sortOrder,
    } as never)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return mapProduct(data as unknown as Record<string, unknown>);
}

export async function toggleProductFlag(
  id: string,
  field: "is_active" | "is_featured",
  value: boolean,
): Promise<void> {
  const { error } = await dbTable("products")
    .update({ [field]: value } as never)
    .eq("id", id);
  if (error) throw error;
}

export async function deleteProduct(id: string): Promise<void> {
  const { error } = await dbTable("products").delete().eq("id", id);
  if (error) throw error;
}
