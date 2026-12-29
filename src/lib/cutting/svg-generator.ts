import { formatCalculatedValue } from "./formula-parser";
import type { CalculatedPiece } from "./engine";
import type { PatternDiagramConfig } from "./types";

export interface SvgOptions {
  /** Pixels per output unit (inch or cm) for the diagram body. */
  scalePxPerUnit?: number;
  maxWidthPx?: number;
  maxHeightPx?: number;
  paddingPx?: number;
  showGrid?: boolean;
  includeDimensions?: boolean;
  diagramConfig?: PatternDiagramConfig;
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function foldLabel(fold: CalculatedPiece["foldRequirement"]): string | null {
  switch (fold) {
    case "center_fold":
      return "FOLD / മടക്ക് (Center)";
    case "bias_fold":
      return "FOLD / മടക്ക് (Bias)";
    case "edge_fold":
      return "FOLD / മടക്ക് (Edge)";
    case "none":
    default:
      return null;
  }
}

/**
 * Generates a deterministic, print-ready SVG string for a single calculated pattern piece.
 */
export function generatePieceSvg(piece: CalculatedPiece, options: SvgOptions = {}): string {
  const padding = options.paddingPx ?? 48;
  const maxW = options.maxWidthPx ?? 420;
  const maxH = options.maxHeightPx ?? 480;
  const showGrid = options.showGrid ?? false;
  const includeDimensions = options.includeDimensions ?? true;

  const fallbackW = piece.unit === "inch" ? 12 : 30;
  const fallbackL = piece.unit === "inch" ? 20 : 50;

  const cutW = Math.max(piece.cutWidth ?? piece.netWidth ?? fallbackW, 1);
  const cutL = Math.max(piece.cutLength ?? piece.netLength ?? fallbackL, 1);

  const fitScale = Math.min((maxW - padding * 2) / cutW, (maxH - padding * 2) / cutL);
  const scale = options.scalePxPerUnit
    ? Math.min(options.scalePxPerUnit, fitScale)
    : fitScale;

  const outerW = cutW * scale;
  const outerH = cutL * scale;

  const sideLeft = piece.foldRequirement === "none" ? piece.seamAllowance * scale : 0;
  const sideRight = piece.seamAllowance * scale;
  const topSeam = piece.seamAllowance * scale;
  const bottomHem = piece.hemAllowance * scale;

  const innerX = padding + sideLeft;
  const innerY = padding + topSeam;
  const innerW = Math.max(outerW - sideLeft - sideRight, 4);
  const innerH = Math.max(outerH - topSeam - bottomHem, 4);

  const canvasW = Math.ceil(outerW + padding * 2);
  const canvasH = Math.ceil(outerH + padding * 2);

  const cx = innerX + innerW / 2;
  const cy = innerY + innerH / 2;
  const title = escapeXml(`${piece.code} — ${piece.nameEn || piece.pieceType}`);
  const titleMl = escapeXml(piece.nameMl);
  const foldText = foldLabel(piece.foldRequirement);

  const grainAngle =
    piece.grainline === "cross" ? 90 : piece.grainline === "bias" ? 45 : 0;
  const grainHalf = Math.min(innerW, innerH) * 0.24;

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvasW} ${canvasH}" width="${canvasW}" height="${canvasH}" role="img" aria-label="${title}">`,
    `<rect x="0" y="0" width="${canvasW}" height="${canvasH}" fill="#ffffff" />`,
  ];

  if (showGrid) {
    const step = Math.max(Math.round(scale), 16);
    parts.push(`<g stroke="#e5e7eb" stroke-width="0.5">`);
    for (let x = 0; x <= canvasW; x += step) {
      parts.push(`<line x1="${x}" y1="0" x2="${x}" y2="${canvasH}" />`);
    }
    for (let y = 0; y <= canvasH; y += step) {
      parts.push(`<line x1="0" y1="${y}" x2="${canvasW}" y2="${y}" />`);
    }
    parts.push(`</g>`);
  }

  // Outer cut line (dashed, includes seam & hem allowances)
  parts.push(
    `<rect x="${padding.toFixed(1)}" y="${padding.toFixed(1)}" width="${outerW.toFixed(1)}" height="${outerH.toFixed(1)}" fill="#f8fafc" stroke="#1e293b" stroke-width="1.5" stroke-dasharray="6 4" />`,
  );

  // Inner net stitching line
  parts.push(
    `<rect x="${innerX.toFixed(1)}" y="${innerY.toFixed(1)}" width="${innerW.toFixed(1)}" height="${innerH.toFixed(1)}" fill="none" stroke="#0f172a" stroke-width="1.8" />`,
  );

  // Fold indicator along left edge
  if (foldText) {
    parts.push(
      `<line x1="${padding.toFixed(1)}" y1="${padding.toFixed(1)}" x2="${padding.toFixed(1)}" y2="${(padding + outerH).toFixed(1)}" stroke="#0284c7" stroke-width="3" />`,
    );
    parts.push(
      `<text x="${(padding - 10).toFixed(1)}" y="${(padding + outerH / 2).toFixed(1)}" font-family="sans-serif" font-size="10" fill="#0369a1" text-anchor="middle" transform="rotate(-90 ${(padding - 10).toFixed(1)} ${(padding + outerH / 2).toFixed(1)})">${escapeXml(foldText)}</text>`,
    );
  }

  // Grainline arrow
  parts.push(
    `<g transform="translate(${cx.toFixed(1)} ${(cy + 22).toFixed(1)}) rotate(${grainAngle})">`,
    `<line x1="0" y1="${(-grainHalf).toFixed(1)}" x2="0" y2="${grainHalf.toFixed(1)}" stroke="#475569" stroke-width="1.2" />`,
    `<polygon points="0,${(-grainHalf - 4).toFixed(1)} -3.5,${(-grainHalf + 3).toFixed(1)} 3.5,${(-grainHalf + 3).toFixed(1)}" fill="#475569" />`,
    `<polygon points="0,${(grainHalf + 4).toFixed(1)} -3.5,${(grainHalf - 3).toFixed(1)} 3.5,${(grainHalf - 3).toFixed(1)}" fill="#475569" />`,
    `</g>`,
  );

  // Center piece labels (English + Malayalam + Cut Qty)
  parts.push(
    `<text x="${cx.toFixed(1)}" y="${(cy - 18).toFixed(1)}" font-family="sans-serif" font-size="13" font-weight="700" fill="#0f172a" text-anchor="middle">${title}</text>`,
  );
  if (titleMl) {
    parts.push(
      `<text x="${cx.toFixed(1)}" y="${(cy - 2).toFixed(1)}" font-family="sans-serif" font-size="12" fill="#334155" text-anchor="middle">${titleMl}</text>`,
    );
  }
  parts.push(
    `<text x="${cx.toFixed(1)}" y="${(cy + innerH * 0.36).toFixed(1)}" font-family="sans-serif" font-size="10" fill="#475569" text-anchor="middle">Cut / എണ്ണം: ${piece.cutQuantity} • ${escapeXml(piece.fabricLayer)}</text>`,
  );

  // Dimension callouts
  if (includeDimensions) {
    const wLabel =
      piece.cutWidth !== null
        ? `Cut W: ${formatCalculatedValue(piece.cutWidth)} ${piece.unit}`
        : `Width: —`;
    const lLabel =
      piece.cutLength !== null
        ? `Cut L: ${formatCalculatedValue(piece.cutLength)} ${piece.unit}`
        : `Length: —`;

    parts.push(
      `<text x="${(padding + outerW / 2).toFixed(1)}" y="${(padding - 12).toFixed(1)}" font-family="sans-serif" font-size="11" fill="#0f172a" text-anchor="middle">${escapeXml(wLabel)}</text>`,
      `<text x="${(padding + outerW + 14).toFixed(1)}" y="${(padding + outerH / 2).toFixed(1)}" font-family="sans-serif" font-size="11" fill="#0f172a" text-anchor="middle" transform="rotate(90 ${(padding + outerW + 14).toFixed(1)} ${(padding + outerH / 2).toFixed(1)})">${escapeXml(lLabel)}</text>`,
    );
  }

  parts.push(`</svg>`);
  return parts.join("\n");
}
