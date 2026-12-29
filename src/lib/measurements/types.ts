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

export interface MeasurementModelOption {
  id: string;
  name: string;
  code: string;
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
