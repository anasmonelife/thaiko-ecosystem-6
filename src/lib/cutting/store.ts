import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import {
  defaultCuttingSettings,
  type AllowanceUnit,
  type CuttingSettings,
  type FabricLayer,
  type FabricStretch,
  type FitType,
  type FoldRequirement,
  type Grainline,
  type PatternPiece,
  type PieceType,
} from "./types";

interface PieceRow {
  id: string;
  model_id: string;
  code: string;
  name_en: string;
  name_ml: string;
  piece_type: string;
  cut_quantity: number;
  fabric_layer: string;
  fold_requirement: string;
  grainline: string;
  seam_allowance: number;
  hem_allowance: number;
  allowance_unit: string;
  drafting_rule_ref: string | null;
  diagram_config: Record<string, unknown>;
  notes: string;
  sort_order: number;
}

interface SettingsRow {
  model_id: string;
  fit_type: string;
  fabric_type: string;
  fabric_stretch: string;
  ease_unit: string;
  ease_config: CuttingSettings["easeConfig"];
  front_back_distribution: CuttingSettings["frontBackDistribution"];
  shoulder_adjustment: number;
  armhole_adjustment: number;
  default_seam_allowance: number;
  default_hem_allowance: number;
  lining_config: CuttingSettings["liningConfig"];
}

function piecesTable() {
  return (supabase as unknown as {
    from: (name: "garment_pattern_pieces") => ReturnType<typeof supabase.from>;
  }).from("garment_pattern_pieces");
}

function settingsTable() {
  return (supabase as unknown as {
    from: (name: "garment_cutting_settings") => ReturnType<typeof supabase.from>;
  }).from("garment_cutting_settings");
}

function rowToPiece(row: PieceRow): PatternPiece {
  const base: PatternPiece = {
    id: row.id,
    modelId: row.model_id,
    code: row.code,
    nameEn: row.name_en,
    nameMl: row.name_ml,
    pieceType: row.piece_type as PieceType,
    cutQuantity: row.cut_quantity,
    fabricLayer: row.fabric_layer as FabricLayer,
    foldRequirement: row.fold_requirement as FoldRequirement,
    grainline: row.grainline as Grainline,
    seamAllowance: Number(row.seam_allowance),
    hemAllowance: Number(row.hem_allowance),
    allowanceUnit: row.allowance_unit as AllowanceUnit,
    diagramConfig: row.diagram_config ?? {},
    notes: row.notes ?? "",
    sortOrder: row.sort_order,
  };
  if (row.drafting_rule_ref) base.draftingRuleRef = row.drafting_rule_ref;
  return base;
}

function rowToSettings(row: SettingsRow): CuttingSettings {
  return {
    modelId: row.model_id,
    fitType: row.fit_type as FitType,
    fabricType: row.fabric_type ?? "",
    fabricStretch: row.fabric_stretch as FabricStretch,
    easeUnit: row.ease_unit as AllowanceUnit,
    easeConfig: row.ease_config ?? {},
    frontBackDistribution: row.front_back_distribution ?? {},
    shoulderAdjustment: Number(row.shoulder_adjustment ?? 0),
    armholeAdjustment: Number(row.armhole_adjustment ?? 0),
    defaultSeamAllowance: Number(row.default_seam_allowance ?? 0.5),
    defaultHemAllowance: Number(row.default_hem_allowance ?? 1.0),
    liningConfig: row.lining_config ?? {
      required: false,
      type: "",
      fullLength: true,
      notes: "",
    },
  };
}

export async function loadSmartCutting(
  modelId: string,
): Promise<{ pieces: PatternPiece[]; settings: CuttingSettings; error: string | null }> {
  const [piecesRes, settingsRes] = await Promise.all([
    piecesTable()
      .select(
        "id, model_id, code, name_en, name_ml, piece_type, cut_quantity, fabric_layer, fold_requirement, grainline, seam_allowance, hem_allowance, allowance_unit, drafting_rule_ref, diagram_config, notes, sort_order",
      )
      .eq("model_id", modelId)
      .order("sort_order", { ascending: true }),
    settingsTable()
      .select(
        "model_id, fit_type, fabric_type, fabric_stretch, ease_unit, ease_config, front_back_distribution, shoulder_adjustment, armhole_adjustment, default_seam_allowance, default_hem_allowance, lining_config",
      )
      .eq("model_id", modelId)
      .maybeSingle(),
  ]);

  if (piecesRes.error || settingsRes.error) {
    return {
      pieces: [],
      settings: defaultCuttingSettings(modelId),
      error: piecesRes.error?.message ?? settingsRes.error?.message ?? "Failed to load",
    };
  }

  const pieceRows = (piecesRes.data ?? []) as unknown as PieceRow[];
  const settingsRow = settingsRes.data as unknown as SettingsRow | null;

  return {
    pieces: pieceRows.map(rowToPiece),
    settings: settingsRow ? rowToSettings(settingsRow) : defaultCuttingSettings(modelId),
    error: null,
  };
}

export async function saveSmartCutting(
  modelId: string,
  pieces: readonly PatternPiece[],
  settings: CuttingSettings,
): Promise<{ ok: boolean; error?: string }> {
  const settingsPayload = {
    model_id: modelId,
    fit_type: settings.fitType,
    fabric_type: settings.fabricType.trim(),
    fabric_stretch: settings.fabricStretch,
    ease_unit: settings.easeUnit,
    ease_config: settings.easeConfig as unknown as NonNullable<Json>,
    front_back_distribution: settings.frontBackDistribution as unknown as NonNullable<Json>,
    shoulder_adjustment: settings.shoulderAdjustment,
    armhole_adjustment: settings.armholeAdjustment,
    default_seam_allowance: settings.defaultSeamAllowance,
    default_hem_allowance: settings.defaultHemAllowance,
    lining_config: settings.liningConfig as unknown as NonNullable<Json>,
  };

  const { error: settingsError } = await settingsTable().upsert(settingsPayload as never, {
    onConflict: "model_id",
  });
  if (settingsError) return { ok: false, error: settingsError.message };

  const { error: deleteError } = await piecesTable().delete().eq("model_id", modelId);
  if (deleteError) return { ok: false, error: deleteError.message };

  if (pieces.length > 0) {
    const rows = pieces.map((piece, index) => ({
      id: piece.id,
      model_id: modelId,
      code: piece.code.trim().toUpperCase(),
      name_en: piece.nameEn.trim(),
      name_ml: piece.nameMl.trim(),
      piece_type: piece.pieceType,
      cut_quantity: piece.cutQuantity,
      fabric_layer: piece.fabricLayer,
      fold_requirement: piece.foldRequirement,
      grainline: piece.grainline,
      seam_allowance: piece.seamAllowance,
      hem_allowance: piece.hemAllowance,
      allowance_unit: piece.allowanceUnit,
      drafting_rule_ref: piece.draftingRuleRef ?? null,
      diagram_config: piece.diagramConfig as unknown as NonNullable<Json>,
      notes: piece.notes.trim(),
      sort_order: index,
    }));
    const { error: insertError } = await piecesTable().insert(rows as never);
    if (insertError) return { ok: false, error: insertError.message };
  }

  return { ok: true };
}
