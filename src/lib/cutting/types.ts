import type { AppRole } from "@/lib/roles";

export type AllowanceUnit = "inch" | "cm";

export const PIECE_TYPES = [
  { id: "front_body", ml: "മുൻ ബോഡി", en: "Front Body" },
  { id: "back_body", ml: "പിൻ ബോഡി", en: "Back Body" },
  { id: "front_neck", ml: "മുൻ കഴുത്ത്", en: "Front Neck" },
  { id: "back_neck", ml: "പിൻ കഴുത്ത്", en: "Back Neck" },
  { id: "sleeve_left", ml: "ഇടത് കൈ", en: "Left Sleeve" },
  { id: "sleeve_right", ml: "വലത് കൈ", en: "Right Sleeve" },
  { id: "cuff", ml: "കഫ്", en: "Cuff" },
  { id: "bottom", ml: "ബോട്ടം", en: "Bottom" },
  { id: "lining", ml: "ലൈനിംഗ്", en: "Lining" },
  { id: "collar", ml: "കോളർ", en: "Collar" },
  { id: "custom", ml: "മറ്റുള്ളവ", en: "Custom" },
] as const;

export type PieceType = (typeof PIECE_TYPES)[number]["id"];

export const DIAGRAM_SILHOUETTES = [
  { id: "auto", ml: "പീസ് തരം അനുസരിച്ച്", en: "Auto by piece type" },
  { id: "rectangle", ml: "ചതുരാകൃതി", en: "Rectangle" },
  { id: "bodice", ml: "ബോഡി", en: "Bodice" },
  { id: "sleeve", ml: "കൈ", en: "Sleeve" },
  { id: "bottom", ml: "ബോട്ടം / പാന്റ്സ്", en: "Bottom / Trousers" },
] as const;

export type DiagramSilhouette = (typeof DIAGRAM_SILHOUETTES)[number]["id"];

export interface PatternDiagramConfig {
  silhouette?: DiagramSilhouette;
  showNotches?: boolean;
  showAllowances?: boolean;
}

export const FABRIC_LAYERS = [
  { id: "single", ml: "ഒറ്റ പാളി", en: "Single layer" },
  { id: "double", ml: "ഇരട്ട പാളി", en: "Double layer" },
  { id: "lining", ml: "ലൈനിംഗ്", en: "Lining" },
  { id: "interfacing", ml: "ക്യാൻവാസ് / ഇന്റർഫേസിംഗ്", en: "Interfacing" },
] as const;

export type FabricLayer = (typeof FABRIC_LAYERS)[number]["id"];

export const FOLD_REQUIREMENTS = [
  { id: "none", ml: "മടക്കില്ല", en: "No fold" },
  { id: "center_fold", ml: "നടുമടക്ക്", en: "On center fold" },
  { id: "bias_fold", ml: "ചരിഞ്ഞ മടക്ക്", en: "Bias fold" },
  { id: "edge_fold", ml: "വക്കിൽ മടക്ക്", en: "Edge fold" },
] as const;

export type FoldRequirement = (typeof FOLD_REQUIREMENTS)[number]["id"];

export const GRAINLINES = [
  { id: "straight", ml: "നേരെ (സ്ട്രെയ്റ്റ്)", en: "Straight" },
  { id: "cross", ml: "കുറുകെ (ക്രോസ്)", en: "Crosswise" },
  { id: "bias", ml: "ചരിച്ച് (ബയസ്)", en: "Bias" },
] as const;

export type Grainline = (typeof GRAINLINES)[number]["id"];

export const FIT_TYPES = [
  { id: "slim", ml: "സ്ലിം ഫിറ്റ്", en: "Slim" },
  { id: "regular", ml: "സാധാരണ ഫിറ്റ്", en: "Regular" },
  { id: "relaxed", ml: "റിലാക്സ്ഡ്", en: "Relaxed" },
  { id: "loose", ml: "ലൂസ് ഫിറ്റ്", en: "Loose" },
] as const;

export type FitType = (typeof FIT_TYPES)[number]["id"];

