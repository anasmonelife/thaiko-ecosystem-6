import {
  convertUnit,
  formatCalculatedValue,
  resolveAndEvaluateRules,
  type FormulaError,
  type FormulaVariable,
} from "./formula-parser";
import type {
  AllowanceUnit,
  CuttingSettings,
  DraftingRule,
  MeasurementSnapshot,
  PatternPiece,
} from "./types";

export interface EngineIssue {
  severity: "error" | "warning";
  code: string;
  pieceId?: string;
  ruleKey?: string;
  ml: string;
  en: string;
}

export interface CalculatedDimension {
  ruleKey: string;
  nameMl: string;
  nameEn: string;
  targetDimension: string;
  expression: string;
  netValue: number;
  unit: AllowanceUnit;
  formattedNet: string;
  error?: FormulaError;
}

export interface CalculatedPiece {
  pieceId: string;
  code: string;
  nameMl: string;
  nameEn: string;
  pieceType: PatternPiece["pieceType"];
  cutQuantity: number;
  fabricLayer: PatternPiece["fabricLayer"];
  foldRequirement: PatternPiece["foldRequirement"];
  grainline: PatternPiece["grainline"];
  unit: AllowanceUnit;
  seamAllowance: number;
  hemAllowance: number;
  dimensions: CalculatedDimension[];
  netWidth: number | null;
  netLength: number | null;
  cutWidth: number | null;
  cutLength: number | null;
  issues: EngineIssue[];
}

export interface CuttingCalculationResult {
  ok: boolean;
  outputUnit: AllowanceUnit;
  orderedRuleKeys: string[];
  cycles: string[][];
  pieces: CalculatedPiece[];
  issues: EngineIssue[];
  snapshot: MeasurementSnapshot;
}

export interface CalculateCuttingInput {
  pieces: readonly PatternPiece[];
  settings: CuttingSettings;
  rules: readonly DraftingRule[];
  measurements: Record<string, number>;
  measurementUnit: AllowanceUnit;
  outputUnit?: AllowanceUnit;
}

function buildBaseVariables(
  measurements: Record<string, number>,
  measurementUnit: AllowanceUnit,
  settings: CuttingSettings,
  outputUnit: AllowanceUnit,
): Record<string, FormulaVariable> {
  const vars: Record<string, FormulaVariable> = {};

  for (const [rawKey, rawVal] of Object.entries(measurements)) {
    if (!Number.isFinite(rawVal)) continue;
    const key = rawKey.trim().toUpperCase();
    if (!key) continue;
    const converted = convertUnit(rawVal, measurementUnit, outputUnit);
    vars[key] = { key, value: converted, unit: outputUnit };
  }

  // Expose ease and adjustment variables in outputUnit so formulas can reference them if desired
  const easeEntries: Array<[string, number | undefined]> = [
    ["EASE_BUST", settings.easeConfig.bust],
    ["EASE_WAIST", settings.easeConfig.waist],
    ["EASE_HIP", settings.easeConfig.hip],
    ["EASE_SLEEVE", settings.easeConfig.sleeve],
  ];
  for (const [key, val] of easeEntries) {
    if (val === undefined || !Number.isFinite(val)) continue;
    vars[key] = {
      key,
      value: convertUnit(val, settings.easeUnit, outputUnit),
      unit: outputUnit,
    };
  }

  if (settings.frontBackDistribution.frontShare !== undefined) {
    vars["FRONT_SHARE"] = {
      key: "FRONT_SHARE",
      value: settings.frontBackDistribution.frontShare,
      unit: "unitless",
    };
  }
  if (settings.frontBackDistribution.backShare !== undefined) {
    vars["BACK_SHARE"] = {
      key: "BACK_SHARE",
      value: settings.frontBackDistribution.backShare,
      unit: "unitless",
    };
  }

  vars["SHOULDER_ADJ"] = {
    key: "SHOULDER_ADJ",
    value: convertUnit(settings.shoulderAdjustment, settings.easeUnit, outputUnit),
    unit: outputUnit,
  };
  vars["ARMHOLE_ADJ"] = {
    key: "ARMHOLE_ADJ",
    value: convertUnit(settings.armholeAdjustment, settings.easeUnit, outputUnit),
    unit: outputUnit,
  };

  return vars;
}

function pickDimensionValue(
  dims: readonly CalculatedDimension[],
  targets: readonly string[],
): number | null {
  for (const target of targets) {
    const match = dims.find((d) => d.targetDimension === target && !d.error);
    if (match) return match.netValue;
  }
  return null;
}

/**
 * Pure Phase 3 cutting calculation engine.
 * Evaluates all enabled drafting rules in dependency order without intermediate rounding,
 * then computes net and cut dimensions (including seam and hem allowances) per pattern piece.
 */
