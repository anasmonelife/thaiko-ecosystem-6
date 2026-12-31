import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizeMobile } from "@/lib/phone";
import { canManageStitching, type AppRole } from "@/lib/roles";
import {
  COLLECTION_METHODS,
  canTransitionStitchingStatus,  
  createStitchingBookingSchema,
  recordFabricReceiptSchema, 
  updateStitchingStatusSchema,
  upsertCollectionPointSchema,
  upsertPricingSchema,

  type AdminCollectionPointView,
  type CollectionMethod,
  type CollectionPointView,
  type FabricCondition,
  type FabricReceiptView,
  type StitchingBookingDetailView,
  type StitchingBookingView,
  type StitchingCollectionChargeOption,
  type StitchingJsonObject,
  type StitchingMeasurementOption,
  type StitchingModelOption,
  type StitchingPricingView,
  type StitchingStatusHistoryView,
  createSimpleStitchingRequestSchema,
  acceptExpertBookingSchema,
  assignMeasurementExpertSchema,
  assignTailorSchema,
  completeExpertMeasurementSchema,
  updateTailorJobStatusSchema,
  type ExpertBookingOptions,
  type PanchayathStaffOption,

  
} from "@/lib/stitching/types";


const BOOKING_SELECT =
  "id, booking_number, booking_type, customer_id, panchayath_id, model_id, model_version, measurement_id, quantity, fabric_details, requirements, collection_method, collection_point_snapshot, pickup_address_snapshot, customer_notes, status, stitching_price, collection_charge, additional_charges, total_amount, pricing_snapshot, assigned_measurement_expert_id, measurement_expert_accepted_at, assigned_tailor_id, tailor_assigned_by, tailor_assigned_at, created_at, updated_at";

async function resolveCustomerId(): Promise<string | null> {
  const { getCustomerSessionToken, sha256 } = await import("@/lib/customer-auth.server");
  const rawToken = getCustomerSessionToken();
  if (!rawToken) return null;
  const tokenHash = await sha256(rawToken);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: session } = await supabaseAdmin
    .from("customer_sessions")
    .select("customer_id, expires_at")
    .eq("token_hash", tokenHash)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  return session?.customer_id ?? null;
}

async function assertStaffStitchingAccess(
  supabase: { from: (t: "user_roles") => unknown },
  userId: string,
): Promise<boolean> {
  const client = supabase as {
    from: (t: "user_roles") => {
      select: (c: string) => { eq: (col: string, val: string) => Promise<{ data: Array<{ role: string }> | null }> };
    };
  };
  const { data: roleRows } = await client.from("user_roles").select("role").eq("user_id", userId);
  const roles = (roleRows ?? []).map((r) => r.role as AppRole);
  return canManageStitching(roles);
}

function mapBookingRow(row: Record<string, unknown>): StitchingBookingView {
  return {
    id: String(row["id"]),
    bookingNumber: String(row["booking_number"]),
    bookingType: String(row["booking_type"]),
    
    measurementId: row["measurement_id"] ? String(row["measurement_id"]) : null,
    quantity: Number(row["quantity"] ?? 1),
    fabricDetails: row["fabric_details"] ? String(row["fabric_details"]) : null,
    requirements: row["requirements"] ? String(row["requirements"]) : null,
    collectionMethod: row["collection_method"] ? String(row["collection_method"]) : null,
        collectionPointSnapshot: (row["collection_point_snapshot"] as StitchingJsonObject | null) ?? null,
    pickupAddressSnapshot: (row["pickup_address_snapshot"] as StitchingJsonObject | null) ?? null,

    customerNotes: row["customer_notes"] ? String(row["customer_notes"]) : null,
    status: String(row["status"]),
    stitchingPrice: Number(row["stitching_price"] ?? 0),
    collectionCharge: Number(row["collection_charge"] ?? 0),
    additionalCharges: Number(row["additional_charges"] ?? 0),
    totalAmount: Number(row["total_amount"] ?? 0),
       pricingSnapshot: (row["pricing_snapshot"] as StitchingJsonObject | null) ?? null,

    createdAt: String(row["created_at"]),
    updatedAt: String(row["updated_at"]),

  panchayathId: row["panchayath_id"] ? String(row["panchayath_id"]) : null,
  modelId: row["model_id"] ? String(row["model_id"]) : null,
  modelVersion: row["model_version"] != null ? Number(row["model_version"]) : null,
    customerId: row["customer_id"] ? String(row["customer_id"]) : null,
    assignedMeasurementExpertId: row["assigned_measurement_expert_id"]
      ? String(row["assigned_measurement_expert_id"])
      : null,
    measurementExpertAcceptedAt: row["measurement_expert_accepted_at"]
      ? String(row["measurement_expert_accepted_at"])
      : null,
    assignedTailorId: row["assigned_tailor_id"] ? String(row["assigned_tailor_id"]) : null,
    tailorAssignedBy: row["tailor_assigned_by"] ? String(row["tailor_assigned_by"]) : null,
    tailorAssignedAt: row["tailor_assigned_at"] ? String(row["tailor_assigned_at"]) : null,

    
  };
}

