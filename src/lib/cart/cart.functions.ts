import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getCustomerSessionToken, sha256 } from "@/lib/customer-auth.server";

const cartItemInputSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().min(1).max(99),
  stitchingRequired: z.boolean(),
});

const validateCartInputSchema = z.object({
  items: z.array(cartItemInputSchema).max(50),
});

export interface ValidatedCartLine {
  productId: string;
  nameMl: string;
  nameEn: string;
  image: string | null;
  available: boolean;
  reason?: string;
  unitPrice: number;
  regularPrice: number;
  salePrice: number | null;
  stitchingEligible: boolean;
  stitchingRequired: boolean;
  stitchingPrice: number;
  requestedQty: number;
  stockQty: number;
  productLineTotal: number;
  stitchingLineTotal: number;
  lineTotal: number;
}

export interface ValidatedCartResult {
  ok: boolean;
  error?: string;
  lines: ValidatedCartLine[];
  productSubtotal: number;
  stitchingTotal: number;
  grandTotal: number;
  hasIssues: boolean;
}

interface DbProductCartRow {
  id: string;
  name: string;
  name_ml: string;
  price: number | string;
  sale_price: number | string | null;
  stitching_eligible: boolean;
  stitching_price: number | string;
  stock_quantity: number;
  is_active: boolean;
  images: unknown;
}

function firstImage(raw: unknown): string | null {
  if (!Array.isArray(raw)) return null;
  const first = raw[0];
  return typeof first === "string" ? first : null;
}

export const validateCustomerCart = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => validateCartInputSchema.parse(input))
  .handler(async ({ data }): Promise<ValidatedCartResult> => {
    const rawToken = getCustomerSessionToken();
    if (!rawToken) {
      return {
        ok: false,
        error: "ദയവായി വീണ്ടും സൈൻ ഇൻ ചെയ്യുക (Please sign in again)",
        lines: [],
        productSubtotal: 0,
        stitchingTotal: 0,
        grandTotal: 0,
        hasIssues: true,
      };
    }

    const tokenHash = await sha256(rawToken);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: session } = await supabaseAdmin
      .from("customer_sessions")
      .select("customer_id, expires_at")
      .eq("token_hash", tokenHash)
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();

    if (!session) {
      return {
        ok: false,
        error: "സെഷൻ കാലഹരണപ്പെട്ടു (Session expired)",
        lines: [],
        productSubtotal: 0,
        stitchingTotal: 0,
        grandTotal: 0,
        hasIssues: true,
      };
    }

    if (data.items.length === 0) {
      return {
        ok: true,
        lines: [],
        productSubtotal: 0,
        stitchingTotal: 0,
        grandTotal: 0,
        hasIssues: false,
      };
    }

    const uniqueIds = Array.from(new Set(data.items.map((item) => item.productId)));

    const { data: prodData, error: prodErr } = await supabaseAdmin
      .from("products")
      .select(
        "id, name, name_ml, price, sale_price, stitching_eligible, stitching_price, stock_quantity, is_active, images",
      )
      .in("id", uniqueIds);

    if (prodErr) {
      throw prodErr;
    }

    const prodRows = (prodData ?? []) as unknown as DbProductCartRow[];
    const prodMap = new Map<string, DbProductCartRow>();
    for (const row of prodRows) prodMap.set(row.id, row);

    const requestedByProduct = new Map<string, number>();
    for (const item of data.items) {
      requestedByProduct.set(
        item.productId,
        (requestedByProduct.get(item.productId) ?? 0) + item.quantity,
      );
    }

    let productSubtotal = 0;
    let stitchingTotal = 0;
    let hasIssues = false;

    const lines: ValidatedCartLine[] = data.items.map((item) => {
      const product = prodMap.get(item.productId);
      if (!product || !product.is_active) {
        hasIssues = true;
        return {
          productId: item.productId,
          nameMl: "ലഭ്യമല്ലാത്ത ഉൽപ്പന്നം",
          nameEn: "Unavailable product",
          image: null,
          available: false,
          reason: "ഈ ഉൽപ്പന്നം ഇപ്പോൾ ലഭ്യമല്ല (Product unavailable)",
          unitPrice: 0,
          regularPrice: 0,
          salePrice: null,
          stitchingEligible: false,
          stitchingRequired: false,
          stitchingPrice: 0,
          requestedQty: item.quantity,
          stockQty: 0,
          productLineTotal: 0,
          stitchingLineTotal: 0,
          lineTotal: 0,
        };
      }

      const regularPrice = Number(product.price);
      const salePrice = product.sale_price === null ? null : Number(product.sale_price);
      const unitPrice = salePrice ?? regularPrice;
      const stitchingEligible = Boolean(product.stitching_eligible);
      const stitchingApplied = stitchingEligible && item.stitchingRequired;
      const stitchingPrice = stitchingApplied ? Number(product.stitching_price ?? 0) : 0;

      const totalQtyForProduct = requestedByProduct.get(item.productId) ?? item.quantity;
      let available = true;
      let reason: string | undefined;

      if (product.stock_quantity <= 0) {
        available = false;
        reason = "സ്റ്റോക്ക് തീർന്നു (Out of stock)";
        hasIssues = true;
      } else if (totalQtyForProduct > product.stock_quantity) {
        available = false;
        reason = `കൈവശമുള്ളത് ${product.stock_quantity} എണ്ണം മാത്രം (Only ${product.stock_quantity} in stock)`;
        hasIssues = true;
      } else if (item.stitchingRequired && !stitchingEligible) {
        reason = "ഈ ഉൽപ്പന്നത്തിന് തയ്യൽ സൗകര്യം ലഭ്യമല്ല (Stitching not eligible)";
        hasIssues = true;
      }

      const productLineTotal = unitPrice * item.quantity;
      const stitchingLineTotal = stitchingPrice * item.quantity;
      const lineTotal = productLineTotal + stitchingLineTotal;

      productSubtotal += productLineTotal;
      stitchingTotal += stitchingLineTotal;

      const line: ValidatedCartLine = {
        productId: product.id,
        nameMl: product.name_ml,
        nameEn: product.name,
        image: firstImage(product.images),
        available,
        unitPrice,
        regularPrice,
        salePrice,
        stitchingEligible,
        stitchingRequired: stitchingApplied,
        stitchingPrice: stitchingEligible ? Number(product.stitching_price ?? 0) : 0,
        requestedQty: item.quantity,
        stockQty: product.stock_quantity,
        productLineTotal,
        stitchingLineTotal,
        lineTotal,
      };
      if (reason !== undefined) {
        line.reason = reason;
      }
      return line;
    });

    return {
      ok: true,
      lines,
      productSubtotal,
      stitchingTotal,
      grandTotal: productSubtotal + stitchingTotal,
      hasIssues,
    };
  });
