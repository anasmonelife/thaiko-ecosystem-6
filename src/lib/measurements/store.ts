import { supabase } from "@/integrations/supabase/client";
import type {
  CustomerMeasurementRecord,
  MeasurementModelOption,
  MeasurementSummaryRow,
} from "./types";

const MEASUREMENT_COLUMNS =
  "id, customer_id, model_id, model_version, unit, values, notes, status, measured_by, measured_at, approved_by, approved_at, created_at, updated_at";

// Temporary wrappers until `customer_measurements` and `customers` are regenerated in types.ts
function measurementsTable() {
  return (
    supabase as unknown as {
      from: (table: "customer_measurements") => ReturnType<typeof supabase.from>;
    }
  ).from("customer_measurements");
}

function customersTable() {
  return (
    supabase as unknown as {
      from: (table: "customers") => ReturnType<typeof supabase.from>;
    }
  ).from("customers");
}

interface CustomerLookupRow {
  id: string;
  full_name: string;
  phone: string;
}

export async function listMeasurementModels(): Promise<MeasurementModelOption[]> {
  const { data, error } = await supabase
    .from("garment_models")
    .select("id, name, code")
    .order("name", { ascending: true });

  if (error) throw error;
  return (data ?? []) as MeasurementModelOption[];
}

export async function listMeasurements(): Promise<MeasurementSummaryRow[]> {
  const [measurementsRes, customersRes, modelsRes] = await Promise.all([
    measurementsTable().select(MEASUREMENT_COLUMNS).order("updated_at", { ascending: false }),
    customersTable().select("id, full_name, phone"),
    supabase.from("garment_models").select("id, name, code"),
  ]);

  if (measurementsRes.error) throw measurementsRes.error;
  if (customersRes.error) throw customersRes.error;
  if (modelsRes.error) throw modelsRes.error;

  const customersById = new Map<string, CustomerLookupRow>();
  for (const customer of (customersRes.data ?? []) as unknown as CustomerLookupRow[]) {
    customersById.set(customer.id, customer);
  }

  const modelsById = new Map<string, MeasurementModelOption>();
  for (const model of (modelsRes.data ?? []) as MeasurementModelOption[]) {
    modelsById.set(model.id, model);
  }

  const rows = (measurementsRes.data ?? []) as unknown as CustomerMeasurementRecord[];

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