function mapRpcError(message: string): string {
  if (message.includes("MODEL_UNAVAILABLE")) {
    return "തിരഞ്ഞെടുത്ത മോഡൽ ലഭ്യമല്ല (Selected model is unavailable)";
  }
  if (message.includes("MODEL_VERSION_MISMATCH")) {
    return "മോഡൽ പതിപ്പ് പുതുക്കിയിട്ടുണ്ട്, വീണ്ടും തിരഞ്ഞെടുക്കുക (Model version changed)";
  }
  if (message.includes("MEASUREMENT_REQUIRED")) {
    return "അംഗീകൃത അളവ് തിരഞ്ഞെടുക്കുക (Approved measurement required)";
  }
  if (message.includes("MEASUREMENT_NOT_FOUND")) {
    return "അളവ് കണ്ടെത്താനായില്ല (Measurement not found)";
  }
  if (message.includes("MEASUREMENT_NOT_APPROVED")) {
    return "അംഗീകരിച്ച (locked) അളവ് മാത്രമേ ഉപയോഗിക്കാനാകൂ (Measurement must be approved)";
  }
  if (message.includes("MEASUREMENT_MODEL_MISMATCH")) {
    return "തിരഞ്ഞെടുത്ത അളവ് ഈ മോഡലിന്റേതല്ല (Measurement does not match model)";
  }
  if (message.includes("COLLECTION_POINT_REQUIRED") || message.includes("COLLECTION_POINT_UNAVAILABLE")) {
    return "സാധുവായ കളക്ഷൻ പോയിന്റ് തിരഞ്ഞെടുക്കുക (Collection point unavailable)";
  }
  if (message.includes("PICKUP_ADDRESS_REQUIRED")) {
    return "സാധുവായ പിക്കപ്പ് വിലാസം നൽകുക (Pickup address required)";
  }
  if (message.includes("PRICING_NOT_CONFIGURED")) {
    return "ഈ മോഡലിന് തയ്യൽ നിരക്ക് ഇതുവരെ നിശ്ചയിച്ചിട്ടില്ല (Stitching price not configured)";
  }
  if (message.includes("COLLECTION_PRICING_NOT_CONFIGURED")) {
    return "ഈ കളക്ഷൻ രീതിയുടെ നിരക്ക് നിശ്ചയിച്ചിട്ടില്ല (Collection charge not configured)";
    
  }
   if (message.includes("PANCHAYATH_REQUIRED")) {
    return "ദയവായി നിങ്ങളുടെ പഞ്ചായത്ത് തിരഞ്ഞെടുക്കുക (Please select your panchayath)";
  }
  if (message.includes("COLLECTION_POINT_PANCHAYATH_MISMATCH")) {
    return "നിങ്ങളുടെ പഞ്ചായത്തിലെ കളക്ഷൻ പോയിന്റ് മാത്രം തിരഞ്ഞെടുക്കുക (Collection point must be in your panchayath)";
  }

  return "ബുക്കിംഗ് നൽകാൻ കഴിഞ്ഞില്ല (Could not create booking)";
}

 

/** Public list of active Thaiko collection points */
export const listPublicCollectionPoints = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ ok: boolean; points: CollectionPointView[] }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("thaiko_collection_points" as never)
      .select("id, name_ml, name_en, panchayath_id, ward_number, address, contact_phone, opening_hours")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    if (error || !data) return { ok: false, points: [] };
    return {
      ok: true,
      points: (data as Array<Record<string, unknown>>).map((row) => ({
        id: String(row["id"]),
        nameMl: String(row["name_ml"]),
        nameEn: String(row["name_en"]),
        panchayathId: row["panchayath_id"] ? String(row["panchayath_id"]) : null,
        wardNumber: row["ward_number"] != null ? Number(row["ward_number"]) : null,
        address: String(row["address"]),
        contactPhone: row["contact_phone"] ? String(row["contact_phone"]) : null,
        openingHours: row["opening_hours"] ? String(row["opening_hours"]) : null,
      })),
    };
  },
);