export const FABRIC_STRETCHES = [
  { id: "none", ml: "വലിവ് ഇല്ല", en: "No stretch" },
  { id: "low", ml: "കുറഞ്ഞ വലിവ്", en: "Low" },
  { id: "medium", ml: "ഇടത്തരം വലിവ്", en: "Medium" },
  { id: "high", ml: "കൂടിയ വലിവ്", en: "High" },
] as const;

export type FabricStretch = (typeof FABRIC_STRETCHES)[number]["id"];

export interface PatternPiece {
  id: string;
  modelId: string;
  code: string;
  nameEn: string;
  nameMl: string;
  pieceType: PieceType;
  cutQuantity: number;
  fabricLayer: FabricLayer;
  foldRequirement: FoldRequirement;
  grainline: Grainline;
  seamAllowance: number;
  hemAllowance: number;
  allowanceUnit: AllowanceUnit;
  /** Reserved for Phase 2 drafting rule reference. */
  draftingRuleRef?: string;
  /** Visual outline and marking options for the SVG preview. */
  diagramConfig: PatternDiagramConfig;
  notes: string;
  sortOrder: number;
}

export interface CuttingSettings {
  modelId: string;
  fitType: FitType;
  fabricType: string;
  fabricStretch: FabricStretch;
  easeUnit: AllowanceUnit;
  easeConfig: {
    bust?: number;
    waist?: number;
    hip?: number;
    sleeve?: number;
  };
  frontBackDistribution: {
    frontShare?: number;
    backShare?: number;
  };
  shoulderAdjustment: number;
  armholeAdjustment: number;
  defaultSeamAllowance: number;
  defaultHemAllowance: number;
  liningConfig: {
    required: boolean;
    type: string;
    fullLength: boolean;
    notes: string;
  };
}

/** Reserved extensible types for Phase 2 (Drafting Rules) & Phase 3 (Calculation Engine). */
export const TARGET_DIMENSIONS = [
  { id: "pattern_width", ml: "പാറ്റേൺ വീതി", en: "Pattern Width" },
  { id: "pattern_length", ml: "പാറ്റേൺ നീളം", en: "Pattern Length" },
  { id: "shoulder_width", ml: "ഷോൾഡർ വീതി", en: "Shoulder Width" },
  { id: "neck_width", ml: "കഴുത്ത് വീതി", en: "Neck Width" },
  { id: "neck_depth", ml: "കഴുത്ത് ആഴം", en: "Neck Depth" },
  { id: "armhole_depth", ml: "കൈക്കുഴി ആഴം", en: "Armhole Depth" },
  { id: "sleeve_width", ml: "കൈ വീതി", en: "Sleeve Width" },
  { id: "sleeve_length", ml: "കൈ നീളം", en: "Sleeve Length" },
  { id: "bottom_width", ml: "ബോട്ടം വീതി", en: "Bottom Width" },
  { id: "custom", ml: "മറ്റുള്ളവ", en: "Custom Dimension" },
] as const;

export interface DraftingRule {
  id: string;
  modelId: string;
  modelVersion: number;
  pieceId: string;
  ruleKey: string;
  nameMl: string;
  nameEn: string;
  targetDimension: string;
  expression: string;
  measurementRefs: string[];
  derivedRefs: string[];
  unit: AllowanceUnit;
  descriptionMl: string;
  descriptionEn: string;
  sortOrder: number;
  isEnabled: boolean;
}

export function blankDraftingRule(
  modelId: string,
  modelVersion: number,
  pieceId: string,
  newId: () => string,
  sortOrder: number,
  unit: AllowanceUnit = "inch",
): DraftingRule {
  return {
    id: newId(),
    modelId,
    modelVersion,
    pieceId,
    ruleKey: "",
    nameMl: "",
    nameEn: "",
    targetDimension: "pattern_width",
    expression: "",
    measurementRefs: [],
    derivedRefs: [],
    unit,
    descriptionMl: "",
    descriptionEn: "",
    sortOrder,
    isEnabled: true,
  };
}

