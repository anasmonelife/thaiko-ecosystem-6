import { z } from "zod";

/** Maps to existing public.garment_categories (text primary key). */
export interface ProductCategory {
  id: string;
  codePrefix: string;
  nameMl: string;
  nameEn: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  categoryId: string | null;
  sku: string;
  slug: string;
  nameMl: string;
  nameEn: string;
  descriptionMl: string;
  descriptionEn: string;
  price: number;
  salePrice: number | null;
  stockQty: number;
  images: string[];
  isActive: boolean;
  isFeatured: boolean;
  sortOrder: number;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Customer portal catalogue item (public active-only view). */
export interface CatalogueProduct {
  id: string;
  categoryId: string | null;
  categoryNameMl: string | null;
  categoryNameEn: string | null;
  sku: string;
  slug: string;
  nameMl: string;
  nameEn: string;
  descriptionMl: string;
  descriptionEn: string;
  price: number;
  salePrice: number | null;
  inStock: boolean;
  stockQty: number;
  images: string[];
  isFeatured: boolean;
}

export const productFormSchema = z
  .object({
    categoryId: z.string().trim().min(1).nullable(),
    sku: z.string().trim().min(2, "SKU നൽകുക (Enter SKU)").max(40),
    nameMl: z.string().trim().min(1, "മലയാളം പേര് നൽകുക (Enter Malayalam name)").max(160),
    nameEn: z.string().trim().min(1, "English name നൽകുക (Enter English name)").max(160),
    descriptionMl: z.string().trim().max(2000).default(""),
    descriptionEn: z.string().trim().max(2000).default(""),
    price: z.number().finite().min(0, "വില 0 അല്ലെങ്കിൽ അതിൽ കൂടുതലായിരിക്കണം"),
    salePrice: z.number().finite().min(0).nullable(),
    stockQty: z.number().int().min(0, "സ്റ്റോക്ക് 0 അല്ലെങ്കിൽ അതിൽ കൂടുതലായിരിക്കണം"),
    images: z.array(z.string().url()).max(8),
    isActive: z.boolean(),
    isFeatured: z.boolean(),
    sortOrder: z.number().int().min(0),
  })
  .refine(
    (data) => data.salePrice === null || data.salePrice <= data.price,
    {
      message: "ഓഫർ വില സാധാരണ വിലയേക്കാൾ കുറവായിരിക്കണം (Sale price must be <= regular price)",
      path: ["salePrice"],
    },
  );

export type ProductFormInput = z.infer<typeof productFormSchema>;

export function toProductSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}
/** Customer portal catalogue item (public active-only view). */
export interface CatalogueProduct {
  id: string;
  categoryId: string | null;
  categoryNameMl: string | null;
  categoryNameEn: string | null;
  sku: string;
  slug: string;
  nameMl: string;
  nameEn: string;
  descriptionMl: string;
  descriptionEn: string;
  price: number;
  salePrice: number | null;
  stitchingEligible: boolean;
  stitchingPrice: number;
  inStock: boolean;
  stockQty: number;
  images: string[];
  isFeatured: boolean;
}
