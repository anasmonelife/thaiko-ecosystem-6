import { describe, expect, it } from "vitest";
import {
  countMeasurementsByStatus,
  filterMeasurements,
  resolveMeasurementPoints,
  validateMeasurementValues,
  type MeasurementModelOption,
  type MeasurementSummaryRow,
} from "./types";
import type { MeasurementPoint } from "@/lib/garment-models";

const REQUIRED_POINT: MeasurementPoint = {
  id: "bust",
  name: "Bust",
  nameMl: "മാറ്",
  bodyArea: "Upper body",
  unit: "inch",
  required: true,
  instructionEn: "Measure around the fullest part.",
  instructionMl: "വീതിയുള്ള ഭാഗത്ത് ചുറ്റളവ് അളക്കുക.",
  referenceImage: "",
  videoUrl: "",
};

const OPTIONAL_POINT: MeasurementPoint = {
  ...REQUIRED_POINT,
  id: "sleeve",
  name: "Sleeve",
  nameMl: "കൈ",
  required: false,
};

const SAMPLE_ROWS: MeasurementSummaryRow[] = [
  {
    id: "m-1",
    customer_id: "c-1",
    model_id: "model-kurti",
    model_version: 2,
    unit: "inch",
    values: { bust: 36 },
    notes: null,
    status: "draft",
    measured_by: "u-1",
    measured_at: "2026-12-20T10:00:00.000Z",
    approved_by: null,
    approved_at: null,
    created_at: "2026-12-20T10:00:00.000Z",
    updated_at: "2026-12-20T10:00:00.000Z",
    customerName: "Anitha Nair",
    customerPhone: "9876543210",
    modelName: "Princess Kurti",
    modelCode: "PK-01",
  },
  {
    id: "m-2",
    customer_id: "c-2",
    model_id: "model-churidar",
    model_version: 1,
    unit: "cm",
    values: { waist: 72 },
    notes: "Loose fit",
    status: "submitted",
    measured_by: "u-1",
    measured_at: "2026-12-21T10:00:00.000Z",
    approved_by: null,
    approved_at: null,
    created_at: "2026-12-21T10:00:00.000Z",
    updated_at: "2026-12-21T10:00:00.000Z",
    customerName: "Meera Menon",
    customerPhone: "9123456789",
    modelName: "Straight Churidar",
    modelCode: "SC-01",
  },
  {
    id: "m-3",
    customer_id: "c-3",
    model_id: "model-kurti",
    model_version: 2,
    unit: "inch",
    values: { bust: 38 },
    notes: null,
    status: "approved",
    measured_by: "u-2",
    measured_at: "2026-12-22T10:00:00.000Z",
    approved_by: "admin-1",
    approved_at: "2026-12-23T10:00:00.000Z",
    created_at: "2026-12-22T10:00:00.000Z",
    updated_at: "2026-12-23T10:00:00.000Z",
    customerName: "Lakshmi Das",
    customerPhone: "9000111222",
    modelName: "Princess Kurti",
    modelCode: "PK-01",
  },
];

describe("measurements helpers", () => {
  it("allows a draft to omit required measurement points", () => {
    expect(validateMeasurementValues([REQUIRED_POINT], {}, "draft")).toEqual({
      values: {},
      error: null,
    });
  });

  it("requires missing required points when submitting", () => {
    const result = validateMeasurementValues([REQUIRED_POINT], {}, "submitted");
    expect(result.error).toContain("Required before submitting");
    expect(result.error).toContain("മാറ്");
  });

  it("allows an optional point to remain blank on submit", () => {
    expect(validateMeasurementValues([OPTIONAL_POINT], {}, "submitted")).toEqual({
      values: {},
      error: null,
    });
  });

  it.each(["0", "-1", "not-a-number"])("rejects invalid measurement value %s", (value) => {
    const result = validateMeasurementValues([OPTIONAL_POINT], { sleeve: value }, "draft");
    expect(result.error).toContain("greater than 0");
  });

  it("uses the exact matching published model version snapshot", () => {
    const model: MeasurementModelOption = {
      id: "model-1",
      name: "Kurti",
      code: "KUR-001",
      published_version: 2,
      isPublished: true,
      measurements: [OPTIONAL_POINT],
      measurementSnapshots: [
        { version: 1, measurements: [REQUIRED_POINT] },
        { version: 2, measurements: [OPTIONAL_POINT] },
      ],
    };

    expect(resolveMeasurementPoints(model, 1)).toEqual([REQUIRED_POINT]);
    expect(resolveMeasurementPoints(model, 2)).toEqual([OPTIONAL_POINT]);
  });

  it("falls back to current points when a model version snapshot is unavailable", () => {
    const model: MeasurementModelOption = {
      id: "model-1",
      name: "Kurti",
      code: "KUR-001",
      published_version: 2,
      isPublished: true,
      measurements: [OPTIONAL_POINT],
      measurementSnapshots: [],
    };

    expect(resolveMeasurementPoints(model, 1)).toEqual([OPTIONAL_POINT]);
  });

  it("counts measurements by status", () => {
    expect(countMeasurementsByStatus(SAMPLE_ROWS)).toEqual({
      draft: 1,
      submitted: 1,
      approved: 1,
      total: 3,
    });
  });

  it("filters by status tab", () => {
    const drafts = filterMeasurements(SAMPLE_ROWS, { tab: "draft", search: "", modelId: "" });
    const submitted = filterMeasurements(SAMPLE_ROWS, { tab: "submitted", search: "", modelId: "" });
    const all = filterMeasurements(SAMPLE_ROWS, { tab: "all", search: "", modelId: "" });

    expect(drafts.map((row) => row.id)).toEqual(["m-1"]);
    expect(submitted.map((row) => row.id)).toEqual(["m-2"]);
    expect(all).toHaveLength(3);
  });

  it("filters by customer name and phone", () => {
    const byName = filterMeasurements(SAMPLE_ROWS, { tab: "all", search: "anitha", modelId: "" });
    const byPhone = filterMeasurements(SAMPLE_ROWS, { tab: "all", search: "91234", modelId: "" });

    expect(byName.map((row) => row.id)).toEqual(["m-1"]);
    expect(byPhone.map((row) => row.id)).toEqual(["m-2"]);
  });

  it("combines status, model filter, and search", () => {
    const result = filterMeasurements(SAMPLE_ROWS, {
      tab: "all",
      search: "das",
      modelId: "model-kurti",
    });
    expect(result.map((row) => row.id)).toEqual(["m-3"]);

    const empty = filterMeasurements(SAMPLE_ROWS, {
      tab: "draft",
      search: "das",
      modelId: "model-kurti",
    });
    expect(empty).toHaveLength(0);
  });
});
