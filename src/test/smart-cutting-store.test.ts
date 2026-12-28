import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  blankPatternPiece,
  defaultCuttingSettings,
  type CuttingSettings,
  type PatternPiece,
} from "@/lib/cutting/types";

type Row = Record<string, unknown>;

let tables: Record<string, Row[]> = {
  garment_pattern_pieces: [],
  garment_cutting_settings: [],
};
let failTable: string | null = null;
let forceError: string | null = null;

function createMockQuery(table: string) {
  const filters: Array<(row: Row) => boolean> = [];
  let mode: "select" | "delete" | "upsert" = "select";

  const getRows = () => tables[table] ?? [];
  const setRows = (next: Row[]) => {
    tables[table] = next;
  };
  const apply = () => getRows().filter((row) => filters.every((fn) => fn(row)));

  const builder = {
    select: () => {
      mode = "select";
      return builder;
    },
    upsert: (input: Row | Row[], options?: { onConflict?: string }) => {
      mode = "upsert";
      const conflictKey = options?.onConflict ?? "id";
      const payload = Array.isArray(input) ? input : [input];
      return Promise.resolve().then(() => {
        if (forceError && (!failTable || failTable === table)) {
          return { error: { message: forceError } };
        }
        const rows = [...getRows()];
        for (const next of payload) {
          const idx = rows.findIndex((r) => r[conflictKey] === next[conflictKey]);
          if (idx >= 0) rows[idx] = { ...rows[idx], ...next };
          else rows.push({ ...next });
        }
        setRows(rows);
        return { error: null };
      });
    },
    delete: () => {
      mode = "delete";
      return builder;
    },
    eq: (col: string, val: unknown) => {
      filters.push((row) => row[col] === val);
      return builder;
    },
    not: (col: string, op: string, raw: string) => {
      if (op === "in") {
        const ids = raw
          .replace(/^\(|\)$/g, "")
          .split(",")
          .map((s) => s.trim());
        filters.push((row) => !ids.includes(String(row[col])));
      }
      return builder;
    },
    order: (col: string) => {
      if (forceError && (!failTable || failTable === table)) {
        return Promise.resolve({ data: null, error: { message: forceError } });
      }
      const data = [...apply()].sort((a, b) => Number(a[col] ?? 0) - Number(b[col] ?? 0));
      return Promise.resolve({ data, error: null });
    },
    maybeSingle: () => {
      if (forceError && (!failTable || failTable === table)) {
        return Promise.resolve({ data: null, error: { message: forceError } });
      }
      const first = apply()[0] ?? null;
      return Promise.resolve({ data: first, error: null });
    },
    then: (resolve: (value: unknown) => void) => {
      if (forceError && (!failTable || failTable === table)) {
        return resolve({ data: null, error: { message: forceError } });
      }
      if (mode === "delete") {
        const toDelete = new Set(apply().map((r) => r["id"]));
        setRows(getRows().filter((r) => !toDelete.has(r["id"])));
        return resolve({ error: null });
      }
      return resolve({ data: apply(), error: null });
    },
  };

  return builder;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => createMockQuery(table),
  },
}));

const { loadSmartCutting, saveSmartCutting } = await import("@/lib/cutting/store");

function sampleSettings(modelId: string): CuttingSettings {
  return {
    ...defaultCuttingSettings(modelId),
    fitType: "regular",
    fabricType: "Cotton",
    easeConfig: { bust: 2, waist: 1.5 },
    frontBackDistribution: { frontShare: 52, backShare: 48 },
    liningConfig: { required: true, type: "Cotton voile", fullLength: true, notes: "Pre-wash" },
  };
}

function samplePiece(modelId: string, id: string, code: string, order: number): PatternPiece {
  return {
    ...blankPatternPiece(modelId, () => id, order),
    code,
    nameEn: `Piece ${code}`,
    nameMl: `കഷണം ${code}`,
  };
}

describe("smart cutting store persistence", () => {
  beforeEach(() => {
    tables = {
      garment_pattern_pieces: [],
      garment_cutting_settings: [],
    };
    failTable = null;
    forceError = null;
  });

  it("returns default settings and empty pieces when nothing is saved", async () => {
    const result = await loadSmartCutting("m1");
    expect(result.error).toBeNull();
    expect(result.pieces).toEqual([]);
    expect(result.settings).toEqual(defaultCuttingSettings("m1"));
  });

  it("saves and reloads pattern pieces and cutting settings with sort order preserved", async () => {
    const p1 = samplePiece("m1", "p-1", "front", 0);
    const p2 = samplePiece("m1", "p-2", "back", 1);
    const settings = sampleSettings("m1");

    const saved = await saveSmartCutting("m1", [p1, p2], settings);
    expect(saved).toEqual({ ok: true });

    const loaded = await loadSmartCutting("m1");
    expect(loaded.error).toBeNull();
    expect(loaded.pieces.map((p) => p.code)).toEqual(["FRONT", "BACK"]);
    expect(loaded.settings.fabricType).toBe("Cotton");
    expect(loaded.settings.easeConfig).toEqual({ bust: 2, waist: 1.5 });
    expect(loaded.settings.frontBackDistribution).toEqual({ frontShare: 52, backShare: 48 });
    expect(loaded.settings.liningConfig).toEqual({
      required: true,
      type: "Cotton voile",
      fullLength: true,
      notes: "Pre-wash",
    });
  });

  it("reorders pieces and deletes only removed piece IDs", async () => {
    const p1 = samplePiece("m1", "p-1", "FRONT", 0);
    const p2 = samplePiece("m1", "p-2", "BACK", 1);
    const settings = sampleSettings("m1");

    await saveSmartCutting("m1", [p1, p2], settings);
    await saveSmartCutting("m1", [{ ...p2, nameEn: "Back Updated" }], settings);

    const loaded = await loadSmartCutting("m1");
    expect(loaded.error).toBeNull();
    expect(loaded.pieces.map((p) => p.id)).toEqual(["p-2"]);
    expect(loaded.pieces[0]?.nameEn).toBe("Back Updated");
  });

  it("returns an explicit error and keeps existing pieces when piece upsert fails", async () => {
    const p1 = samplePiece("m1", "p-1", "FRONT", 0);
    const settings = sampleSettings("m1");
    await saveSmartCutting("m1", [p1], settings);

    failTable = "garment_pattern_pieces";
    forceError = "piece upsert failed";
    const failed = await saveSmartCutting("m1", [p1], settings);
    expect(failed).toEqual({ ok: false, error: "piece upsert failed" });

    failTable = null;
    forceError = null;
    const loaded = await loadSmartCutting("m1");
    expect(loaded.pieces.map((p) => p.id)).toEqual(["p-1"]);
  });

  it("returns an explicit error when settings upsert fails", async () => {
    const p1 = samplePiece("m1", "p-1", "FRONT", 0);
    failTable = "garment_cutting_settings";
    forceError = "settings denied";

    const failed = await saveSmartCutting("m1", [p1], sampleSettings("m1"));
    expect(failed).toEqual({ ok: false, error: "settings denied" });
    expect(tables["garment_pattern_pieces"]).toHaveLength(0);
  });
});