/** Customer creates an independent stitching booking (booking_type = 'customer_fabric') */
export const createStitchingBooking = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => createStitchingBookingSchema.parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; bookingId?: string; bookingNumber?: string; error?: string }> => {
    const customerId = await resolveCustomerId();
    if (!customerId) {
      return { ok: false, error: "ദയവായി വീണ്ടും സൈൻ ഇൻ ചെയ്യുക (Please sign in again)" };
    }

    let pickupSnapshot: Record<string, unknown> | null = null;
    if (data.collectionMethod !== "collection_point" && data.pickupAddress) {
      const normalized = normalizeMobile(data.pickupAddress.phone);
      if (!normalized) {
        return { ok: false, error: "സാധുവായ 10 അക്ക മൊബൈൽ നമ്പർ നൽകുക (Invalid mobile number)" };
      }
      pickupSnapshot = {
        name: data.pickupAddress.name,
        phone: normalized,
        panchayath_id: data.pickupAddress.panchayathId ?? null,
        ward_number: data.pickupAddress.wardNumber ?? null,
        address: data.pickupAddress.address,
      };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const rpcArgs = {
      _customer_id: customerId,
      _model_id: data.modelId,
      _model_version: data.modelVersion,
      _measurement_id: data.measurementId,
      _quantity: data.quantity,
      _fabric_details: data.fabricDetails ?? null,
      _requirements: data.requirements ?? null,
      _collection_method: data.collectionMethod,
      _collection_point_id: data.collectionMethod === "collection_point" ? (data.collectionPointId ?? null) : null,
      _pickup_address: pickupSnapshot,
      _customer_notes: data.customerNotes ?? null,
      _idempotency_key: data.idempotencyKey,
    };

    const { data: bookingId, error } = await supabaseAdmin.rpc(
      "create_stitching_booking" as never,
      rpcArgs as never,
    );

    if (error || !bookingId) {
      return { ok: false, error: mapRpcError(error?.message ?? "") };
    }

    const { data: bookingRow } = await supabaseAdmin
      .from("stitching_bookings")
      .select("booking_number")
      .eq("id", String(bookingId))
      .single();

    return {
      ok: true,
      bookingId: String(bookingId),
      bookingNumber: bookingRow?.booking_number ?? "",
    };
  });

/** Customer submits simplified stitching request (Collection Method only, Panchayath enforced) */
export const createSimpleStitchingRequest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => createSimpleStitchingRequestSchema.parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; bookingId?: string; bookingNumber?: string; error?: string }> => {
    const customerId = await resolveCustomerId();
    if (!customerId) {
      return { ok: false, error: "ദയവായി വീണ്ടും സൈൻ ഇൻ ചെയ്യുക (Please sign in again)" };
    }

    let pickupSnapshot: Record<string, unknown> | null = null;
    if (data.collectionMethod !== "collection_point" && data.pickupAddress) {
      const normalized = normalizeMobile(data.pickupAddress.phone);
      if (!normalized) {
        return { ok: false, error: "സാധുവായ 10 അക്ക മൊബൈൽ നമ്പർ നൽകുക (Invalid mobile number)" };
      }
      pickupSnapshot = {
        name: data.pickupAddress.name,
        phone: normalized,
        panchayath_id: data.panchayathId,
        ward_number: data.pickupAddress.wardNumber ?? null,
        address: data.pickupAddress.address,
      };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: bookingId, error } = await supabaseAdmin.rpc(
      "create_simple_stitching_request" as never,
      {
        _customer_id: customerId,
        _panchayath_id: data.panchayathId,
        _collection_method: data.collectionMethod,
        _collection_point_id:
          data.collectionMethod === "collection_point" ? (data.collectionPointId ?? null) : null,
        _pickup_address: pickupSnapshot,
        _idempotency_key: data.idempotencyKey,
      } as never,
    );

    if (error || !bookingId) {
      return { ok: false, error: mapRpcError(error?.message ?? "") };
    }

    const { data: bookingRow } = await supabaseAdmin
      .from("stitching_bookings")
      .select("booking_number")
      .eq("id", String(bookingId))
      .single();

    return {
      ok: true,
      bookingId: String(bookingId),
      bookingNumber: bookingRow?.booking_number ?? "",
    };
  });



/** Customer lists only their own independent stitching bookings */
export const listCustomerStitchingBookings = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ ok: boolean; bookings: StitchingBookingView[]; error?: string }> => {
    const customerId = await resolveCustomerId();
    if (!customerId) {
      return { ok: false, bookings: [], error: "ദയവായി വീണ്ടും സൈൻ ഇൻ ചെയ്യുക (Please sign in again)" };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("stitching_bookings")
      .select(BOOKING_SELECT)
      .eq("customer_id", customerId)
      .eq("booking_type", "customer_fabric")
      .order("created_at", { ascending: false });

    if (error) return { ok: false, bookings: [], error: "ബുക്കിംഗുകൾ ലഭ്യമാക്കാൻ കഴിഞ്ഞില്ല" };
    return {
      ok: true,
      bookings: (data ?? []).map((row) => mapBookingRow(row as unknown as Record<string, unknown>)),
    };
  },
);

