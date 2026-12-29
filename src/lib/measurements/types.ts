import type { MeasurementPoint, MeasurementUnit } from "@/lib/garment-models";

export const MEASUREMENT_STATUSES = ["draft", "submitted", "approved"] as const;

export type MeasurementStatus = (typeof MEASUREMENT_STATUSES)[number];
export type MeasurementTab = "draft" | "submitted" | "all";

export interface CustomerMeasurementRecord {
  id: string;
  customer_id: string;
  model_id: string;
  model_version: number;
  unit: string;
  values: Record<string, unknown>;
  notes: string | null;
  status: MeasurementStatus;
  measured_by: string;
  measured_at: string;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MeasurementCustomerOption {
  id: string;
  full_name: string;
  phone: string;
}

export interface MeasurementModelOption {
  id: string;
  name: string;
  code: string;
  published_version: number;
  isPublished: boolean;
  measurements: MeasurementPoint[];
  measurementSnapshots: MeasurementModelVersionSnapshot[];
}

export interface MeasurementModelVersionSnapshot {
  version: number;
  measurements: MeasurementPoint[];
}

export interface MeasurementSummaryRow extends CustomerMeasurementRecord {
  customerName: string;
  customerPhone: string;
  modelName: string;
  modelCode: string;
}

export interface MeasurementCounts {
  draft: number;
  submitted: number;
  approved: number;
  total: number;
}

export interface MeasurementFilters {
  tab: MeasurementTab;
  search: string;
  modelId: string;
}

export interface MeasurementInput {
  id?: string;
  customer_id: string;
  model_id: string;
  model_version: number;
  unit: MeasurementUnit;
  values: Record<string, number>;
  notes: string | null;
  status: "draft" | "submitted";
}

export function resolveMeasurementPoints(
  model: Pick<MeasurementModelOption, "measurements" | "measurementSnapshots">,
  version: number,
): MeasurementPoint[] {
  const snapshot = model.measurementSnapshots.find((item) => item.version === version);
  return snapshot?.measurements ?? model.measurements;
}

export const MEASUREMENT_STATUS_LABELS: Record<MeasurementStatus, { ml: string; en: string }> = {
  draft: { ml: "ഡ്രാഫ്റ്റ്", en: "Draft" },
  submitted: { ml: "സമർപ്പിച്ചത്", en: "Submitted" },
  approved: { ml: "അംഗീകരിച്ചത്", en: "Approved" },
};

export function countMeasurementsByStatus(
  rows: readonly Pick<MeasurementSummaryRow, "status">[],
): MeasurementCounts {
  let draft = 0;
  let submitted = 0;
  let approved = 0;

  for (const row of rows) {
    if (row.status === "draft") draft += 1;
    else if (row.status === "submitted") submitted += 1;
    else if (row.status === "approved") approved += 1;
  }

  return { draft, submitted, approved, total: rows.length };
}

export function filterMeasurements(
  rows: readonly MeasurementSummaryRow[],
  filters: MeasurementFilters,
): MeasurementSummaryRow[] {
  const query = filters.search.trim().toLowerCase();
  const digitsQuery = query.replace(/\D/g, "");

  return rows.filter((row) => {
    if (filters.tab !== "all" && row.status !== filters.tab) {
      return false;
    }

    if (filters.modelId && row.model_id !== filters.modelId) {
      return false;
    }

    if (!query) return true;

    const nameMatch = row.customerName.toLowerCase().includes(query);
    const phoneMatch =
      row.customerPhone.toLowerCase().includes(query) ||
      (digitsQuery.length > 0 && row.customerPhone.replace(/\D/g, "").includes(digitsQuery));

    return nameMatch || phoneMatch;
  });
}

export function validateMeasurementValues(
  points: readonly MeasurementPoint[],
  rawValues: Record<string, string>,
  status: "draft" | "submitted",
): { values: Record<string, number>; error: string | null } {
  const values: Record<string, number> = {};

  for (const point of points) {
    const text = (rawValues[point.id] ?? "").trim();
    if (!text) {
      if (status === "submitted" && point.required) {
        return {
          values: {},
          error: `${point.nameMl || point.name} (${point.name}) നിർബന്ധമാണ് — സമർപ്പിക്കും മുമ്പ് നൽകുക. (Required before submitting.)`,
        };
      }
      continue;
    }

    const num = Number(text);
    if (!Number.isFinite(num) || num <= 0) {
      return {
        values: {},
        error: `${point.nameMl || point.name} (${point.name}) — സാധുവായ അളവ് (0-ൽ കൂടുതൽ) നൽകുക. (Enter a valid number greater than 0.)`,
      };
    }
    values[point.id] = num;
  }

  return { values, error: null };
}
