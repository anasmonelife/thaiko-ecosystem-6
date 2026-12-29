import { describe, expect, it } from "vitest";
import { calculateCuttingPlan } from "@/lib/cutting/engine";
import { generatePieceSvg } from "@/lib/cutting/svg-generator";
import {
  blankDraftingRule,
  blankPatternPiece,
  defaultCuttingSettings,
  type PieceType,
} from "@/lib/cutting/types";
 
function makePiece(
  pieceType: PieceType,
  code: string,
  nameEn: string,
  nameMl: string,
  withDimensions = true,
) {
  const piece = {
    ...blankPatternPiece("m1", () => `p-${code}`, 0),
    code,
    nameEn,
    nameMl,
    pieceType,
    foldRequirement: pieceType === "front_body" || pieceType === "back_body" ? ("center_fold" as const) : ("none" as const),
    seamAllowance: 0.5,
    hemAllowance: 1.0,
    allowanceUnit: "inch" as const,
  };

  const rules = withDimensions
    ? [
        {
          ...blankDraftingRule("m1", 0, piece.id, () => `r-w-${code}`, 0),
          ruleKey: `${code}_W`,
          targetDimension: "pattern_width",
          expression: "WIDTH",
        },
        {
          ...blankDraftingRule("m1", 0, piece.id, () => `r-l-${code}`, 1),
          ruleKey: `${code}_L`,
          targetDimension: "pattern_length",
          expression: "LENGTH",
        },
      ]
    : [];

  const result = calculateCuttingPlan({
    pieces: [piece],
    settings: defaultCuttingSettings("m1"),
    rules,
    measurements: { WIDTH: 12, LENGTH: 24 },
    measurementUnit: "inch",
  });

  return result.pieces[0]!;
}

describe("shaped SVG pattern generator", () => {
  it("supports showPointScales, showCalibrationSquare, and actualSize export", () => {
    const piece = makePiece("front_body", "FRONT", "Front Body", "മുൻഭാഗം");

    const full = generatePieceSvg(piece, {
      showPointScales: true,
      showCalibrationSquare: true,
      actualSize: true,
    });
    expect(full).toContain('data-layer="calibration-square"');
    expect(full).toContain("1 inch × 1 inch");
    expect(full).toContain("100% Actual Size");
    expect(full).toMatch(/width="[0-9.]+in"\s+height="[0-9.]+in"/);

    const minimal = generatePieceSvg(piece, {
      showPointScales: false,
      showCalibrationSquare: false,
    });
    expect(minimal).not.toContain('data-layer="calibration-square"');
    expect(minimal).not.toContain("Point measurements");
  });

  
  it("produces distinct path geometry for bodice, sleeve, bottom, and rectangle", () => {
    const bodice = generatePieceSvg(makePiece("front_body", "FRONT", "Front Body", "മുൻഭാഗം"));
    const sleeve = generatePieceSvg(makePiece("sleeve_left", "SLEEVE", "Sleeve", "കൈ"));
    const bottom = generatePieceSvg(makePiece("bottom", "BOTTOM", "Bottom", "ബോട്ടം"));
    const rect = generatePieceSvg(makePiece("cuff", "CUFF", "Cuff", "കഫ്"));

    const extractStitchPath = (svg: string) =>
      svg.match(/data-layer="stitch-line" d="([^"]+)"/)?.[1] ?? "";

    const paths = [bodice, sleeve, bottom, rect].map(extractStitchPath);
    expect(new Set(paths).size).toBe(4);

    expect(bodice).toContain('data-silhouette="bodice"');
    expect(bodice).toContain(" C "); // armhole cubic curve
    expect(bodice).toContain(" Q "); // neckline/waist/hip curve
    expect(bodice).toContain('data-layer="fold-brackets"');

    expect(sleeve).toContain('data-silhouette="sleeve"');
    expect(sleeve).toContain("CENTER");

    expect(bottom).toContain('data-silhouette="bottom"');
    expect(bottom).toContain("CREASE");

    expect(rect).toContain('data-silhouette="rectangle"');
  });

  it("respects diagramConfig silhouette override, showNotches, and showAllowances", () => {
    const piece = makePiece("front_body", "FRONT", "Front Body", "മുൻഭാഗം");

    const forcedRect = generatePieceSvg(piece, {
      diagramConfig: { silhouette: "rectangle", showNotches: false, showAllowances: false },
    });
    expect(forcedRect).toContain('data-silhouette="rectangle"');
    expect(forcedRect).not.toContain('data-layer="notches"');
    expect(forcedRect).not.toContain('data-layer="allowance-labels"');

    const withMarkings = generatePieceSvg(piece, {
      diagramConfig: { silhouette: "bodice", showNotches: true, showAllowances: true },
    });
    expect(withMarkings).toContain('data-silhouette="bodice"');
    expect(withMarkings).toContain('data-layer="notches"');
    expect(withMarkings).toContain('data-layer="allowance-labels"');
    expect(withMarkings).toContain("SA 0.5 inch");
    expect(withMarkings).toContain("Hem 1 inch");
  });

  it("falls back safely when dimensions are missing", () => {
    const svg = generatePieceSvg(makePiece("front_body", "EMPTY", "Empty Piece", "ശൂന്യം", false));
    expect(svg).toContain('data-silhouette="bodice"');
    expect(svg).toContain("Width: —");
    expect(svg).toContain("Length: —");
    expect(svg).toContain("Visual guide only");
  });
});