/** Customer views a single booking (strictly owned by customerId) */
export const getCustomerStitchingBooking = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ bookingId: z.string().uuid() }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; booking?: StitchingBookingView; error?: string }> => {
    const customerId = await resolveCustomerId();
    if (!customerId) {
      return { ok: false, error: "ദയവായി വീണ്ടും സൈൻ ഇൻ ചെയ്യുക (Please sign in again)" };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("stitching_bookings")
      .select(BOOKING_SELECT)
      .eq("id", data.bookingId)
      .eq("customer_id", customerId)
      .maybeSingle();

    if (error || !row) {
      return { ok: false, error: "ബുക്കിംഗ് കണ്ടെത്താനായില്ല (Booking not found)" };
    }
    return { ok: true, booking: mapBookingRow(row as unknown as Record<string, unknown>) };
  });

/** Staff/Admin list all stitching bookings */
export const listStaffStitchingBookings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ ok: boolean; bookings: StitchingBookingView[]; error?: string }> => {
    const allowed = await assertStaffStitchingAccess(context.supabase, context.userId);
    if (!allowed) return { ok: false, bookings: [], error: "അനുമതിയില്ല (Access denied)" };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("stitching_bookings")
      .select(BOOKING_SELECT)
      .order("created_at", { ascending: false })
      .limit(200);

    if (error) return { ok: false, bookings: [], error: "ബുക്കിംഗുകൾ ലഭ്യമാക്കാൻ കഴിഞ്ഞില്ല" };
    return {
      ok: true,
      bookings: (data ?? []).map((row) => mapBookingRow(row as unknown as Record<string, unknown>)),
    };
  });

/** Staff/Admin updates booking status and appends history */
/** Staff/Admin updates booking status and appends history */
export const updateStitchingBookingStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => updateStitchingStatusSchema.parse(input))
  .handler(async ({ context, data }): Promise<{ ok: boolean; error?: string }> => {
    const allowed = await assertStaffStitchingAccess(context.supabase, context.userId);
    if (!allowed) return { ok: false, error: "അനുമതിയില്ല (Access denied)" };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: current } = await supabaseAdmin
      .from("stitching_bookings")
      .select("id, status")
      .eq("id", data.bookingId)
      .maybeSingle();

    if (!current) return { ok: false, error: "ബുക്കിംഗ് കണ്ടെത്താനായില്ല (Booking not found)" };

    if (current.status === data.status) {
      return {
        ok: false,
        error: "ഇതേ സ്റ്റാറ്റസിലാണ് ബുക്കിംഗ് (Booking is already in this status)",
      };
    }

    if (!canTransitionStitchingStatus(current.status, data.status)) {
      return {
        ok: false,
        error: `ഈ സ്റ്റാറ്റസ് മാറ്റം അനുവദനീയമല്ല: ${current.status} → ${data.status} (Invalid status transition)`,
      };
    }

    const { data: updated, error: updateError } = await supabaseAdmin
      .from("stitching_bookings")
      .update({ status: data.status })
      .eq("id", data.bookingId)
      .eq("status", current.status)
      .select("id")
      .maybeSingle();

    if (updateError) return { ok: false, error: "Status മാറ്റാൻ കഴിഞ്ഞില്ല" };
    if (!updated) {
      return {
        ok: false,
        error: "ബുക്കിംഗ് സ്റ്റാറ്റസ് ഇതിനകം മാറിയിരിക്കുന്നു; വീണ്ടും ശ്രമിക്കുക (Status changed concurrently, please refresh)",
      };
    }

    const { error: historyError } = await supabaseAdmin
      .from("stitching_booking_status_history" as never)
      .insert({
        booking_id: data.bookingId,
        from_status: current.status,
        to_status: data.status,
        changed_by_staff_id: context.userId,
        note: data.note ?? null,
      } as never);

    if (historyError) {
      return { ok: false, error: "Status history രേഖപ്പെടുത്താൻ കഴിഞ്ഞില്ല (Could not record status history)" };
    }

    return { ok: true };
  });