export function validateDraftingRule(
  rule: DraftingRule,
  existingKeys: readonly string[] = [],
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const key = rule.ruleKey.trim().toUpperCase();

  if (!key) {
    issues.push({
      field: "ruleKey",
      ml: "റൂൾ കോഡ് (Rule Key) നൽകുക",
      en: "Enter a rule key",
    });
  } else if (!/^[A-Z][A-Z0-9_]{1,40}$/.test(key)) {
    issues.push({
      field: "ruleKey",
      ml: "റൂൾ കോഡ് അക്ഷരത്തിൽ തുടങ്ങി അക്ഷരങ്ങൾ, അക്കങ്ങൾ, '_' മാത്രം ഉപയോഗിക്കുക",
      en: "Rule key must start with a letter and use A-Z, 0-9, or '_'",
    });
  } else if (existingKeys.some((k) => k.trim().toUpperCase() === key)) {
    issues.push({
      field: "ruleKey",
      ml: "ഈ റൂൾ കോഡ് ഇതിനകം ഉപയോഗിച്ചിട്ടുണ്ട്",
      en: "This rule key is already used in this version",
    });
  }

  if (!rule.nameEn.trim()) {
    issues.push({
      field: "nameEn",
      ml: "ഇംഗ്ലീഷ് പേര് നൽകുക",
      en: "Enter the English rule name",
    });
  }
  if (!rule.nameMl.trim()) {
    issues.push({
      field: "nameMl",
      ml: "മലയാളം പേര് നൽകുക",
      en: "Enter the Malayalam rule name",
    });
  }
  if (!rule.targetDimension.trim()) {
    issues.push({
      field: "targetDimension",
      ml: "ടാർഗെറ്റ് അളവ് തിരഞ്ഞെടുക്കുക",
      en: "Select a target dimension",
    });
  }
  if (!rule.expression.trim()) {
    issues.push({
      field: "expression",
      ml: "ഫോർമുല നൽകുക",
      en: "Enter a formula expression",
    });
  }

  return issues;
}

export function reorderDraftingRules(
  list: readonly DraftingRule[],
  from: number,
  to: number,
): DraftingRule[] {
  const next = [...list];
  if (from < 0 || from >= next.length || to < 0 || to >= next.length || from === to) {
    return next;
  }
  const [moved] = next.splice(from, 1);
  if (moved !== undefined) next.splice(to, 0, moved);
  return next.map((item, index) => ({ ...item, sortOrder: index }));
}


export interface MeasurementSnapshot {
  unit: AllowanceUnit;
  bodyMeasurements: Record<string, number>;
  finishedGarmentMeasurements: Record<string, number>;
  cuttingMeasurements: Record<string, number>;
}

/**
 * Role permissions (extensible for adding `pattern_expert` later).
 * Currently keeps approval under `admin` and `super_admin`.
 */
export function canEditSmartCutting(roles: readonly AppRole[]): boolean {
  return (
    roles.includes("super_admin") ||
    roles.includes("admin") ||
    roles.includes("fashion_designer")
  );
}

export function canApproveSmartCutting(roles: readonly AppRole[]): boolean {
  return roles.includes("super_admin") || roles.includes("admin");
}

export function canViewApprovedCutting(roles: readonly AppRole[]): boolean {
  return canEditSmartCutting(roles) || roles.includes("tailor");
}

export function defaultCuttingSettings(modelId: string): CuttingSettings {
  return {
    modelId,
    fitType: "regular",
    fabricType: "",
    fabricStretch: "none",
    easeUnit: "inch",
    easeConfig: {},
    frontBackDistribution: {},
    shoulderAdjustment: 0,
    armholeAdjustment: 0,
    defaultSeamAllowance: 0.5,
    defaultHemAllowance: 1.0,
    liningConfig: {
      required: false,
      type: "",
      fullLength: true,
      notes: "",
    },
  };
}

