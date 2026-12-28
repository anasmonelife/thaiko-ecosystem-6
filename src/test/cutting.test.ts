import { describe, expect, it } from "vitest";
import {
  addPatternPiece,
  blankPatternPiece,
  canApproveSmartCutting,
  canEditSmartCutting,
  canViewApprovedCutting,
  removePatternPiece,
  reorderPatternPieces,
  updatePatternPiece,
  validatePatternPiece,
} from "@/lib/cutting/types";
 
describe("Smart Cutting pattern pieces", () => {
  const makeId = () => {
    let i = 0;
    return () => `piece-${++i}`;
  };

  it("validates required fields, code format and duplicates", () => {
    const id = makeId();
    const empty = blankPatternPiece("m1", id, 0);
    expect(validatePatternPiece(empty).length).toBeGreaterThan(0);

    const valid = {
      ...empty,
      code: "FRT-BODY",
      nameEn: "Front Body",
      nameMl: "മുൻ ബോഡി",
      cutQuantity: 1,
      seamAllowance: 0.5,
      hemAllowance: 1,
    };
    expect(validatePatternPiece(valid)).toEqual([]);
    expect(validatePatternPiece(valid, ["frt-body"]).map((i) => i.field)).toContain("code");
  });

  it("adds, edits, reorders and deletes pieces while keeping sortOrder sequential", () => {
    const id = makeId();
    const a = { ...blankPatternPiece("m1", id, 0), code: "FRT", nameEn: "Front", nameMl: "മുൻ" };
    const b = { ...blankPatternPiece("m1", id, 1), code: "BCK", nameEn: "Back", nameMl: "പിൻ" };

    let list = addPatternPiece([], a);
    list = addPatternPiece(list, b);
    expect(list.map((p) => p.sortOrder)).toEqual([0, 1]);

    list = updatePatternPiece(list, { ...a, cutQuantity: 2 });
    expect(list[0]?.cutQuantity).toBe(2);

    list = reorderPatternPieces(list, 0, 1);
    expect(list.map((p) => p.code)).toEqual(["BCK", "FRT"]);
    expect(list.map((p) => p.sortOrder)).toEqual([0, 1]);

    list = removePatternPiece(list, a.id);
    expect(list.map((p) => p.code)).toEqual(["BCK"]);
    expect(list[0]?.sortOrder).toBe(0);
  });

  it("enforces role permissions for Smart Cutting", () => {
    expect(canEditSmartCutting(["fashion_designer"])).toBe(true);
    expect(canEditSmartCutting(["admin"])).toBe(true);
    expect(canEditSmartCutting(["super_admin"])).toBe(true);
    expect(canEditSmartCutting(["measurement_expert"])).toBe(false);
    expect(canEditSmartCutting(["tailor"])).toBe(false);

    expect(canApproveSmartCutting(["fashion_designer"])).toBe(false);
    expect(canApproveSmartCutting(["admin"])).toBe(true);
    expect(canApproveSmartCutting(["super_admin"])).toBe(true);

    expect(canViewApprovedCutting(["tailor"])).toBe(true);
    expect(canViewApprovedCutting(["measurement_expert"])).toBe(false);
  });
});