/** Staff/Admin records physical fabric receipt (once per booking) */
export const recordFabricReceipt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => recordFabricReceiptSchema.parse(input))
  .handler(async ({ context, data }): Promise<{ ok: boolean; error?: string }> => {
    const allowed = await assertStaffStitchingAccess(context.supabase, context.userId);
    if (!allowed) return { ok: false, error: "അനുമതിയില്ല (Access denied)" };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: current } = await supabaseAdmin
      .from("stitching_bookings")
      .select("id, status")
      .eq("id", data.bookingId)
      .maybeSingle();

    if (!current) return { ok: false, error: "ബുക്കിംഗ് കണ്ടെത്താനായില്ല (Booking not found)" };

    const { data: existingReceipt } = await supabaseAdmin
      .from("stitching_fabric_receipts")
      .select("id")
      .eq("booking_id", data.bookingId)
      .maybeSingle();

    if (existingReceipt) {
      return {
        ok: false,
        error: "ഈ ബുക്കിംഗിന് തുണി രസീത് ഇതിനകം രേഖപ്പെടുത്തിയിട്ടുണ്ട് (Fabric receipt already recorded for this booking)",
      };
    }

    if (!canTransitionStitchingStatus(current.status, "fabric_received")) {
      return {
        ok: false,
        error: `ഈ സ്റ്റാറ്റസിൽ (${current.status}) തുണി രസീത് രേഖപ്പെടുത്താനാകില്ല (Cannot record fabric receipt in current status)`,
      };
    }

    const { error: receiptError } = await supabaseAdmin
      .from("stitching_fabric_receipts" as never)
      .insert({
        booking_id: data.bookingId,
        received_via: data.receivedVia,
        collection_point_id: data.collectionPointId ?? null,
        fabric_condition: data.fabricCondition,
        measured_length_m: data.measuredLengthM ?? null,
        color_notes: data.colorNotes ?? null,
        condition_notes: data.conditionNotes ?? null,
        received_by: context.userId,
        received_at: new Date().toISOString(),
      } as never);

    if (receiptError) {
      if ((receiptError as { code?: string }).code === "23505") {
        return {
          ok: false,
          error: "ഈ ബുക്കിംഗിന് തുണി രസീത് ഇതിനകം രേഖപ്പെടുത്തിയിട്ടുണ്ട് (Fabric receipt already recorded for this booking)",
        };
      }
      return { ok: false, error: "തുണി രസീത് സേവ് ചെയ്യാൻ കഴിഞ്ഞില്ല" };
    }

    const { data: updated, error: updateError } = await supabaseAdmin
      .from("stitching_bookings")
      .update({ status: "fabric_received" })
      .eq("id", data.bookingId)
      .eq("status", current.status)
      .select("id")
      .maybeSingle();

    if (updateError || !updated) {
      return { ok: false, error: "Status മാറ്റാൻ കഴിഞ്ഞില്ല (Could not update status)" };
    }

    const { error: historyError } = await supabaseAdmin
      .from("stitching_booking_status_history" as never)
      .insert({
        booking_id: data.bookingId,
        from_status: current.status,
        to_status: "fabric_received",
        changed_by_staff_id: context.userId,
        note: `Fabric received (${data.fabricCondition})`,
      } as never);

    if (historyError) {
      return { ok: false, error: "Status history രേഖപ്പെടുത്താൻ കഴിഞ്ഞില്ല (Could not record status history)" };
    }

    return { ok: true };
  });



/** Admin list configurable stitching pricing rows */
export const listStaffStitchingPricing = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ ok: boolean; items: StitchingPricingView[]; error?: string }> => {
    const allowed = await assertStaffStitchingAccess(context.supabase, context.userId);
    if (!allowed) return { ok: false, items: [], error: "അനുമതിയില്ല (Access denied)" };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("thaiko_stitching_pricing" as never)
      .select("*")
      .order("pricing_type", { ascending: true })
      .order("effective_from", { ascending: false });

    if (error) return { ok: false, items: [], error: "Pricing ലഭ്യമാക്കാൻ കഴിഞ്ഞില്ല" };
    return {
      ok: true,
      items: (data as Array<Record<string, unknown>>).map((row) => ({
        id: String(row["id"]),
        pricingType: row["pricing_type"] as "model" | "category" | "collection",
        modelId: row["model_id"] ? String(row["model_id"]) : null,
        categoryId: row["category_id"] ? String(row["category_id"]) : null,
        collectionMethod: (row["collection_method"] as StitchingPricingView["collectionMethod"]) ?? null,
        baseStitchingPrice: row["base_stitching_price"] != null ? Number(row["base_stitching_price"]) : null,
        collectionCharge: row["collection_charge"] != null ? Number(row["collection_charge"]) : null,
        additionalCharge: Number(row["additional_charge"] ?? 0),
        labelMl: row["label_ml"] ? String(row["label_ml"]) : null,
        labelEn: row["label_en"] ? String(row["label_en"]) : null,
        isActive: Boolean(row["is_active"]),
        effectiveFrom: String(row["effective_from"]),
        effectiveTo: row["effective_to"] ? String(row["effective_to"]) : null,
        notes: row["notes"] ? String(row["notes"]) : null,
      })),
    };
  });

