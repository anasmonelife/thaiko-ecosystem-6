import { describe, expect, it } from "vitest";
import { calculateCuttingPlan } from "@/lib/cutting/engine";
import { generatePieceSvg } from "@/lib/cutting/svg-generator";
import {
  blankDraftingRule,
  blankPatternPiece,
  defaultCuttingSettings,
} from "@/lib/cutting/types";

describe("cutting calculation engine", () => {
  it("computes net and cut dimensions with fold and seam/hem allowances", () => {
    const piece = {
      ...blankPatternPiece("m1", () => "p-front", 0),
      code: "FRONT",
      nameEn: "Front Body",
      nameMl: "മുൻഭാഗം",
      foldRequirement: "center_fold" as const,
      seamAllowance: 0.5,
      hemAllowance: 1.0,
      allowanceUnit: "inch" as const,
    };

    const rules = [
      {
        ...blankDraftingRule("m1", 0, "p-front", () => "r-w", 0),
        ruleKey: "FRONT_W",
        nameEn: "Front Width",
        nameMl: "മുൻ വീതി",
        targetDimension: "pattern_width",
        expression: "BUST / 4 + EASE_BUST / 4",
        unit: "inch" as const,
      },
      {
        ...blankDraftingRule("m1", 0, "p-front", () => "r-l", 1),
        ruleKey: "FRONT_L",
        nameEn: "Front Length",
        nameMl: "മുൻ നീളം",
        targetDimension: "pattern_length",
        expression: "LENGTH",
        unit: "inch" as const,
      },
    ];

    const settings = {
      ...defaultCuttingSettings("m1"),
      easeUnit: "inch" as const,
      easeConfig: { bust: 2 },
    };

    const result = calculateCuttingPlan({
      pieces: [piece],
      settings,
      rules,
      measurements: { BUST: 36, LENGTH: 40 },
      measurementUnit: "inch",
      outputUnit: "inch",
    });

    expect(result.ok).toBe(true);
    expect(result.pieces).toHaveLength(1);

    const calc = result.pieces[0]!;
    expect(calc.netWidth).toBeCloseTo(9.5, 4);
    expect(calc.cutWidth).toBeCloseTo(10.0, 4); // on fold -> 1x seam allowance
    expect(calc.netLength).toBeCloseTo(40, 4);
    expect(calc.cutLength).toBeCloseTo(41.5, 4); // top seam + bottom hem
  });

  it("reports bilingual error when a circular dependency exists", () => {
    const piece = {
      ...blankPatternPiece("m1", () => "p1", 0),
      code: "P1",
      nameEn: "Piece 1",
      nameMl: "കഷണം 1",
    };

    const rules = [
      {
        ...blankDraftingRule("m1", 0, "p1", () => "r1", 0),
        ruleKey: "RULE_A",
        expression: "RULE_B + 1",
      },
      {
        ...blankDraftingRule("m1", 0, "p1", () => "r2", 1),
        ruleKey: "RULE_B",
        expression: "RULE_A + 1",
      },
    ];

    const result = calculateCuttingPlan({
      pieces: [piece],
      settings: defaultCuttingSettings("m1"),
      rules,
      measurements: { BUST: 36 },
      measurementUnit: "inch",
    });

    expect(result.ok).toBe(false);
    expect(result.cycles.length).toBeGreaterThan(0);
    expect(result.issues.some((i) => i.code === "circular_dependency")).toBe(true);
  });

  it("converts evaluated dimensions and allowances into the selected output unit", () => {
    const piece = {
      ...blankPatternPiece("m1", () => "p-unit", 0),
      code: "UNIT",
      nameEn: "Unit Test Piece",
      nameMl: "യൂണിറ്റ് പരിശോധന പീസ്",
      foldRequirement: "center_fold" as const,
      seamAllowance: 0.5,
      hemAllowance: 0.25,
      allowanceUnit: "inch" as const,
    };
    const rule = {
      ...blankDraftingRule("m1", 0, "p-unit", () => "r-unit", 0, "inch"),
      ruleKey: "UNIT_WIDTH",
      targetDimension: "pattern_width",
      expression: "BUST / 2",
    };

    const result = calculateCuttingPlan({
      pieces: [piece],
      settings: defaultCuttingSettings("m1"),
      rules: [rule],
      measurements: { BUST: 36 },
      measurementUnit: "inch",
      outputUnit: "cm",
    });

    const calculated = result.pieces[0]!;
    expect(calculated.netWidth).toBeCloseTo(45.72, 4);
    expect(calculated.cutWidth).toBeCloseTo(46.99, 4);
    expect(calculated.hemAllowance).toBeCloseTo(0.635, 4);
    expect(calculated.unit).toBe("cm");
  });

  it("reports a bilingual missing-measurement error for an unprovided variable", () => {
    const piece = blankPatternPiece("m1", () => "p-missing", 0);
    const rule = {
      ...blankDraftingRule("m1", 0, "p-missing", () => "r-missing", 0),
      ruleKey: "NECK_WIDTH",
      expression: "NECK / 4",
    };

    const result = calculateCuttingPlan({
      pieces: [piece],
      settings: defaultCuttingSettings("m1"),
      rules: [rule],
      measurements: {},
      measurementUnit: "inch",
    });

    expect(result.ok).toBe(false);
    expect(result.issues.some((issue) => issue.code === "missing_variable")).toBe(true);
    expect(result.pieces[0]?.dimensions[0]?.error?.ml).toContain("അളവ് ലഭ്യമല്ല");
    expect(result.pieces[0]?.dimensions[0]?.error?.en).toContain("Missing variable");
  });

  it("does not calculate disabled rules", () => {
    const piece = blankPatternPiece("m1", () => "p-disabled", 0);
    const rule = {
      ...blankDraftingRule("m1", 0, "p-disabled", () => "r-disabled", 0),
      ruleKey: "DISABLED_WIDTH",
      expression: "BUST / 4",
      isEnabled: false,
    };

    const result = calculateCuttingPlan({
      pieces: [piece],
      settings: defaultCuttingSettings("m1"),
      rules: [rule],
      measurements: { BUST: 36 },
      measurementUnit: "inch",
    });

    expect(result.ok).toBe(true);
    expect(result.pieces[0]?.dimensions).toHaveLength(0);
    expect(result.pieces[0]?.issues.some((issue) => issue.code === "no_rules_for_piece")).toBe(true);
  });

  it("adds seam allowance to both sides of non-fold pieces and keeps the requested quantity", () => {
    const piece = {
      ...blankPatternPiece("m1", () => "p-no-fold", 0),
      code: "NOFOLD",
      foldRequirement: "none" as const,
      cutQuantity: 3,
      seamAllowance: 0.5,
      allowanceUnit: "inch" as const,
    };
    const rule = {
      ...blankDraftingRule("m1", 0, "p-no-fold", () => "r-no-fold", 0),
      ruleKey: "NOFOLD_WIDTH",
      expression: "WIDTH",
    };

    const result = calculateCuttingPlan({
      pieces: [piece],
      settings: defaultCuttingSettings("m1"),
      rules: [rule],
      measurements: { WIDTH: 8 },
      measurementUnit: "inch",
    });

    expect(result.pieces[0]?.cutWidth).toBeCloseTo(9, 4);
    expect(result.pieces[0]?.cutQuantity).toBe(3);
  });

  it("generates deterministic SVG containing bilingual labels, fold marker, and cut size", () => {
    const piece = {
      ...blankPatternPiece("m1", () => "p-front", 0),
      code: "FRONT",
      nameEn: "Front Body",
      nameMl: "മുൻഭാഗം",
      foldRequirement: "center_fold" as const,
      seamAllowance: 0.5,
      hemAllowance: 1.0,
    };

    const rules = [
      {
        ...blankDraftingRule("m1", 0, "p-front", () => "r-w", 0),
        ruleKey: "FRONT_W",
        targetDimension: "pattern_width",
        expression: "BUST / 4",
      },
      {
        ...blankDraftingRule("m1", 0, "p-front", () => "r-l", 1),
        ruleKey: "FRONT_L",
        targetDimension: "pattern_length",
        expression: "LENGTH",
      },
    ];

    const result = calculateCuttingPlan({
      pieces: [piece],
      settings: defaultCuttingSettings("m1"),
      rules,
      measurements: { BUST: 36, LENGTH: 40 },
      measurementUnit: "inch",
    });

    const svg = generatePieceSvg(result.pieces[0]!);
    expect(svg).toContain("<svg");
    expect(svg).toContain("FRONT — Front Body");
    expect(svg).toContain("മുൻഭാഗം");
    expect(svg).toContain("FOLD / മടക്ക്");
    expect(svg).toContain("Cut W: 9.5 inch");
    expect(svg).toContain("Cut L: 41.5 inch");
  });
});
