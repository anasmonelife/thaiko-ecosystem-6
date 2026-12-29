import { supabase } from "@/integrations/supabase/client";
import type { GarmentModel, MeasurementPoint } from "@/lib/garment-models";
import type {
  CustomerMeasurementRecord,
  MeasurementCustomerOption,
  MeasurementInput,
  MeasurementModelOption,
  MeasurementSummaryRow,
} from "./types";

const MEASUREMENT_COLUMNS =
  "id, customer_id, model_id, model_version, unit, values, notes, status, measured_by, measured_at, approved_by, approved_at, created_at, updated_at";

function extractPoints(raw: unknown): MeasurementPoint[] {
  if (!raw || typeof raw !== "object") return [];
  const data = raw as Partial<GarmentModel>;
  return Array.isArray(data.measurements) ? data.measurements : [];
}

export async function listMeasurementCustomers(): Promise<MeasurementCustomerOption[]> {
  const { data, error } = await supabase
    .from("customers")
    .select("id, full_name, phone")
    .order("full_name", { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export async function listMeasurementModels(): Promise<MeasurementModelOption[]> {
  const { data, error } = await supabase
    .from("garment_models")
    .select("id, name, code, published_version, data")
    .order("name", { ascending: true });

  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    code: row.code,
    published_version: row.published_version,
    measurements: extractPoints(row.data),
  }));
}

export async function listMeasurements(): Promise<MeasurementSummaryRow[]> {
  const [measurementsRes, customersRes, modelsRes] = await Promise.all([
    supabase
      .from("customer_measurements")
      .select(MEASUREMENT_COLUMNS)
      .order("updated_at", { ascending: false }),
    supabase.from("customers").select("id, full_name, phone"),
    supabase.from("garment_models").select("id, name, code"),
  ]);

  if (measurementsRes.error) throw measurementsRes.error;
  if (customersRes.error) throw customersRes.error;
  if (modelsRes.error) throw modelsRes.error;

  const customersById = new Map(
    (customersRes.data ?? []).map((customer) => [customer.id, customer]),
  );
  const modelsById = new Map(
    (modelsRes.data ?? []).map((model) => [model.id, model]),
  );

  const rows = (measurementsRes.data ?? []) as CustomerMeasurementRecord[];

  return rows.map((row) => {
    const customer = customersById.get(row.customer_id);
    const model = modelsById.get(row.model_id);

    return {
      ...row,
      customerName: customer?.full_name ?? "അജ്ഞാത ഉപഭോക്താവ് (Unknown Customer)",
      customerPhone: customer?.phone ?? "—",
      modelName: model?.name ?? row.model_id,
      modelCode: model?.code ?? "—",
    };
  });
}

export async function saveMeasurement(input: MeasurementInput, userId: string): Promise<void> {
  const now = new Date().toISOString();

  if (input.id) {
    const { error } = await supabase
      .from("customer_measurements")
      .update({
        customer_id: input.customer_id,
        model_id: input.model_id,
        model_version: input.model_version,
        unit: input.unit,
        values: input.values,
        notes: input.notes,
        status: input.status,
        updated_at: now,
      })
      .eq("id", input.id);

    if (error) throw error;
    return;
  }

  const { error } = await supabase.from("customer_measurements").insert({
    customer_id: input.customer_id,
    model_id: input.model_id,
    model_version: input.model_version,
    unit: input.unit,
    values: input.values,
    notes: input.notes,
    status: input.status,
    measured_by: userId,
    measured_at: now,
    created_at: now,
    updated_at: now,
  });

  if (error) throw error;
}