/** Admin create/update configurable stitching pricing row (existing booking snapshots stay unchanged) */
export const upsertStaffStitchingPricing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => upsertPricingSchema.parse(input))
  .handler(async ({ context, data }): Promise<{ ok: boolean; id?: string; error?: string }> => {
    const allowed = await assertStaffStitchingAccess(context.supabase, context.userId);
    if (!allowed) return { ok: false, error: "അനുമതിയില്ല (Access denied)" };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const payload: Record<string, unknown> = {
      pricing_type: data.pricingType,
      model_id: data.pricingType === "model" ? (data.modelId ?? null) : null,
      category_id: data.pricingType === "category" ? (data.categoryId ?? null) : null,
      collection_method: data.pricingType === "collection" ? (data.collectionMethod ?? null) : null,
      base_stitching_price: data.pricingType === "collection" ? null : (data.baseStitchingPrice ?? null),
      collection_charge: data.pricingType === "collection" ? (data.collectionCharge ?? null) : null,
      additional_charge: data.additionalCharge,
      label_ml: data.labelMl ?? null,
      label_en: data.labelEn ?? null,
      is_active: data.isActive,
      effective_from: data.effectiveFrom ?? new Date().toISOString(),
      effective_to: data.effectiveTo ?? null,
      notes: data.notes ?? null,
    };

    if (data.id) {
      const { error } = await supabaseAdmin
        .from("thaiko_stitching_pricing" as never)
        .update(payload as never)
        .eq("id", data.id);
      if (error) return { ok: false, error: "Pricing അപ്ഡേറ്റ് ചെയ്യാൻ കഴിഞ്ഞില്ല" };
      return { ok: true, id: data.id };
    }

    payload["created_by"] = context.userId;
    const { data: inserted, error } = await supabaseAdmin
      .from("thaiko_stitching_pricing" as never)
      .insert(payload as never)
      .select("id")
      .single();

    if (error || !inserted) return { ok: false, error: "Pricing ചേർക്കാൻ കഴിഞ്ഞില്ല" };
    return { ok: true, id: String((inserted as Record<string, unknown>)["id"]) };
  });

function mapHistoryRow(row: {
  id: string;
  from_status: string | null;
  to_status: string;
  note: string | null;
  created_at: string;
}): StitchingStatusHistoryView {
  return {
    id: row.id,
    fromStatus: row.from_status,
    toStatus: row.to_status,
    note: row.note,
    createdAt: row.created_at,
  };
}

function mapReceiptRow(row: {
  id: string;
  received_via: string;
  collection_point_id: string | null;
  fabric_condition: string;
  measured_length_m: number | null;
  color_notes: string | null;
  condition_notes: string | null;
  received_at: string;
}): FabricReceiptView {
  return {
    id: row.id,
    receivedVia: row.received_via as CollectionMethod,
    collectionPointId: row.collection_point_id,
    fabricCondition: row.fabric_condition as FabricCondition,
    measuredLengthM: row.measured_length_m != null ? Number(row.measured_length_m) : null,
    colorNotes: row.color_notes,
    conditionNotes: row.condition_notes,
    receivedAt: row.received_at,
  };
}