export function blankPatternPiece(
  modelId: string,
  newId: () => string,
  sortOrder: number,
  defaults?: { seamAllowance?: number; hemAllowance?: number; unit?: AllowanceUnit },
): PatternPiece {
  return {
    id: newId(),
    modelId,
    code: "",
    nameEn: "",
    nameMl: "",
    pieceType: "front_body",
    cutQuantity: 1,
    fabricLayer: "single",
    foldRequirement: "none",
    grainline: "straight",
    seamAllowance: defaults?.seamAllowance ?? 0.5,
    hemAllowance: defaults?.hemAllowance ?? 1.0,
    allowanceUnit: defaults?.unit ?? "inch",
    diagramConfig: {},
    notes: "",
    sortOrder,
  };
}

export interface ValidationIssue {
  field: string;
  ml: string;
  en: string;
}

export function validatePatternPiece(
  piece: PatternPiece,
  existingCodes: readonly string[] = [],
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const code = piece.code.trim().toUpperCase();

  if (!code) {
    issues.push({
      field: "code",
      ml: "പീസ് കോഡ് നൽകുക",
      en: "Enter a piece code",
    });
  } else if (!/^[A-Z0-9_-]{2,20}$/.test(code)) {
    issues.push({
      field: "code",
      ml: "പീസ് കോഡിൽ അക്ഷരങ്ങളും അക്കങ്ങളും (-, _) മാത്രം ഉപയോഗിക്കുക",
      en: "Use 2-20 letters, numbers, hyphens or underscores for the piece code",
    });
  } else if (existingCodes.some((c) => c.trim().toUpperCase() === code)) {
    issues.push({
      field: "code",
      ml: "ഈ പീസ് കോഡ് ഇതിനകം ഉപയോഗിച്ചിട്ടുണ്ട്",
      en: "This piece code is already used in this model",
    });
  }

  if (!piece.nameEn.trim()) {
    issues.push({
      field: "nameEn",
      ml: "ഇംഗ്ലീഷ് പേര് നൽകുക",
      en: "Enter the English name",
    });
  }
  if (!piece.nameMl.trim()) {
    issues.push({
      field: "nameMl",
      ml: "മലയാളം പേര് നൽകുക",
      en: "Enter the Malayalam name",
    });
  }
  if (!Number.isInteger(piece.cutQuantity) || piece.cutQuantity < 1) {
    issues.push({
      field: "cutQuantity",
      ml: "കട്ടിംഗ് എണ്ണം 1 എങ്കിലും ആയിരിക്കണം",
      en: "Cutting quantity must be at least 1",
    });
  }
  if (!Number.isFinite(piece.seamAllowance) || piece.seamAllowance < 0) {
    issues.push({
      field: "seamAllowance",
      ml: "സീം അലവൻസ് നെഗറ്റീവ് ആകരുത്",
      en: "Seam allowance cannot be negative",
    });
  }
  if (!Number.isFinite(piece.hemAllowance) || piece.hemAllowance < 0) {
    issues.push({
      field: "hemAllowance",
      ml: "ഹെം അലവൻസ് നെഗറ്റീവ് ആകരുത്",
      en: "Hem allowance cannot be negative",
    });
  }

  return issues;
}

export function addPatternPiece(
  list: readonly PatternPiece[],
  piece: PatternPiece,
): PatternPiece[] {
  return reindexPieces([...list, piece]);
}

export function updatePatternPiece(
  list: readonly PatternPiece[],
  piece: PatternPiece,
): PatternPiece[] {
  return list.map((item) => (item.id === piece.id ? piece : item));
}

export function removePatternPiece(
  list: readonly PatternPiece[],
  pieceId: string,
): PatternPiece[] {
  return reindexPieces(list.filter((item) => item.id !== pieceId));
}

export function reorderPatternPieces(
  list: readonly PatternPiece[],
  from: number,
  to: number,
): PatternPiece[] {
  const next = [...list];
  if (from < 0 || from >= next.length || to < 0 || to >= next.length || from === to) {
    return next;
  }
  const [moved] = next.splice(from, 1);
  if (moved !== undefined) next.splice(to, 0, moved);
  return reindexPieces(next);
}

function reindexPieces(list: readonly PatternPiece[]): PatternPiece[] {
  return list.map((item, index) => ({ ...item, sortOrder: index }));
}
