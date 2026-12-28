import { describe, expect, it } from "vitest";

import {
  INCH_TO_CM,
  convertUnit,
  evaluateFormula,
  formatCalculatedValue,
  parseFormula,
  resolveAndEvaluateRules,
  type FormulaVariable,
} from "@/lib/cutting/formula-parser";
import type { DraftingRule } from "@/lib/cutting/types";

function makeVar(
  key: string,
  value: number,
  unit: "inch" | "cm" | "unitless" = "inch",
): FormulaVariable {
  return { key, value, unit };
}

function makeRule(partial: Partial<DraftingRule> & Pick<DraftingRule, "ruleKey" | "expression">): DraftingRule {
  return {
    id: partial.id ?? partial.ruleKey,
    modelId: "m1",
    modelVersion: 0,
    pieceId: "p1",
    nameMl: partial.nameMl ?? partial.ruleKey,
    nameEn: partial.nameEn ?? partial.ruleKey,
    targetDimension: "pattern_width",
    measurementRefs: [],
    derivedRefs: [],
    unit: "inch",
    descriptionMl: "",
    descriptionEn: "",
    sortOrder: 0,
    isEnabled: true,
    ...partial,
  };
}

describe("safe formula parser", () => {
  it("evaluates basic arithmetic and parentheses", () => {
    expect(evaluateFormula("2 + 3 * 4", {}, "inch").value).toBe(14);
    expect(evaluateFormula("(2 + 3) * 4", {}, "inch").value).toBe(20);
    expect(evaluateFormula("10 - 4 / 2", {}, "inch").value).toBe(8);
  });

  it("supports fractions and percentages", () => {
    expect(evaluateFormula("1/4 + 3/4", {}, "inch").value).toBe(1);
    expect(evaluateFormula("100 * 10%", {}, "inch").value).toBe(10);
    expect(evaluateFormula("36 + 5%", {}, "inch").value).toBeCloseTo(36.05, 6);
  });

  it("resolves variables accurately", () => {
    const vars = {
      BUST: makeVar("BUST", 36, "inch"),
      BUST_EASE: makeVar("BUST_EASE", 4, "inch"),
      SEAM_ALLOWANCE: makeVar("SEAM_ALLOWANCE", 0.5, "inch"),
    };
    const res = evaluateFormula("(BUST + BUST_EASE) / 4 + SEAM_ALLOWANCE", vars, "inch");
    expect(res.ok).toBe(true);
    expect(res.value).toBe(10.5);
  });

  it("converts units without premature rounding", () => {
    const vars = { BUST: makeVar("BUST", 36, "inch") };
    const cm = evaluateFormula("BUST / 4", vars, "cm");
    expect(cm.ok).toBe(true);
    expect(cm.value).toBeCloseTo(9 * INCH_TO_CM, 10);
    expect(convertUnit(10, "inch", "cm")).toBeCloseTo(25.4, 10);
    expect(formatCalculatedValue(22.864, 2)).toBe("22.86");
  });

  it("reports missing variables", () => {
    const res = evaluateFormula("BUST / 4 + EASE", { BUST: makeVar("BUST", 36) }, "inch");
    expect(res.ok).toBe(false);
    expect(res.error?.code).toBe("missing_variable");
    expect(res.missingVariables).toEqual(["EASE"]);
  });

  it("rejects invalid syntax and unsupported characters", () => {
    expect(parseFormula("").error?.code).toBe("empty");
    expect(parseFormula("(BUST + 2").error?.code).toBe("unclosed_paren");
    expect(parseFormula("BUST ^ 2").error?.code).toBe("invalid_char");
    expect(parseFormula("1.2.3 + 1").error?.code).toBe("invalid_number");
  });

  it("detects division by zero", () => {
    const res = evaluateFormula("36 / (2 - 2)", {}, "inch");
    expect(res.ok).toBe(false);
    expect(res.error?.code).toBe("division_by_zero");
  });

  it("rejects invalid units", () => {
    const res = evaluateFormula("10 + 2", {}, "mm" as "inch");
    expect(res.ok).toBe(false);
    expect(res.error?.code).toBe("invalid_unit");
  });

  it("resolves derived measurement dependencies", () => {
    const rules = [
      makeRule({ ruleKey: "FRONT_WIDTH", expression: "FINISHED_BUST / 4 + SEAM" }),
      makeRule({ ruleKey: "FINISHED_BUST", expression: "BUST + EASE" }),
    ];
    const vars = {
      BUST: makeVar("BUST", 36, "inch"),
      EASE: makeVar("EASE", 4, "inch"),
      SEAM: makeVar("SEAM", 0.5, "inch"),
    };
    const resolved = resolveAndEvaluateRules(rules, vars);
    expect(resolved.cycles).toHaveLength(0);
    expect(resolved.ruleResults["FINISHED_BUST"]?.value).toBe(40);
    expect(resolved.ruleResults["FRONT_WIDTH"]?.value).toBe(10.5);
  });

  it("detects circular dependencies", () => {
    const rules = [
      makeRule({ ruleKey: "A", expression: "B + 1" }),
      makeRule({ ruleKey: "B", expression: "A + 1" }),
    ];
    const resolved = resolveAndEvaluateRules(rules, {});
    expect(resolved.cycles.length).toBeGreaterThan(0);
    expect(resolved.ruleResults["A"]?.error?.code).toBe("circular_dependency");
    expect(resolved.ruleResults["B"]?.error?.code).toBe("circular_dependency");
  });
});