/** Customer options for the booking form: published models, customer's locked measurements, pricing preview */
export const listCustomerStitchingOptions = createServerFn({ method: "GET" }).handler(
  async (): Promise<{
    ok: boolean;
    models: StitchingModelOption[];
    measurements: StitchingMeasurementOption[];
    collectionCharges: StitchingCollectionChargeOption[];
    error?: string;
  }> => {
    const customerId = await resolveCustomerId();
    if (!customerId) {
      return {
        ok: false,
        models: [],
        measurements: [],
        collectionCharges: [],
        error: "ദയവായി വീണ്ടും സൈൻ ഇൻ ചെയ്യുക (Please sign in again)",
      };
    }

    const nowIso = new Date().toISOString();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [modelsRes, measurementsRes, pricingRes] = await Promise.all([
      supabaseAdmin
        .from("garment_models")
        .select("id, code, name, category, published_version")
        .eq("status", "published")
        .gt("published_version", 0)
        .order("name", { ascending: true }),
      supabaseAdmin
        .from("customer_measurements")
        .select("id, model_id, model_version, unit, measured_at, approved_at")
        .eq("customer_id", customerId)
        .eq("status", "locked")
        .order("measured_at", { ascending: false }),
      supabaseAdmin
        .from("thaiko_stitching_pricing")
        .select(
          "pricing_type, model_id, category_id, collection_method, base_stitching_price, collection_charge, additional_charge, label_ml, label_en, effective_from, effective_to",
        )
        .eq("is_active", true)
        .lte("effective_from", nowIso)
        .order("effective_from", { ascending: false }),
    ]);

    if (modelsRes.error || measurementsRes.error || pricingRes.error) {
      return {
        ok: false,
        models: [],
        measurements: [],
        collectionCharges: [],
        error: "ബുക്കിംഗ് വിവരങ്ങൾ ലഭ്യമാക്കാൻ കഴിഞ്ഞില്ല (Could not load booking options)",
      };
    }

    const activePricing = (pricingRes.data ?? []).filter(
      (p) => !p.effective_to || p.effective_to > nowIso,
    );

    const models: StitchingModelOption[] = (modelsRes.data ?? []).map((m) => {
      const modelPrice = activePricing.find(
        (p) => p.pricing_type === "model" && p.model_id === m.id && p.base_stitching_price != null,
      );
      const categoryPrice = activePricing.find(
        (p) =>
          p.pricing_type === "category" &&
          p.category_id === m.category &&
          p.base_stitching_price != null,
      );
      const chosen = modelPrice ?? categoryPrice;
      return {
        id: m.id,
        code: m.code,
        name: m.name,
        category: m.category,
        publishedVersion: m.published_version,
        basePrice: chosen?.base_stitching_price != null ? Number(chosen.base_stitching_price) : null,
        additionalCharge: chosen ? Number(chosen.additional_charge ?? 0) : 0,
      };
    });

    const measurements: StitchingMeasurementOption[] = (measurementsRes.data ?? []).map((r) => ({
      id: r.id,
      modelId: r.model_id,
      modelVersion: r.model_version,
      unit: r.unit,
      measuredAt: r.measured_at,
      approvedAt: r.approved_at,
    }));

    const collectionCharges: StitchingCollectionChargeOption[] = COLLECTION_METHODS.map((method) => {
      const row = activePricing.find(
        (p) => p.pricing_type === "collection" && p.collection_method === method,
      );
      if (row) {
        return {
          collectionMethod: method,
          charge: row.collection_charge != null ? Number(row.collection_charge) : 0,
          additionalCharge: Number(row.additional_charge ?? 0),
          labelMl: row.label_ml,
          labelEn: row.label_en,
          configured: true,
        };
      }
      if (method === "collection_point") {
        return {
          collectionMethod: method,
          charge: 0,
          additionalCharge: 0,
          labelMl: "കളക്ഷൻ പോയിന്റ്",
          labelEn: "Collection Point Drop-off",
          configured: true,
        };
      }
      return {
        collectionMethod: method,
        charge: null,
        additionalCharge: 0,
        labelMl: null,
        labelEn: null,
        configured: false,
      };
    });

    return { ok: true, models, measurements, collectionCharges };
  },
);

/** Customer views a single booking with status timeline and fabric receipt confirmation */
export const getCustomerStitchingBookingDetail = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ bookingId: z.string().uuid() }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean; booking?: StitchingBookingDetailView; error?: string }> => {
    const customerId = await resolveCustomerId();
    if (!customerId) {
      return { ok: false, error: "ദയവായി വീണ്ടും സൈൻ ഇൻ ചെയ്യുക (Please sign in again)" };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("stitching_bookings")
      .select(BOOKING_SELECT)
      .eq("id", data.bookingId)
      .eq("customer_id", customerId)
      .maybeSingle();

    if (error || !row) {
      return { ok: false, error: "ബുക്കിംഗ് കണ്ടെത്താനായില്ല (Booking not found)" };
    }

    const [historyRes, receiptRes] = await Promise.all([
      supabaseAdmin
        .from("stitching_booking_status_history")
        .select("id, from_status, to_status, note, created_at")
        .eq("booking_id", data.bookingId)
        .order("created_at", { ascending: true }),
      supabaseAdmin
        .from("stitching_fabric_receipts")
        .select(
          "id, received_via, collection_point_id, fabric_condition, measured_length_m, color_notes, condition_notes, received_at",
        )
        .eq("booking_id", data.bookingId)
        .maybeSingle(),
    ]);

    return {
      ok: true,
      booking: {
        ...mapBookingRow(row as unknown as Record<string, unknown>),
        history: (historyRes.data ?? []).map(mapHistoryRow),
        fabricReceipt: receiptRes.data ? mapReceiptRow(receiptRes.data) : null,
      },
    };
  });

