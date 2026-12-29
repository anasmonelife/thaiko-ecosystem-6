import { supabase } from "@/integrations/supabase/client";
import type { MeasurementPoint } from "@/lib/garment-models";
import type {
  CustomerMeasurementRecord,
  MeasurementCustomerOption,
  MeasurementInput,
  MeasurementModelOption,
  MeasurementModelVersionSnapshot,
  MeasurementSummaryRow,
} from "./types";

const MEASUREMENT_COLUMNS =
  "id, customer_id, model_id, model_version, unit, values, notes, status, measured_by, measured_at, approved_by, approved_at, created_at, updated_at";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isMeasurementPoint(value: unknown): value is MeasurementPoint {
  if (!isRecord(value)) return false;
  return (
    typeof value["id"] === "string" &&
    typeof value["name"] === "string" &&
    typeof value["nameMl"] === "string" &&
    typeof value["bodyArea"] === "string" &&
    (value["unit"] === "inch" || value["unit"] === "cm") &&
    typeof value["required"] === "boolean" &&
    typeof value["instructionEn"] === "string" &&
    typeof value["instructionMl"] === "string" &&
    typeof value["referenceImage"] === "string" &&
    typeof value["videoUrl"] === "string"
  );
}

function readPoints(value: unknown): MeasurementPoint[] | null {
  if (!Array.isArray(value)) return null;
  return value.filter(isMeasurementPoint);
}

function readModelMeasurementData(raw: unknown): {
  measurements: MeasurementPoint[];
  measurementSnapshots: MeasurementModelVersionSnapshot[];
} {
  if (!isRecord(raw)) return { measurements: [], measurementSnapshots: [] };

  const measurements = readPoints(raw["measurements"]) ?? [];
  const history = raw["history"];
  const measurementSnapshots: MeasurementModelVersionSnapshot[] = [];

  if (Array.isArray(history)) {
    for (const entry of history) {
      if (!isRecord(entry) || !Number.isInteger(entry["version"]) || !isRecord(entry["snapshot"])) {
        continue;
      }
      const snapshotPoints = readPoints(entry["snapshot"]["measurements"]);
      if (snapshotPoints === null) continue;
      measurementSnapshots.push({
        version: entry["version"] as number,
        measurements: snapshotPoints,
      });
    }
  }

  return { measurements, measurementSnapshots };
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
    .select("id, name, code, status, published_version, data")
    .order("name", { ascending: true });

  if (error) throw error;
  return (data ?? []).map((row) => {
    const modelData = readModelMeasurementData(row.data);
    return {
      id: row.id,
      name: row.name,
      code: row.code,
      published_version: row.published_version,
      isPublished: row.status === "published" && row.published_version > 0,
      measurements: modelData.measurements,
      measurementSnapshots: modelData.measurementSnapshots,
    };
  });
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
    const { data, error } = await supabase
      .from("customer_measurements")
      .update({
        unit: input.unit,
        values: input.values,
        notes: input.notes,
        status: input.status,
        updated_at: now,
      })
      .eq("id", input.id)
      .eq("status", "draft")
      .select("id")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error("This measurement is no longer an editable draft");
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