export function calculateCuttingPlan(input: CalculateCuttingInput): CuttingCalculationResult {
  const outputUnit = input.outputUnit ?? input.measurementUnit;
  const baseVars = buildBaseVariables(
    input.measurements,
    input.measurementUnit,
    input.settings,
    outputUnit,
  );

  const resolution = resolveAndEvaluateRules(input.rules, baseVars);
  const issues: EngineIssue[] = [];

  for (const cycle of resolution.cycles) {
    const label = cycle.join(" -> ");
    issues.push({
      severity: "error",
      code: "circular_dependency",
      ml: `സർക്കുലർ ഡിപെൻഡൻസി കണ്ടെത്തി: ${label}`,
      en: `Circular dependency detected: ${label}`,
    });
  }

  const orderedPieces = [...input.pieces].sort((a, b) => a.sortOrder - b.sortOrder);
  const enabledRules = input.rules.filter((r) => r.isEnabled);

  const bodyMeasurements: Record<string, number> = {};
  for (const [k, v] of Object.entries(input.measurements)) {
    if (Number.isFinite(v)) bodyMeasurements[k.trim().toUpperCase()] = v;
  }

  const cuttingMeasurements: Record<string, number> = {};
  const calculatedPieces: CalculatedPiece[] = orderedPieces.map((piece) => {
    const pieceIssues: EngineIssue[] = [];
    const seamAllowance = convertUnit(piece.seamAllowance, piece.allowanceUnit, outputUnit);
    const hemAllowance = convertUnit(piece.hemAllowance, piece.allowanceUnit, outputUnit);

    const pieceRules = enabledRules
      .filter((r) => r.pieceId === piece.id)
      .sort((a, b) => a.sortOrder - b.sortOrder);

    if (pieceRules.length === 0) {
      pieceIssues.push({
        severity: "warning",
        code: "no_rules_for_piece",
        pieceId: piece.id,
        ml: `"${piece.nameMl || piece.code}" കഷണത്തിന് പ്രവർത്തനക്ഷമമായ നിയമങ്ങൾ ഇല്ല.`,
        en: `No enabled drafting rules found for piece "${piece.nameEn || piece.code}".`,
      });
    }

    const dimensions: CalculatedDimension[] = pieceRules.map((rule) => {
      const evalResult = resolution.ruleResults[rule.ruleKey];
      if (!evalResult || !evalResult.ok || evalResult.value === null) {
        const err: FormulaError = evalResult?.error ?? {
          code: "unknown_variable",
          ml: `"${rule.ruleKey}" കണക്കാക്കാൻ കഴിഞ്ഞില്ല.`,
          en: `Failed to evaluate rule "${rule.ruleKey}".`,
        };
        const issue: EngineIssue = {
          severity: "error",
          code: err.code,
          pieceId: piece.id,
          ruleKey: rule.ruleKey,
          ml: err.ml,
          en: err.en,
        };
        pieceIssues.push(issue);
        issues.push(issue);

        return {
          ruleKey: rule.ruleKey,
          nameMl: rule.nameMl,
          nameEn: rule.nameEn,
          targetDimension: rule.targetDimension,
          expression: rule.expression,
          netValue: 0,
          unit: outputUnit,
          formattedNet: "—",
          error: err,
        };
      }

      const netValue = convertUnit(evalResult.value, rule.unit, outputUnit);
      cuttingMeasurements[rule.ruleKey] = netValue;

      return {
        ruleKey: rule.ruleKey,
        nameMl: rule.nameMl,
        nameEn: rule.nameEn,
        targetDimension: rule.targetDimension,
        expression: rule.expression,
        netValue,
        unit: outputUnit,
        formattedNet: `${formatCalculatedValue(netValue)} ${outputUnit}`,
      };
    });

    const netWidth = pickDimensionValue(dimensions, [
      "pattern_width",
      "sleeve_width",
      "shoulder_width",
      "bottom_width",
    ]);
    const netLength = pickDimensionValue(dimensions, ["pattern_length", "sleeve_length"]);

    // Side seam allowance applies to both edges unless placed on a fold
    const widthAllowanceFactor = piece.foldRequirement === "none" ? 2 : 1;
    const cutWidth = netWidth !== null ? netWidth + seamAllowance * widthAllowanceFactor : null;
    const cutLength = netLength !== null ? netLength + seamAllowance + hemAllowance : null;

    issues.push(...pieceIssues.filter((i) => i.severity === "warning"));

    return {
      pieceId: piece.id,
      code: piece.code,
      nameMl: piece.nameMl,
      nameEn: piece.nameEn,
      pieceType: piece.pieceType,
      cutQuantity: piece.cutQuantity,
      fabricLayer: piece.fabricLayer,
      foldRequirement: piece.foldRequirement,
      grainline: piece.grainline,
      unit: outputUnit,
      seamAllowance,
      hemAllowance,
      dimensions,
      netWidth,
      netLength,
      cutWidth,
      cutLength,
      issues: pieceIssues,
    };
  });

  const hasErrors = issues.some((i) => i.severity === "error");

  return {
    ok: !hasErrors,
    outputUnit,
    orderedRuleKeys: resolution.orderedRuleKeys,
    cycles: resolution.cycles,
    pieces: calculatedPieces,
    issues,
    snapshot: {
      unit: outputUnit,
      bodyMeasurements,
      finishedGarmentMeasurements: {},
      cuttingMeasurements,
    },
  };
}