/** Admin lists all collection points (including inactive) */
export const listStaffCollectionPoints = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ ok: boolean; points: AdminCollectionPointView[]; error?: string }> => {
    const allowed = await assertStaffStitchingAccess(context.supabase, context.userId);
    if (!allowed) return { ok: false, points: [], error: "അനുമതിയില്ല (Access denied)" };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("thaiko_collection_points")
      .select(
        "id, name_ml, name_en, panchayath_id, ward_number, address, contact_phone, opening_hours, is_active, sort_order, created_at, updated_at",
      )
      .order("sort_order", { ascending: true })
      .order("name_en", { ascending: true });

    if (error || !data) {
      return { ok: false, points: [], error: "കളക്ഷൻ പോയിന്റുകൾ ലഭ്യമാക്കാൻ കഴിഞ്ഞില്ല" };
    }

    return {
      ok: true,
      points: data.map((row) => ({
        id: row.id,
        nameMl: row.name_ml,
        nameEn: row.name_en,
        panchayathId: row.panchayath_id,
        wardNumber: row.ward_number,
        address: row.address,
        contactPhone: row.contact_phone,
        openingHours: row.opening_hours,
        isActive: row.is_active,
        sortOrder: row.sort_order,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })),
    };
  });

/** Admin creates or updates a collection point */
export const upsertStaffCollectionPoint = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => upsertCollectionPointSchema.parse(input))
  .handler(async ({ context, data }): Promise<{ ok: boolean; id?: string; error?: string }> => {
    const allowed = await assertStaffStitchingAccess(context.supabase, context.userId);
    if (!allowed) return { ok: false, error: "അനുമതിയില്ല (Access denied)" };

    const phone = data.contactPhone ? (normalizeMobile(data.contactPhone) ?? data.contactPhone.trim()) : null;
    const payload = {
      name_ml: data.nameMl,
      name_en: data.nameEn,
      panchayath_id: data.panchayathId ?? null,
      ward_number: data.wardNumber ?? null,
      address: data.address,
      contact_phone: phone,
      opening_hours: data.openingHours?.trim() || null,
      is_active: data.isActive,
      sort_order: data.sortOrder,
    };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.id) {
      const { error } = await supabaseAdmin
        .from("thaiko_collection_points")
        .update(payload)
        .eq("id", data.id);
      if (error) return { ok: false, error: "കളക്ഷൻ പോയിന്റ് അപ്ഡേറ്റ് ചെയ്യാൻ കഴിഞ്ഞില്ല" };
      return { ok: true, id: data.id };
    }

    const { data: inserted, error } = await supabaseAdmin
      .from("thaiko_collection_points")
      .insert(payload)
      .select("id")
      .single();

    if (error || !inserted) return { ok: false, error: "കളക്ഷൻ പോയിന്റ് ചേർക്കാൻ കഴിഞ്ഞില്ല" };
    return { ok: true, id: inserted.id };
  });

/** Admin views a single booking with status timeline and fabric receipt */
export const getStaffStitchingBookingDetail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ bookingId: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }): Promise<{ ok: boolean; booking?: StitchingBookingDetailView; error?: string }> => {
    const allowed = await assertStaffStitchingAccess(context.supabase, context.userId);
    if (!allowed) return { ok: false, error: "അനുമതിയില്ല (Access denied)" };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("stitching_bookings")
      .select(BOOKING_SELECT)
      .eq("id", data.bookingId)
      .maybeSingle();

    if (error || !row) {
      return { ok: false, error: "ബുക്കിംഗ് കണ്ടെത്താനായില്ല (Booking not found)" };
    }

    const [historyRes, receiptRes] = await Promise.all([
      supabaseAdmin
        .from("stitching_booking_status_history")
        .select("id, from_status, to_status, note, created_at")
        .eq("booking_id", data.bookingId)
        .order("created_at", { ascending: true }),
      supabaseAdmin
        .from("stitching_fabric_receipts")
        .select(
          "id, received_via, collection_point_id, fabric_condition, measured_length_m, color_notes, condition_notes, received_at",
        )
        .eq("booking_id", data.bookingId)
        .maybeSingle(),
    ]);

    return {
      ok: true,
      booking: {
        ...mapBookingRow(row as unknown as Record<string, unknown>),
        history: (historyRes.data ?? []).map(mapHistoryRow),
        fabricReceipt: receiptRes.data ? mapReceiptRow(receiptRes.data) : null,
      },
    };
  });

