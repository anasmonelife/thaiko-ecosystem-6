import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  getCustomerSessionToken,
  sha256,
} from "@/lib/customer-auth.server";

async function requireSessionCustomerId(): Promise<string | null> {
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

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, "പേര് നൽകുക (Enter your full name)").max(120),
  panchayathId: z.string().trim().min(1).nullable(),
  wardNumber: z.number().int().min(1).max(200).nullable(),
});

export const updateCustomerProfile = createServerFn({ method: "POST" })
  .inputValidator((input: z.infer<typeof updateProfileSchema>) =>
    updateProfileSchema.parse(input),
  )
  .handler(async ({ data }) => {
    const customerId = await requireSessionCustomerId();
    if (!customerId) {
      return { ok: false as const, error: "ലോഗിൻ ചെയ്യുക (Please sign in)" };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: updated, error } = await supabaseAdmin
      .from("customers")
      .update({
        full_name: data.fullName,
        panchayath_id: data.panchayathId,
        ward_number: data.wardNumber,
      })
      .eq("id", customerId)
      .select("id, full_name, phone, panchayath_id, ward_number")
      .single();

    if (error || !updated) {
      return {
        ok: false as const,
        error: "പ്രൊഫൈൽ അപ്ഡേറ്റ് ചെയ്യാനായില്ല (Failed to update profile)",
      };
    }

    return {
      ok: true as const,
      customer: {
        id: updated.id,
        fullName: updated.full_name,
        phone: updated.phone,
        panchayathId: updated.panchayath_id,
        wardNumber: updated.ward_number,
      },
    };
  });

export interface CustomerPortalMeasurement {
  id: string;
  modelId: string;
  modelName: string;
  modelCode: string;
  modelVersion: number;
  unit: string;
  values: Record<string, number | string>;
  notes: string | null;
  status: string;
  measuredAt: string | null;
  updatedAt: string;
}

export const listMyCustomerMeasurements = createServerFn({ method: "GET" }).handler(
  async (): Promise<{
    ok: boolean;
    measurements: CustomerPortalMeasurement[];
  }> => {
    const customerId = await requireSessionCustomerId();
    if (!customerId) return { ok: false, measurements: [] };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [mRes, modelsRes] = await Promise.all([
      supabaseAdmin
        .from("customer_measurements")
        .select(
          "id, model_id, model_version, unit, values, notes, status, measured_at, updated_at",
        )
        .eq("customer_id", customerId)
        .order("updated_at", { ascending: false }),
      supabaseAdmin.from("garment_models").select("id, name, code"),
    ]);

    if (mRes.error) return { ok: true, measurements: [] };

    const modelsById = new Map(
      (modelsRes.data ?? []).map((m) => [m.id, m]),
    );

    return {
      ok: true,
      measurements: (mRes.data ?? []).map((row) => {
        const model = modelsById.get(row.model_id);
        const rawValues =
          typeof row.values === "object" && row.values !== null && !Array.isArray(row.values)
            ? (row.values as Record<string, number | string>)
            : {};

        return {
          id: row.id,
          modelId: row.model_id,
          modelName: model?.name ?? row.model_id,
          modelCode: model?.code ?? "—",
          modelVersion: row.model_version,
          unit: row.unit,
          values: rawValues,
          notes: row.notes,
          status: row.status,
          measuredAt: row.measured_at,
          updatedAt: row.updated_at,
        };
      }),
    };
  },
);
