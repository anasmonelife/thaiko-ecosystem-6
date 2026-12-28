import { beforeEach, describe, expect, it, vi } from "vitest";
import { blankDraftingRule, reorderDraftingRules } from "@/lib/cutting/types";

type Row = Record<string, unknown>;
let tableRows: Row[] = [];
let forceError: string | null = null;

function createMockQuery() {
  let filters: Array<(row: Row) => boolean> = [];
  let mode: "select" | "delete" | "upsert" = "select"; 
  let payload: Row[] = [];

  const apply = () => tableRows.filter((row) => filters.every((fn) => fn(row)));

  const builder = {
    select: () => {
      mode = "select";
      return builder;
    },
    upsert: (rows: Row[]) => {
      mode = "upsert";
      payload = rows;
      return Promise.resolve().then(() => {
        if (forceError) return { error: { message: forceError } };
        for (const next of payload) {
          const idx = tableRows.findIndex((r) => r["id"] === next["id"]);
          if (idx >= 0) tableRows[idx] = { ...tableRows[idx], ...next };
          else tableRows.push({ ...next });
        }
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
      if (forceError) return Promise.resolve({ data: null, error: { message: forceError } });
      const data = [...apply()].sort((a, b) => Number(a[col] ?? 0) - Number(b[col] ?? 0));
      return Promise.resolve({ data, error: null });
    },
    then: (resolve: (value: unknown) => void) => {
      if (forceError) return resolve({ data: null, error: { message: forceError } });
      if (mode === "delete") {
        const toDelete = new Set(apply().map((r) => r["id"]));
        tableRows = tableRows.filter((r) => !toDelete.has(r["id"]));
        return resolve({ error: null });
      }
      return resolve({ data: apply(), error: null });
    },
  };

  return builder;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => createMockQuery(),
  },
}));

const { loadDraftingRules, saveDraftingRules } = await import("@/lib/cutting/store");

describe("drafting rules store persistence", () => {
  beforeEach(() => {
    tableRows = [];
    forceError = null;
  });

  it("saves and reloads rules with sort order preserved", async () => {
    const r1 = {
      ...blankDraftingRule("m1", 0, "p1", () => "r-1", 0),
      ruleKey: "FRONT_W",
      nameEn: "Front Width",
      nameMl: "മുൻ വീതി",
      expression: "BUST / 4",
    };
    const r2 = {
      ...blankDraftingRule("m1", 0, "p1", () => "r-2", 1),
      ruleKey: "BACK_W",
      nameEn: "Back Width",
      nameMl: "പിൻ വീതി",
      expression: "BUST / 4 + 0.5",
    };

    const saved = await saveDraftingRules("m1", 0, [r1, r2]);
    expect(saved).toEqual({ ok: true });

    const loaded = await loadDraftingRules("m1", 0);
    expect(loaded.error).toBeNull();
    expect(loaded.rules.map((r) => r.ruleKey)).toEqual(["FRONT_W", "BACK_W"]);
  });

  it("updates, reorders, and deletes rules", async () => {
    const r1 = {
      ...blankDraftingRule("m1", 0, "p1", () => "r-1", 0),
      ruleKey: "A",
      nameEn: "A",
      nameMl: "എ",
      expression: "BUST / 4",
    };
    const r2 = {
      ...blankDraftingRule("m1", 0, "p1", () => "r-2", 1),
      ruleKey: "B",
      nameEn: "B",
      nameMl: "ബി",
      expression: "A + 1",
    };
    await saveDraftingRules("m1", 0, [r1, r2]);

    const reordered = reorderDraftingRules([{ ...r1, expression: "BUST / 2" }, r2], 1, 0);
    await saveDraftingRules("m1", 0, reordered);

    const afterUpdate = await loadDraftingRules("m1", 0);
    expect(afterUpdate.rules.map((r) => r.ruleKey)).toEqual(["B", "A"]);
    expect(afterUpdate.rules[1]?.expression).toBe("BUST / 2");

    await saveDraftingRules("m1", 0, [reordered[0]!]);
    const afterDelete = await loadDraftingRules("m1", 0);
    expect(afterDelete.rules.map((r) => r.ruleKey)).toEqual(["B"]);
  });

  it("returns explicit error and preserves existing rows on upsert failure", async () => {
    const r1 = {
      ...blankDraftingRule("m1", 0, "p1", () => "r-1", 0),
      ruleKey: "KEEP_ME",
      nameEn: "Keep",
      nameMl: "സൂക്ഷിക്കുക",
      expression: "BUST / 4",
    };
    await saveDraftingRules("m1", 0, [r1]);

    forceError = "permission denied";
    const failed = await saveDraftingRules("m1", 0, [r1]);
    expect(failed.ok).toBe(false);
    expect(failed.error).toBe("permission denied");

    forceError = null;
    const stillThere = await loadDraftingRules("m1", 0);
    expect(stillThere.rules.map((r) => r.ruleKey)).toEqual(["KEEP_ME"]);
  });
});
