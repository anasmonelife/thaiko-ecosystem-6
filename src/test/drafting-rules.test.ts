import { describe, expect, it } from "vitest";

import {
  blankDraftingRule,
  reorderDraftingRules,
  validateDraftingRule,
} from "@/lib/cutting/types";
import { resolveAndEvaluateRules } from "@/lib/cutting/formula-parser";
import { toVariableKey } from "@/components/garments/drafting-rules-editor";

describe("drafting rules", () => {
  it("normalizes measurement names to variable keys", () => {
    expect(toVariableKey("Bust Round")).toBe("BUST_ROUND");
    expect(toVariableKey("Shoulder Width")).toBe("SHOULDER_WIDTH");
    expect(toVariableKey("3/4 Sleeve Length")).toBe("M_3_4_SLEEVE_LENGTH");
  });

  it("validates required fields and duplicate keys", () => {
    let i = 0;
    const rule = blankDraftingRule("m1", 0, "p1", () => `r-${++i}`, 0);
    expect(validateDraftingRule(rule).length).toBeGreaterThanOrEqual(4);

    const valid = {
      ...rule,
      ruleKey: "FRONT_WIDTH",
      nameMl: "മുൻ വീതി",
      nameEn: "Front Width",
      expression: "BUST / 4",
    };
    expect(validateDraftingRule(valid, [])).toEqual([]);
    expect(validateDraftingRule(valid, ["FRONT_WIDTH"]).some((x) => x.field === "ruleKey")).toBe(
      true,
    );
  });

  it("reorders rules and updates sortOrder", () => {
    const a = { ...blankDraftingRule("m1", 0, "p1", () => "a", 0), ruleKey: "A" };
    const b = { ...blankDraftingRule("m1", 0, "p1", () => "b", 1), ruleKey: "B" };
    const c = { ...blankDraftingRule("m1", 0, "p1", () => "c", 2), ruleKey: "C" };
    const reordered = reorderDraftingRules([a, b, c], 2, 0);
    expect(reordered.map((r) => [r.ruleKey, r.sortOrder])).toEqual([
      ["C", 0],
      ["A", 1],
      ["B", 2],
    ]);
  });

  it("resolves rule dependencies and detects circular dependencies", () => {
    const base = {
      BUST: { key: "BUST", value: 36, unit: "inch" as const },
    };
    const r1 = {
      ...blankDraftingRule("m1", 0, "p1", () => "1", 0),
      ruleKey: "Q_BUST",
      nameEn: "Quarter Bust",
      nameMl: "കാൽ മാറ്",
      expression: "BUST / 4",
    };
    const r2 = {
      ...blankDraftingRule("m1", 0, "p1", () => "2", 1),
      ruleKey: "FRONT_W",
      nameEn: "Front Width",
      nameMl: "മുൻ വീതി",
      expression: "Q_BUST + 1.5",
    };
    const okRes = resolveAndEvaluateRules([r2, r1], base);
    expect(okRes.cycles).toEqual([]);
    expect(okRes.ruleResults["FRONT_W"]?.value).toBeCloseTo(10.5);

    const c1 = { ...r1, ruleKey: "A", expression: "B + 1" };
    const c2 = { ...r2, ruleKey: "B", expression: "A + 1" };
    const cycRes = resolveAndEvaluateRules([c1, c2], base);
    expect(cycRes.ruleResults["A"]?.error?.code).toBe("circular_dependency");
    expect(cycRes.ruleResults["B"]?.error?.code).toBe("circular_dependency");
  });
});
