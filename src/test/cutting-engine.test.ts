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
