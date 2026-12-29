import { formatCalculatedValue } from "./formula-parser";
import type { FabricLayoutSheet } from "./layout-engine";
import { buildPieceShapePaths } from "./svg-generator";
import type { PatternDiagramConfig } from "./types";

export interface LayoutSvgOptions {
  showGrid?: boolean;
  includeDimensions?: boolean;
  /** Top horizontal and left vertical fabric scale rulers. Default: true. */
  showRulers?: boolean;
  /** Printable calibration square (1 inch or 5 cm) drawn at the layout's scale. Default: true. */
  showCalibrationSquare?: boolean;
  /**
   * When true the SVG carries physical width/height (in / cm), so printing it at 100%
   * gives a true-size layout. Use for downloads; on-screen previews stay in pixels.
   */
  actualSize?: boolean;
  diagramConfigs?: Record<string, PatternDiagramConfig>;
  /** Target max width for the rendered fabric rectangle in px. */
  maxFabricWidthPx?: number;
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function fmt(n: number): string {
  return n.toFixed(1);
}

/**
 * Generates a single shared-scale SVG showing all pieces placed on a customer's
 * material sheet, with unused/remaining fabric, fold/selvedge edge, fabric scale rulers,
 * calibration square, and any overflow pieces.
 */
export function generateLayoutSvg(
  sheet: FabricLayoutSheet,
  options: LayoutSvgOptions = {},
): string {
  const showGrid = options.showGrid ?? true;
  const includeDimensions = options.includeDimensions ?? true;
  const showRulers = options.showRulers ?? true;
  const showCalibrationSquare = options.showCalibrationSquare ?? true;
  const actualSize = options.actualSize ?? false;
  const diagramConfigs = options.diagramConfigs ?? {};
  const maxFabricW = options.maxFabricWidthPx ?? 520;

  const scale = maxFabricW / Math.max(sheet.usableWidth, 1);
  const fabricW = sheet.usableWidth * scale;
  const fabricH = sheet.materialLength * scale;
  const usedH = sheet.usedLength * scale;

  const rulerDepth = showRulers ? 22 : 0;
  const edgeLabelOffset = showRulers ? rulerDepth + 14 : 14;
  const padLeft = showRulers ? 74 : 52;
  const padRight = 56;
  const padTop = showRulers ? 102 : 78;

  const overflowRows = sheet.overflow.length > 0 ? Math.ceil(sheet.overflow.length / 3) : 0;
  const overflowBandH = overflowRows > 0 ? 44 + overflowRows * 68 : 0;

  const calUnits = sheet.unit === "cm" ? 5 : 1;
  const calPx = calUnits * scale;
  const calBandH = showCalibrationSquare ? Math.max(calPx, 28) + 18 : 0;
  const footerNoteH = showCalibrationSquare || showRulers ? 42 : 24;
  const padBottom = calBandH + footerNoteH;

  const canvasW = Math.max(Math.ceil(fabricW + padLeft + padRight), 520);
  const canvasH = Math.ceil(padTop + fabricH + overflowBandH + padBottom);
  const fx = Math.round((canvasW - fabricW + (showRulers ? 12 : 0)) / 2);
  const fy = padTop;

  const svgUnit = sheet.unit === "cm" ? "cm" : "in";
  const physicalSizeAttrs = actualSize
    ? ` width="${(canvasW / scale).toFixed(2)}${svgUnit}" height="${(canvasH / scale).toFixed(2)}${svgUnit}" data-actual-size="true"`
    : ` width="${canvasW}" height="${canvasH}"`;

  const modeLabel = sheet.fabricMode === "folded" ? "Folded (Double Layer)" : "Open (Single Layer)";
  const title = `${sheet.labelEn} — ${modeLabel}`;

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvasW} ${canvasH}"${physicalSizeAttrs} role="img" aria-label="${escapeXml(title)}" data-layout-group="${sheet.group}" data-fabric-mode="${sheet.fabricMode}" data-unit="${sheet.unit}">`,
    `<rect x="0" y="0" width="${canvasW}" height="${canvasH}" fill="#ffffff" />`,
    // Header summary
    `<text x="${fmt(canvasW / 2)}" y="24" font-family="sans-serif" font-size="13" font-weight="700" fill="#0f172a" text-anchor="middle">${escapeXml(sheet.labelMl)} · ${escapeXml(sheet.labelEn)}</text>`,
    `<text x="${fmt(canvasW / 2)}" y="42" font-family="sans-serif" font-size="10" fill="#334155" text-anchor="middle">${escapeXml(modeLabel)} | Usable: ${formatCalculatedValue(sheet.usableWidth)} × ${formatCalculatedValue(sheet.materialLength)} ${sheet.unit} | Gap: ${formatCalculatedValue(sheet.gap)} ${sheet.unit} | One-way: ${sheet.oneWayPrint ? "ON" : "OFF"}</text>`,
    `<text x="${fmt(canvasW / 2)}" y="58" font-family="sans-serif" font-size="10" font-weight="600" fill="${sheet.fitsAll ? "#0369a1" : "#b91c1c"}" text-anchor="middle">Used: ${formatCalculatedValue(sheet.usedLength)} ${sheet.unit} | Remaining: ${formatCalculatedValue(sheet.remainingLength)} ${sheet.unit} | Utilization: ${sheet.utilizationPercent.toFixed(1)}% | Wastage: ${sheet.wastagePercent.toFixed(1)}%</text>`,
    // Full cloth background
    `<rect data-layer="material-sheet" x="${fmt(fx)}" y="${fmt(fy)}" width="${fmt(fabricW)}" height="${fmt(fabricH)}" fill="#f8fafc" stroke="#334155" stroke-width="1.5" />`,
  ];

  // Subtle remaining-fabric zone below usedLength
  if (sheet.usedLength > 0 && sheet.usedLength < sheet.materialLength) {
    parts.push(
      `<rect data-layer="remaining-fabric" x="${fmt(fx)}" y="${fmt(fy + usedH)}" width="${fmt(fabricW)}" height="${fmt(fabricH - usedH)}" fill="#ecfdf5" fill-opacity="0.55" />`,
      `<line x1="${fmt(fx)}" y1="${fmt(fy + usedH)}" x2="${fmt(fx + fabricW)}" y2="${fmt(fy + usedH)}" stroke="#059669" stroke-width="1.2" stroke-dasharray="6 4" />`,
      `<text x="${fmt(fx + fabricW / 2)}" y="${fmt(fy + usedH + 14)}" font-family="sans-serif" font-size="9" fill="#047857" text-anchor="middle">Remaining / ബാക്കി: ${formatCalculatedValue(sheet.remainingLength)} ${sheet.unit}</text>`,
    );
  }

  // Grid inside the fabric rectangle
  if (showGrid) {
    const unitStep = sheet.unit === "cm" ? 5 : 2;
    const stepPx = unitStep * scale;
    parts.push(`<g data-layer="grid" stroke="#e2e8f0" stroke-width="0.6">`);
    for (let x = fx + stepPx; x < fx + fabricW; x += stepPx) {
      parts.push(`<line x1="${fmt(x)}" y1="${fmt(fy)}" x2="${fmt(x)}" y2="${fmt(fy + fabricH)}" />`);
    }
    for (let y = fy + stepPx; y < fy + fabricH; y += stepPx) {
      parts.push(`<line x1="${fmt(fx)}" y1="${fmt(y)}" x2="${fmt(fx + fabricW)}" y2="${fmt(y)}" />`);
    }
    parts.push(`</g>`);
  }

  // Fabric scale rulers (top horizontal + left vertical)
  if (showRulers) {
    const minorStep = 1;
    const majorStep = sheet.unit === "cm" ? 10 : 6;
    const midStep = sheet.unit === "cm" ? 5 : 3;
    const rulerTopY = fy - rulerDepth;
    const rulerLeftX = fx - rulerDepth;

    parts.push(
      `<g data-layer="fabric-rulers" data-unit="${sheet.unit}">`,
      // Top horizontal ruler bar
      `<g data-layer="ruler-top">`,
      `<rect x="${fmt(fx)}" y="${fmt(rulerTopY)}" width="${fmt(fabricW)}" height="${rulerDepth}" fill="#f1f5f9" stroke="#94a3b8" stroke-width="0.8" />`,
    );

    const maxX = Math.floor(sheet.usableWidth + 1e-6);
    for (let u = 0; u <= maxX; u += minorStep) {
      const tx = fx + u * scale;
      if (tx > fx + fabricW + 0.5) break;
      const isMajor = u % majorStep === 0;
      const isMid = !isMajor && u % midStep === 0;
      const tickH = isMajor ? 10 : isMid ? 7 : 4;
      parts.push(
        `<line x1="${fmt(tx)}" y1="${fmt(fy - tickH)}" x2="${fmt(tx)}" y2="${fmt(fy)}" stroke="${isMajor ? "#0f172a" : "#64748b"}" stroke-width="${isMajor ? "0.9" : "0.6"}" />`,
      );
      if (isMajor) {
        parts.push(
          `<text x="${fmt(tx)}" y="${fmt(rulerTopY + 9)}" font-family="sans-serif" font-size="7.5" font-weight="600" fill="#0f172a" text-anchor="${u === 0 ? "start" : "middle"}">${u}</text>`,
        );
      }
    }
    parts.push(
      `<text x="${fmt(fx + fabricW + 4)}" y="${fmt(rulerTopY + 12)}" font-family="sans-serif" font-size="7.5" font-weight="700" fill="#475569">${sheet.unit}</text>`,
      `</g>`,
      // Left vertical ruler bar
      `<g data-layer="ruler-left">`,
      `<rect x="${fmt(rulerLeftX)}" y="${fmt(fy)}" width="${rulerDepth}" height="${fmt(fabricH)}" fill="#f1f5f9" stroke="#94a3b8" stroke-width="0.8" />`,
    );

    const maxY = Math.floor(sheet.materialLength + 1e-6);
    for (let u = 0; u <= maxY; u += minorStep) {
      const ty = fy + u * scale;
      if (ty > fy + fabricH + 0.5) break;
      const isMajor = u % majorStep === 0;
      const isMid = !isMajor && u % midStep === 0;
      const tickW = isMajor ? 10 : isMid ? 7 : 4;
      parts.push(
        `<line x1="${fmt(fx - tickW)}" y1="${fmt(ty)}" x2="${fmt(fx)}" y2="${fmt(ty)}" stroke="${isMajor ? "#0f172a" : "#64748b"}" stroke-width="${isMajor ? "0.9" : "0.6"}" />`,
      );
      if (isMajor) {
        parts.push(
          `<text x="${fmt(rulerLeftX + 10)}" y="${fmt(ty + (u === 0 ? 7 : 2.5))}" font-family="sans-serif" font-size="7" font-weight="600" fill="#0f172a" text-anchor="end">${u}</text>`,
        );
      }
    }
    parts.push(
      `<text x="${fmt(rulerLeftX + rulerDepth / 2)}" y="${fmt(fy + fabricH + 10)}" font-family="sans-serif" font-size="7.5" font-weight="700" fill="#475569" text-anchor="middle">${sheet.unit}</text>`,
      `</g>`,
      `</g>`,
    );
  }

  // Edge markers: Fold edge on left (folded mode) or Selvedge edges (open mode)
  if (sheet.fabricMode === "folded") {
    parts.push(
      `<line data-layer="fold-edge" x1="${fmt(fx)}" y1="${fmt(fy)}" x2="${fmt(fx)}" y2="${fmt(fy + fabricH)}" stroke="#0284c7" stroke-width="3" />`,
      `<text x="${fmt(fx - edgeLabelOffset)}" y="${fmt(fy + fabricH / 2)}" font-family="sans-serif" font-size="9" font-weight="600" fill="#0369a1" text-anchor="middle" transform="rotate(-90 ${fmt(fx - edgeLabelOffset)} ${fmt(fy + fabricH / 2)})">FOLD EDGE / മടക്ക്</text>`,
    );
  } else {
    parts.push(
      `<text x="${fmt(fx - edgeLabelOffset)}" y="${fmt(fy + fabricH / 2)}" font-family="sans-serif" font-size="8.5" fill="#64748b" text-anchor="middle" transform="rotate(-90 ${fmt(fx - edgeLabelOffset)} ${fmt(fy + fabricH / 2)})">SELVEDGE / കര</text>`,
    );
  }

  // Placed pattern pieces (actual proportional scale)
  parts.push(`<g data-layer="placed-pieces">`);
  for (const item of sheet.placed) {
    const px = fx + item.x * scale;
    const py = fy + item.y * scale;
    const pw = item.width * scale;
    const ph = item.length * scale;

    const rawW = (item.rotated90 ? item.length : item.width) * scale;
    const rawH = (item.rotated90 ? item.width : item.length) * scale;
    const config = diagramConfigs[item.piece.pieceId];
    const paths = buildPieceShapePaths(item.piece, {
      widthPx: rawW,
      heightPx: rawH,
      scalePxPerUnit: scale,
      ...(config ? { diagramConfig: config } : {}),
    });

    const transforms: string[] = [];
    if (item.rotated90) {
      transforms.push(`translate(${fmt(px + pw)} ${fmt(py)}) rotate(90)`);
    } else if (item.flipped180) {
      transforms.push(`translate(${fmt(px + pw)} ${fmt(py + ph)}) rotate(180)`);
    } else {
      transforms.push(`translate(${fmt(px)} ${fmt(py)})`);
    }

    parts.push(
      `<g data-piece-instance="${escapeXml(item.instanceId)}" data-silhouette="${paths.silhouette}">`,
      `<g transform="${transforms.join(" ")}">`,
      `<path d="${paths.cutPath}" fill="#dbeafe" fill-opacity="0.72" stroke="#1e3a8a" stroke-width="1.2" stroke-dasharray="4 3" />`,
      `<path d="${paths.stitchPath}" fill="none" stroke="#0f172a" stroke-width="1.3" />`,
      `</g>`,
    );

    const cx = px + pw / 2;
    const cy = py + ph / 2;
    const label = item.totalCopies > 1 ? `${item.piece.code} (${item.copyIndex}/${item.totalCopies})` : item.piece.code;
    const fontSize = Math.max(7.5, Math.min(10.5, pw / 8));
    parts.push(
      `<text x="${fmt(cx)}" y="${fmt(cy - 2)}" font-family="sans-serif" font-size="${fontSize.toFixed(1)}" font-weight="700" fill="#0f172a" text-anchor="middle">${escapeXml(label)}</text>`,
    );
    if (includeDimensions && ph >= 28) {
      parts.push(
        `<text x="${fmt(cx)}" y="${fmt(cy + fontSize + 1)}" font-family="sans-serif" font-size="${Math.max(6.5, fontSize - 1.5).toFixed(1)}" fill="#334155" text-anchor="middle">${formatCalculatedValue(item.width)}×${formatCalculatedValue(item.length)}${item.flipped180 ? " ↻" : ""}${item.rotated90 ? " ⟳" : ""}</text>`,
      );
    }
    parts.push(`</g>`);
  }
  parts.push(`</g>`);

  // Overall fabric dimensions
  if (includeDimensions) {
    const widthLabelY = fy - rulerDepth - 6;
    parts.push(
      `<text x="${fmt(fx + fabricW / 2)}" y="${fmt(widthLabelY)}" font-family="sans-serif" font-size="9.5" fill="#0f172a" text-anchor="middle">Width: ${formatCalculatedValue(sheet.usableWidth)} ${sheet.unit}${sheet.fabricMode === "folded" ? ` (half of ${formatCalculatedValue(sheet.materialWidth)})` : ""}</text>`,
      `<text x="${fmt(fx + fabricW + 16)}" y="${fmt(fy + fabricH / 2)}" font-family="sans-serif" font-size="9.5" fill="#0f172a" text-anchor="middle" transform="rotate(90 ${fmt(fx + fabricW + 16)} ${fmt(fy + fabricH / 2)})">Length: ${formatCalculatedValue(sheet.materialLength)} ${sheet.unit}</text>`,
    );
  }

  // Overflow zone below the material rectangle
  if (sheet.overflow.length > 0) {
    const oy = fy + fabricH + 18;
    parts.push(
      `<g data-layer="overflow">`,
      `<text x="${fmt(fx)}" y="${fmt(oy + 12)}" font-family="sans-serif" font-size="10" font-weight="700" fill="#b91c1c">OVERFLOW / ഒതുങ്ങാത്ത പീസുകൾ (${sheet.overflow.length})</text>`,
    );
    const cardW = (Math.max(fabricW, 380) - 16) / 3;
    sheet.overflow.forEach((ov, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const bx = fx + col * (cardW + 8);
      const by = oy + 20 + row * 64;
      const reasonText =
        ov.reason === "wider_than_material"
          ? "Wider than fabric"
          : ov.reason === "no_dimensions"
            ? "Missing dimensions"
            : "Exceeds length";
      parts.push(
        `<rect x="${fmt(bx)}" y="${fmt(by)}" width="${fmt(cardW)}" height="54" rx="6" fill="#fef2f2" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="4 3" />`,
        `<text x="${fmt(bx + cardW / 2)}" y="${fmt(by + 20)}" font-family="sans-serif" font-size="9.5" font-weight="700" fill="#991b1b" text-anchor="middle">${escapeXml(ov.piece.code)} (${ov.copyIndex}/${ov.totalCopies})</text>`,
        `<text x="${fmt(bx + cardW / 2)}" y="${fmt(by + 34)}" font-family="sans-serif" font-size="8.5" fill="#7f1d1d" text-anchor="middle">${ov.width > 0 ? `${formatCalculatedValue(ov.width)}×${formatCalculatedValue(ov.length)} ${sheet.unit}` : "—"}</text>`,
        `<text x="${fmt(bx + cardW / 2)}" y="${fmt(by + 46)}" font-family="sans-serif" font-size="7.5" fill="#b91c1c" text-anchor="middle">${escapeXml(reasonText)}</text>`,
      );
    });
    parts.push(`</g>`);
  }

  // Calibration square: exactly 1 inch / 5 cm at this layout's scale
  if (showCalibrationSquare) {
    const calTop = fy + fabricH + overflowBandH + 14;
    const calLabel = sheet.unit === "cm" ? "5 cm × 5 cm" : "1 inch × 1 inch";
    const textX = fx + calPx + 10;
    parts.push(
      `<g data-layer="calibration-square" data-size="${calUnits}" data-unit="${sheet.unit}">`,
      `<rect x="${fmt(fx)}" y="${fmt(calTop)}" width="${fmt(calPx)}" height="${fmt(calPx)}" fill="#ffffff" stroke="#0f172a" stroke-width="1.2" />`,
      `<text x="${fmt(textX)}" y="${fmt(calTop + 10)}" font-family="sans-serif" font-size="8.5" font-weight="700" fill="#0f172a">Calibration / കാലിബ്രേഷൻ: ${calLabel}</text>`,
      `<text x="${fmt(textX)}" y="${fmt(calTop + 21)}" font-family="sans-serif" font-size="7.5" fill="#475569">${actualSize ? "Must measure exactly this size on the printed page" : "Drawn to this layout's scale (screen preview is not actual size)"}</text>`,
      `</g>`,
    );
  }

  // Footer notes
  if (showCalibrationSquare || showRulers) {
    parts.push(
      `<text x="${fmt(canvasW / 2)}" y="${fmt(canvasH - 31)}" font-family="sans-serif" font-size="7.5" font-weight="600" fill="#b45309" text-anchor="middle">Print the downloaded SVG at 100% Actual Size (Fit to Page OFF)</text>`,
      `<text x="${fmt(canvasW / 2)}" y="${fmt(canvasH - 20)}" font-family="sans-serif" font-size="7.5" font-weight="600" fill="#b45309" text-anchor="middle">Verify the calibration square with a physical ruler before cutting</text>`,
    );
  }
  parts.push(
    `<text x="${fmt(canvasW / 2)}" y="${fmt(canvasH - 9)}" font-family="sans-serif" font-size="8" fill="#64748b" text-anchor="middle">Visual guide only — verify fit, grainline, and print direction on sample fabric before production cutting</text>`,
    `</svg>`,
  );

  return parts.join("\n");
}
