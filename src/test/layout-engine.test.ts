import { describe, expect, it } from "vitest";

import type { CalculatedPiece } from "@/lib/cutting/engine";
import { calculateMaterialLayout } from "@/lib/cutting/layout-engine";
import { generateLayoutSvg } from "@/lib/cutting/layout-svg-generator";

function makePiece(overrides: Partial<CalculatedPiece>): CalculatedPiece {
  return {
    pieceId: "p1",
    code: "FRONT",
    nameMl: "മുൻ ബോഡി",
    nameEn: "Front Body",
    pieceType: "front_body",
    cutQuantity: 1,
    fabricLayer: "single",
    foldRequirement: "center_fold",
    grainline: "straight",
    unit: "inch",
    seamAllowance: 0.5,
    hemAllowance: 1,
    dimensions: [],
    netWidth: 10,
    netLength: 40,
    cutWidth: 10.5,
    cutLength: 41.5,
    issues: [],
    ...overrides,
  };
}

describe("calculateMaterialLayout", () => {
  it("renders top and left fabric rulers, calibration square, and respects toggles", () => {
    const pieces = [makePiece({ pieceId: "f", code: "FRONT", cutWidth: 12, cutLength: 40 })];
    const result = calculateMaterialLayout({
      pieces,
      materialWidth: 44,
      materialLength: 60,
      unit: "inch",
    });
    const sheet = result.sheets[0];
    expect(sheet).toBeDefined();
    if (!sheet) return;

    const withRulers = generateLayoutSvg(sheet, { showRulers: true, showCalibrationSquare: true });
    expect(withRulers).toContain('data-layer="fabric-rulers"');
    expect(withRulers).toContain('data-layer="ruler-top"');
    expect(withRulers).toContain('data-layer="ruler-left"');
    expect(withRulers).toContain('data-layer="calibration-square"');
    expect(withRulers).toContain('data-size="1" data-unit="inch"');
    expect(withRulers).toContain("1 inch × 1 inch");
    expect(withRulers).toContain("100% Actual Size");

    const hidden = generateLayoutSvg(sheet, { showRulers: false, showCalibrationSquare: false });
    expect(hidden).not.toContain('data-layer="fabric-rulers"');
    expect(hidden).not.toContain('data-layer="calibration-square"');
  });

  it("uses 5 cm calibration square and physical dimensions for actual-size export", () => {
    const pieces = [
      makePiece({
        pieceId: "f",
        code: "FRONT",
        unit: "cm",
        cutWidth: 30,
        cutLength: 100,
      }),
    ];
    const result = calculateMaterialLayout({
      pieces,
      materialWidth: 112,
      materialLength: 150,
      unit: "cm",
    });
    const sheet = result.sheets[0];
    expect(sheet).toBeDefined();
    if (!sheet) return;

    const svg = generateLayoutSvg(sheet, { actualSize: true });
    expect(svg).toContain('data-actual-size="true"');
    expect(svg).toContain('data-size="5" data-unit="cm"');
    expect(svg).toContain("5 cm × 5 cm");
    expect(svg).toMatch(/width="[0-9.]+cm"\s+height="[0-9.]+cm"/);
  });

  
  it("packs all churidar pieces on one sheet with no overlap", () => {
    const pieces = [
      makePiece({ pieceId: "f", code: "FRONT", cutWidth: 11, cutLength: 41.5, foldRequirement: "center_fold" }),
      makePiece({ pieceId: "b", code: "BACK", pieceType: "back_body", cutWidth: 11, cutLength: 41.5, foldRequirement: "center_fold" }),
      makePiece({ pieceId: "s", code: "SLEEVE", pieceType: "sleeve_left", cutWidth: 9.5, cutLength: 17.5, cutQuantity: 2, foldRequirement: "none" }),
      makePiece({ pieceId: "bt", code: "BOTTOM", pieceType: "bottom", cutWidth: 12, cutLength: 47.5, cutQuantity: 2, foldRequirement: "none" }),
    ];

    const result = calculateMaterialLayout({
      pieces,
      materialWidth: 44,
      materialLength: 110,
      unit: "inch",
      fabricMode: "open",
      gap: 0.25,
    });

    expect(result.fitsAll).toBe(true);
    const main = result.sheets[0];
    expect(main).toBeDefined();
    expect(main?.placed.length).toBe(6); // 1+1+2+2
    expect(main?.wastagePercent).toBeGreaterThanOrEqual(0);
    expect(main?.wastagePercent).toBeLessThanOrEqual(100);

    // Check pairwise non-overlap
    const placed = main?.placed ?? [];
    for (let i = 0; i < placed.length; i += 1) {
      for (let j = i + 1; j < placed.length; j += 1) {
        const a = placed[i];
        const b = placed[j];
        if (!a || !b) continue;
        const separated =
          a.x + a.width <= b.x + 1e-6 ||
          b.x + b.width <= a.x + 1e-6 ||
          a.y + a.length <= b.y + 1e-6 ||
          b.y + b.length <= a.y + 1e-6;
        expect(separated).toBe(true);
      }
    }
  });

  it("separates lining from main fabric sheets", () => {
    const pieces = [
      makePiece({ pieceId: "f", code: "FRONT", fabricLayer: "single" }),
      makePiece({ pieceId: "l", code: "LINING", fabricLayer: "lining", pieceType: "lining" }),
    ];

    const result = calculateMaterialLayout({
      pieces,
      materialWidth: 44,
      materialLength: 100,
      unit: "inch",
    });

    expect(result.sheets.map((s) => s.group)).toEqual(["main", "lining"]);
  });

  it("pins fold pieces to x=0 in folded mode and flags overflow when too narrow", () => {
    const pieces = [
      makePiece({ pieceId: "f", code: "FRONT", cutWidth: 12, cutLength: 40, foldRequirement: "center_fold" }),
      makePiece({ pieceId: "w", code: "WIDE", cutWidth: 25, cutLength: 20, foldRequirement: "none" }),
    ];

    const result = calculateMaterialLayout({
      pieces,
      materialWidth: 44, // usableWidth = 22 in folded mode
      materialLength: 80,
      unit: "inch",
      fabricMode: "folded",
    });

    const main = result.sheets[0];
    expect(main?.usableWidth).toBe(22);
    expect(main?.placed[0]?.x).toBe(0);
    expect(main?.placed[0]?.pinnedToFold).toBe(true);
    expect(main?.overflow[0]?.reason).toBe("wider_than_material");
  });

  it("generates a combined SVG with header stats and overflow section", () => {
    const pieces = [
      makePiece({ pieceId: "f", code: "FRONT", cutWidth: 12, cutLength: 40 }),
      makePiece({ pieceId: "ov", code: "EXTRA", cutWidth: 12, cutLength: 40 }),
    ];

    const result = calculateMaterialLayout({
      pieces,
      materialWidth: 44,
      materialLength: 30,
      unit: "inch",
    });

    const main = result.sheets[0];
    expect(main).toBeDefined();
    if (!main) return;
    const svg = generateLayoutSvg(main);
    expect(svg).toContain('data-layer="material-sheet"');
    expect(svg).toContain('data-layer="overflow"');
    expect(svg).toContain("Visual guide only");
  });
});
