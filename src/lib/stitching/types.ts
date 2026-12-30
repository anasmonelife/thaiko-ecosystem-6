import { z } from "zod";

export const STITCHING_STATUSES = [
  "pending",
  "confirmed",
  "awaiting_fabric",
  "fabric_received",
  "measurement_verified",
  "cutting",
  "stitching",
  "in_progress",
  "quality_check",
  "ready_for_delivery",
  "delivered",
  "completed",
  "cancelled",
] as const;

export type StitchingStatus = (typeof STITCHING_STATUSES)[number];

export const COLLECTION_METHODS = [
  "home_pickup",
  "collection_point",
  "special_collection",
] as const;

export type CollectionMethod = (typeof COLLECTION_METHODS)[number];

export const FABRIC_CONDITIONS = [
  "good",
  "minor_defect",
  "damaged",
  "insufficient",
] as const;

export type FabricCondition = (typeof FABRIC_CONDITIONS)[number];

export const pickupAddressSchema = z.object({
  name: z.string().trim().min(2, "പേര് നൽകുക (Enter name)").max(120),
  phone: z.string().trim().min(10, "10 അക്ക മൊബൈൽ നമ്പർ നൽകുക (Enter valid mobile)"),
  panchayathId: z.string().uuid().nullable().optional(),
  wardNumber: z.number().int().min(1).max(200).nullable().optional(),
  address: z.string().trim().min(5, "വിലാസം നൽകുക (Enter address)").max(500),
});

export const createStitchingBookingSchema = z
  .object({
    modelId: z.string().trim().min(1, "മോഡൽ തിരഞ്ഞെടുക്കുക (Select model)").max(120),
    modelVersion: z.number().int().min(1),
    measurementId: z.string().uuid("അളവ് തിരഞ്ഞെടുക്കുക (Select measurement)"),
    quantity: z.number().int().min(1).max(50).default(1),
    fabricDetails: z.string().trim().max(500).optional(),
    requirements: z.string().trim().max(1000).optional(),
    collectionMethod: z.enum(COLLECTION_METHODS),
    collectionPointId: z.string().uuid().nullable().optional(),
    pickupAddress: pickupAddressSchema.nullable().optional(),
    customerNotes: z.string().trim().max(500).optional(),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .superRefine((val, ctx) => {
    if (val.collectionMethod === "collection_point" && !val.collectionPointId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["collectionPointId"],
        message: "കളക്ഷൻ പോയിന്റ് തിരഞ്ഞെടുക്കുക (Select a collection point)",
      });
    }
    if (val.collectionMethod !== "collection_point" && !val.pickupAddress) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["pickupAddress"],
        message: "പിക്കപ്പ് വിലാസം നൽകുക (Enter pickup address)",
      });
    }
  });

export const updateStitchingStatusSchema = z.object({
  bookingId: z.string().uuid(),
  status: z.enum(STITCHING_STATUSES),
  note: z.string().trim().max(500).optional(),
});

export const recordFabricReceiptSchema = z.object({
  bookingId: z.string().uuid(),
  receivedVia: z.enum(COLLECTION_METHODS),
  collectionPointId: z.string().uuid().nullable().optional(),
  fabricCondition: z.enum(FABRIC_CONDITIONS),
  measuredLengthM: z.number().min(0).max(100).nullable().optional(),
  colorNotes: z.string().trim().max(300).optional(),
  conditionNotes: z.string().trim().max(500).optional(),
});

export const upsertPricingSchema = z
  .object({
    id: z.string().uuid().optional(),
    pricingType: z.enum(["model", "category", "collection"]),
    modelId: z.string().trim().min(1).nullable().optional(),
    categoryId: z.string().trim().min(1).nullable().optional(),
    collectionMethod: z.enum(COLLECTION_METHODS).nullable().optional(),
    baseStitchingPrice: z.number().min(0).nullable().optional(),
    collectionCharge: z.number().min(0).nullable().optional(),
    additionalCharge: z.number().min(0).default(0),
    labelMl: z.string().trim().max(120).optional(),
    labelEn: z.string().trim().max(120).optional(),
    isActive: z.boolean().default(true),
    effectiveFrom: z.string().datetime().optional(),
    effectiveTo: z.string().datetime().nullable().optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.pricingType === "model" && (!val.modelId || val.baseStitchingPrice == null)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "മോഡലും തയ്യൽ നിരക്കും ആവശ്യമാണ് (Model and base price required)",
      });
    }
    if (val.pricingType === "category" && (!val.categoryId || val.baseStitchingPrice == null)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "വിഭാഗവും തയ്യൽ നിരക്കും ആവശ്യമാണ് (Category and base price required)",
      });
    }
    if (val.pricingType === "collection" && (!val.collectionMethod || val.collectionCharge == null)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "കളക്ഷൻ രീതിയും നിരക്കും ആവശ്യമാണ് (Collection method and charge required)",
      });
    }
  });
export type StitchingJsonValue =
  | string
  | number
  | boolean
  | null
  | { [key: string]: StitchingJsonValue | undefined }
  | StitchingJsonValue[];

export type StitchingJsonObject = {
  [key: string]: StitchingJsonValue | undefined;
};

export interface CollectionPointView {
  id: string;
  nameMl: string;
  nameEn: string;
  panchayathId: string | null;
  wardNumber: number | null;
  address: string;
  contactPhone: string | null;
  openingHours: string | null;
}

export interface StitchingBookingView {
  id: string;
  bookingNumber: string;
  bookingType: string;
  modelId: string;
  modelVersion: number;
  measurementId: string | null;
  quantity: number;
  fabricDetails: string | null;
  requirements: string | null;
  collectionMethod: string | null;
  collectionPointSnapshot: Record<string, unknown> | null;
  pickupAddressSnapshot: Record<string, unknown> | null;
  customerNotes: string | null;
  status: string;
  stitchingPrice: number;
  collectionCharge: number;
  additionalCharges: number;
  totalAmount: number;
  pricingSnapshot: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface StitchingPricingView {
  id: string;
  pricingType: "model" | "category" | "collection";
  modelId: string | null;
  categoryId: string | null;
  collectionMethod: CollectionMethod | null;
  baseStitchingPrice: number | null;
  collectionCharge: number | null;
  additionalCharge: number;
  labelMl: string | null;
  labelEn: string | null;
  isActive: boolean;
  effectiveFrom: string;
  effectiveTo: string | null;
  notes: string | null;
}
