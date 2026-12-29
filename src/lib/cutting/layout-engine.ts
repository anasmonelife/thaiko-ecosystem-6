import type { CalculatedPiece } from "./engine";
import { convertUnit } from "./formula-parser";
import type { AllowanceUnit, FabricLayer } from "./types";

export type FabricMode = "open" | "folded";

export type LayoutSheetGroup = "main" | "lining" | "interfacing";

export type OverflowReason =
  | "no_dimensions"
  | "wider_than_material"
  | "exceeds_length";

export interface LayoutInput {
  pieces: readonly CalculatedPiece[];
  materialWidth: number;
  materialLength: number;
  unit: AllowanceUnit;
  /** Default: "open" (single layer). */
  fabricMode?: FabricMode;
  /** Cutting gap between pieces in `unit`. Default: 0.25 inch converted to `unit`. */
  gap?: number;
  /** When true, pieces cannot be flipped 180° to save fabric. Default: false. */
  oneWayPrint?: boolean;
}

export interface PlacedLayoutPiece {
  instanceId: string;
  piece: CalculatedPiece;
  copyIndex: number;
  totalCopies: number;
  x: number;
  y: number;
  width: number;
  length: number;
  /** True when the piece is rotated 90° relative to its drafted orientation (cross grain). */
  rotated90: boolean;
  /** True when the piece is flipped 180° to nest better (only when oneWayPrint is false). */
  flipped180: boolean;
  /** True when placed against the left fold edge in folded mode. */
  pinnedToFold: boolean;
}

export interface OverflowLayoutPiece {
  instanceId: string;
  piece: CalculatedPiece;
  copyIndex: number;
  totalCopies: number;
  width: number;
  length: number;
  reason: OverflowReason;
}

export interface FabricLayoutSheet {
  group: LayoutSheetGroup;
  labelMl: string;
  labelEn: string;
  fabricMode: FabricMode;
  unit: AllowanceUnit;
  materialWidth: number;
  /** Equals materialWidth in open mode, or materialWidth / 2 in folded mode. */
  usableWidth: number;
  materialLength: number;
  gap: number;
  oneWayPrint: boolean;
  placed: PlacedLayoutPiece[];
  overflow: OverflowLayoutPiece[];
  usedLength: number;
  remainingLength: number;
  placedArea: number;
  /** Area of usableWidth * usedLength (fabric actually consumed up to the last cut). */
  consumedArea: number;
  /** Full area of usableWidth * materialLength. */
  totalMaterialArea: number;
  /** Percentage of consumedArea covered by pattern pieces (0–100). */
  utilizationPercent: number;
  /** 100 - utilizationPercent when consumedArea > 0, else 0. */
  wastagePercent: number;
  /** Percentage of the full material sheet covered by pattern pieces (0–100). */
  sheetUtilizationPercent: number;
  fitsAll: boolean;
}

export interface MaterialLayoutResult {
  unit: AllowanceUnit;
  fabricMode: FabricMode;
  materialWidth: number;
  materialLength: number;
  gap: number;
  oneWayPrint: boolean;
  sheets: FabricLayoutSheet[];
  fitsAll: boolean;
  totalOverflowCount: number;
}

interface ExpandPieceItem {
  instanceId: string;
  piece: CalculatedPiece;
  copyIndex: number;
  totalCopies: number;
  width: number;
  length: number;
  rotated90: boolean;
  needsFoldEdge: boolean;
}

function sheetGroupForLayer(layer: FabricLayer): LayoutSheetGroup {
  if (layer === "lining") return "lining";
  if (layer === "interfacing") return "interfacing";
  return "main";
}

function sheetLabels(group: LayoutSheetGroup): { ml: string; en: string } {
  switch (group) {
    case "lining":
      return { ml: "ലൈനിംഗ് തുണി", en: "Lining Fabric" };
    case "interfacing":
      return { ml: "ഇന്റർഫേസിംഗ് / ക്യാൻവാസ്", en: "Interfacing / Canvas" };
    case "main":
    default:
      return { ml: "പ്രധാന തുണി", en: "Main Fabric" };
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  gap: number,
): boolean {
  return !(
    ax + aw + gap <= bx + 1e-6 ||
    bx + bw + gap <= ax + 1e-6 ||
    ay + ah + gap <= by + 1e-6 ||
    by + bh + gap <= ay + 1e-6
  );
}

function expandGroupPieces(
  pieces: readonly CalculatedPiece[],
  fabricMode: FabricMode,
): { valid: ExpandPieceItem[]; missing: OverflowLayoutPiece[] } {
  const valid: ExpandPieceItem[] = [];
  const missing: OverflowLayoutPiece[] = [];

  for (const piece of pieces) {
    const qty = Math.max(1, Math.floor(piece.cutQuantity));
    const isFoldedCut = fabricMode === "folded" && piece.foldRequirement !== "none";
    const isDoubleFoldCut = fabricMode === "folded" && piece.fabricLayer === "double";
    // In folded (double-layer) mode, cutting a double-layer piece once produces 2 layers.
    const totalCopies = isDoubleFoldCut && !isFoldedCut ? Math.ceil(qty / 2) : qty;

    const cutW = piece.cutWidth;
    const cutL = piece.cutLength;
    if (cutW === null || cutL === null || !Number.isFinite(cutW) || !Number.isFinite(cutL) || cutW <= 0 || cutL <= 0) {
      for (let i = 0; i < totalCopies; i += 1) {
        missing.push({
          instanceId: `${piece.pieceId}#${i + 1}`,
          piece,
          copyIndex: i + 1,
          totalCopies,
          width: 0,
          length: 0,
          reason: "no_dimensions",
        });
      }
      continue;
    }

    // Cross-grain pieces are laid perpendicular to the fabric length.
    const rotated90 = piece.grainline === "cross";
    const width = rotated90 ? cutL : cutW;
    const length = rotated90 ? cutW : cutL;

    for (let i = 0; i < totalCopies; i += 1) {
      valid.push({
        instanceId: `${piece.pieceId}#${i + 1}`,
        piece,
        copyIndex: i + 1,
        totalCopies,
        width,
        length,
        rotated90,
        needsFoldEdge: isFoldedCut,
      });
    }
  }

  return { valid, missing };
}

function packSheet(
  group: LayoutSheetGroup,
  pieces: readonly CalculatedPiece[],
  materialWidth: number,
  materialLength: number,
  unit: AllowanceUnit,
  fabricMode: FabricMode,
  gap: number,
  oneWayPrint: boolean,
): FabricLayoutSheet {
  const labels = sheetLabels(group);
  const usableWidth = fabricMode === "folded" ? materialWidth / 2 : materialWidth;
  const { valid, missing } = expandGroupPieces(pieces, fabricMode);

  // Place fold-edge pieces first (tallest first), then remaining pieces tallest/widest first.
  const sorted = [...valid].sort((a, b) => {
    if (a.needsFoldEdge !== b.needsFoldEdge) return a.needsFoldEdge ? -1 : 1;
    if (Math.abs(b.length - a.length) > 1e-6) return b.length - a.length;
    return b.width - a.width;
  });

  const placed: PlacedLayoutPiece[] = [];
  const overflow: OverflowLayoutPiece[] = [...missing];

  const candidateXs = new Set<number>([0]);
  const candidateYs = new Set<number>([0]);

  for (const item of sorted) {
    if (item.width > usableWidth + 1e-6) {
      overflow.push({
        instanceId: item.instanceId,
        piece: item.piece,
        copyIndex: item.copyIndex,
        totalCopies: item.totalCopies,
        width: item.width,
        length: item.length,
        reason: "wider_than_material",
      });
      continue;
    }

    const xs = item.needsFoldEdge
      ? [0]
      : Array.from(candidateXs).sort((a, b) => a - b);
    const ys = Array.from(candidateYs).sort((a, b) => a - b);

    let bestPos: { x: number; y: number } | null = null;

    for (const y of ys) {
      if (y + item.length > materialLength + 1e-6) continue;
      for (const x of xs) {
        if (x + item.width > usableWidth + 1e-6) continue;
        const collides = placed.some((p) =>
          rectsOverlap(x, y, item.width, item.length, p.x, p.y, p.width, p.length, gap),
        );
        if (!collides) {
          bestPos = { x, y };
          break;
        }
      }
      if (bestPos) break;
    }

    if (!bestPos) {
      overflow.push({
        instanceId: item.instanceId,
        piece: item.piece,
        copyIndex: item.copyIndex,
        totalCopies: item.totalCopies,
        width: item.width,
        length: item.length,
        reason: "exceeds_length",
      });
      continue;
    }

    // Alternate 180° flips on paired non-directional pieces to reduce nesting waste visually
    const flipped180 = !oneWayPrint && !item.needsFoldEdge && item.copyIndex % 2 === 0;

    placed.push({
      instanceId: item.instanceId,
      piece: item.piece,
      copyIndex: item.copyIndex,
      totalCopies: item.totalCopies,
      x: round2(bestPos.x),
      y: round2(bestPos.y),
      width: item.width,
      length: item.length,
      rotated90: item.rotated90,
      flipped180,
      pinnedToFold: item.needsFoldEdge,
    });

    candidateXs.add(round2(bestPos.x + item.width + gap));
    candidateYs.add(round2(bestPos.y + item.length + gap));
  }

  const usedLength = placed.reduce((max, p) => Math.max(max, p.y + p.length), 0);
  const remainingLength = Math.max(0, materialLength - usedLength);
  const placedArea = placed.reduce((sum, p) => sum + p.width * p.length, 0);
  const consumedArea = usableWidth * usedLength;
  const totalMaterialArea = usableWidth * materialLength;

  const utilizationPercent =
    consumedArea > 0 ? Math.min(100, (placedArea / consumedArea) * 100) : 0;
  const wastagePercent = consumedArea > 0 ? Math.max(0, 100 - utilizationPercent) : 0;
  const sheetUtilizationPercent =
    totalMaterialArea > 0 ? Math.min(100, (placedArea / totalMaterialArea) * 100) : 0;

  return {
    group,
    labelMl: labels.ml,
    labelEn: labels.en,
    fabricMode,
    unit,
    materialWidth,
    usableWidth,
    materialLength,
    gap,
    oneWayPrint,
    placed,
    overflow,
    usedLength: round2(usedLength),
    remainingLength: round2(remainingLength),
    placedArea: round2(placedArea),
    consumedArea: round2(consumedArea),
    totalMaterialArea: round2(totalMaterialArea),
    utilizationPercent: round2(utilizationPercent),
    wastagePercent: round2(wastagePercent),
    sheetUtilizationPercent: round2(sheetUtilizationPercent),
    fitsAll: overflow.length === 0,
  };
}

/**
 * Pure material-based cutting layout engine.
 * Groups pieces by fabric layer (main / lining / interfacing), expands cut quantities,
 * respects fold edge and grainline, prevents overlap, and reports wastage %.
 */
export function calculateMaterialLayout(input: LayoutInput): MaterialLayoutResult {
  const fabricMode: FabricMode = input.fabricMode ?? "open";
  const defaultGap = convertUnit(0.25, "inch", input.unit);
  const gap = Math.max(0, input.gap ?? defaultGap);
  const oneWayPrint = input.oneWayPrint ?? false;
  const materialWidth = Math.max(1, input.materialWidth);
  const materialLength = Math.max(1, input.materialLength);

  const grouped: Record<LayoutSheetGroup, CalculatedPiece[]> = {
    main: [],
    lining: [],
    interfacing: [],
  };

  for (const piece of input.pieces) {
    grouped[sheetGroupForLayer(piece.fabricLayer)].push(piece);
  }

  const order: LayoutSheetGroup[] = ["main", "lining", "interfacing"];
  const sheets: FabricLayoutSheet[] = [];

  for (const group of order) {
    const groupPieces = grouped[group];
    if (groupPieces.length === 0) continue;
    sheets.push(
      packSheet(
        group,
        groupPieces,
        materialWidth,
        materialLength,
        input.unit,
        fabricMode,
        gap,
        oneWayPrint,
      ),
    );
  }

  const totalOverflowCount = sheets.reduce((sum, s) => sum + s.overflow.length, 0);

  return {
    unit: input.unit,
    fabricMode,
    materialWidth,
    materialLength,
    gap: round2(gap),
    oneWayPrint,
    sheets,
    fitsAll: totalOverflowCount === 0,
    totalOverflowCount,
  };
}
