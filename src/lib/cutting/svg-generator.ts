import { formatCalculatedValue } from "./formula-parser";
import type { CalculatedPiece } from "./engine";
import type { DiagramSilhouette, PatternDiagramConfig, PieceType } from "./types";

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

type ResolvedSilhouette = Exclude<DiagramSilhouette, "auto">;

interface Point {
  x: number;
  y: number;
}

interface ShapeGeometry {
  silhouette: ResolvedSilhouette;
  stitchPath: string;
  cutPath: string;
  notches: Array<{ x1: number; y1: number; x2: number; y2: number }>;
  centerLines: Array<{ x1: number; y1: number; x2: number; y2: number; label?: string }>;
  allowanceLabels: Array<{ x: number; y: number; text: string; rotate?: number }>;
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

export function resolveSilhouette(
  pieceType: PieceType,
  configured?: DiagramSilhouette,
): ResolvedSilhouette {
  if (configured && configured !== "auto") return configured;

  switch (pieceType) {
    case "front_body":
    case "back_body":
    case "lining":
      return "bodice";
    case "sleeve_left":
    case "sleeve_right":
      return "sleeve";
    case "bottom":
      return "bottom";
    case "front_neck":
    case "back_neck":
    case "cuff":
    case "collar":
    case "custom":
    default:
      return "rectangle";
  }
}

function tickAt(p: Point, dx: number, dy: number, len = 6) {
  return { x1: p.x, y1: p.y, x2: p.x + dx * len, y2: p.y + dy * len };
}

function buildRectangleGeometry(
  x: number,
  y: number,
  w: number,
  h: number,
  ox: number,
  oy: number,
  ow: number,
  oh: number,
  seamText: string,
  hemText: string,
  isFolded: boolean,
): ShapeGeometry {
  const stitchPath = `M ${fmt(x)} ${fmt(y)} L ${fmt(x + w)} ${fmt(y)} L ${fmt(x + w)} ${fmt(y + h)} L ${fmt(x)} ${fmt(y + h)} Z`;
  const cutPath = `M ${fmt(ox)} ${fmt(oy)} L ${fmt(ox + ow)} ${fmt(oy)} L ${fmt(ox + ow)} ${fmt(oy + oh)} L ${fmt(ox)} ${fmt(oy + oh)} Z`;

  return {
    silhouette: "rectangle",
    stitchPath,
    cutPath,
    notches: isFolded
      ? [
          tickAt({ x: x + w, y: y + h * 0.5 }, 1, 0),
          tickAt({ x: x + w * 0.5, y: y + h }, 0, 1),
        ]
      : [
          tickAt({ x, y: y + h * 0.5 }, -1, 0),
          tickAt({ x: x + w, y: y + h * 0.5 }, 1, 0),
        ],
    centerLines: [],
    allowanceLabels: [
      { x: ox + ow / 2, y: oy + 10, text: seamText },
      { x: ox + ow / 2, y: oy + oh - 4, text: hemText },
    ],
  };
}

function buildBodiceGeometry(
  x: number,
  y: number,
  w: number,
  h: number,
  sideLeft: number,
  sideRight: number,
  topSeam: number,
  bottomHem: number,
  pieceType: PieceType,
  seamText: string,
  hemText: string,
): ShapeGeometry {
  const isBack = pieceType === "back_body";
  const neckW = w * 0.3;
  const neckDepth = h * (isBack ? 0.045 : 0.095);
  const shoulderEndX = x + w * 0.72;
  const shoulderSlopeY = y + h * 0.03;
  const armholeY = y + h * 0.24;
  const waistY = y + h * 0.48;
  const waistX = x + w * 0.9;
  const hipY = y + h * 0.72;
  const hipX = x + w;
  const hemY = y + h;
  const hemX = x + w * 0.98;

  const stitchPath = [
    `M ${fmt(x)} ${fmt(y + neckDepth)}`,
    // Neckline curve
    `Q ${fmt(x + neckW * 0.78)} ${fmt(y + neckDepth * 0.95)} ${fmt(x + neckW)} ${fmt(y)}`,
    // Shoulder slope
    `L ${fmt(shoulderEndX)} ${fmt(shoulderSlopeY)}`,
    // Armhole curve
    `C ${fmt(shoulderEndX - w * 0.06)} ${fmt(armholeY * 0.75 + y * 0.25)} ${fmt(x + w * 0.74)} ${fmt(armholeY)} ${fmt(x + w)} ${fmt(armholeY)}`,
    // Waist inward taper
    `Q ${fmt(x + w * 0.94)} ${fmt((armholeY + waistY) / 2)} ${fmt(waistX)} ${fmt(waistY)}`,
    // Hip curve
    `Q ${fmt(x + w * 0.99)} ${fmt((waistY + hipY) / 2)} ${fmt(hipX)} ${fmt(hipY)}`,
    // Side to hem
    `L ${fmt(hemX)} ${fmt(hemY)}`,
    // Hem line back to fold/center
    `L ${fmt(x)} ${fmt(hemY)}`,
    "Z",
  ].join(" ");

  const ox = x - sideLeft;
  const oy = y - topSeam;
  const cx = (px: number, pad: number) => px + pad;
  const cy = (py: number, pad: number) => py + pad;

  const cutPath = [
    `M ${fmt(ox)} ${fmt(cy(y + neckDepth, -topSeam))}`,
    `Q ${fmt(cx(x + neckW * 0.78, sideRight * 0.35))} ${fmt(cy(y + neckDepth * 0.95, -topSeam))} ${fmt(cx(x + neckW, -sideRight * 0.1))} ${fmt(oy)}`,
    `L ${fmt(cx(shoulderEndX, sideRight * 0.6))} ${fmt(cy(shoulderSlopeY, -topSeam))}`,
    `C ${fmt(cx(shoulderEndX - w * 0.06, sideRight * 0.4))} ${fmt(cy(armholeY * 0.75 + y * 0.25, -topSeam * 0.3))} ${fmt(cx(x + w * 0.74, sideRight * 0.6))} ${fmt(cy(armholeY, -topSeam * 0.6))} ${fmt(cx(x + w, sideRight))} ${fmt(cy(armholeY, -topSeam * 0.6))}`,
    `Q ${fmt(cx(x + w * 0.94, sideRight))} ${fmt((armholeY + waistY) / 2)} ${fmt(cx(waistX, sideRight))} ${fmt(waistY)}`,
    `Q ${fmt(cx(x + w * 0.99, sideRight))} ${fmt((waistY + hipY) / 2)} ${fmt(cx(hipX, sideRight))} ${fmt(hipY)}`,
    `L ${fmt(cx(hemX, sideRight))} ${fmt(hemY + bottomHem)}`,
    `L ${fmt(ox)} ${fmt(hemY + bottomHem)}`,
    "Z",
  ].join(" ");

  return {
    silhouette: "bodice",
    stitchPath,
    cutPath,
    notches: [
      tickAt({ x: x + neckW, y }, 0, -1),
      tickAt({ x: x + w * 0.84, y: y + (armholeY - y) * 0.62 }, 1, -0.4),
      tickAt({ x: waistX, y: waistY }, 1, 0),
      tickAt({ x: hipX, y: hipY }, 1, 0),
    ],
    centerLines: [
      { x1: x, y1: y + neckDepth, x2: x, y2: hemY, label: isBack ? "CB" : "CF" },
    ],
    allowanceLabels: [
      { x: cx(shoulderEndX, 0) - w * 0.16, y: oy + 10, text: seamText },
      { x: x + w + sideRight - 4, y: waistY - 10, text: seamText, rotate: 90 },
      { x: x + w * 0.5, y: hemY + bottomHem - 3, text: hemText },
    ],
  };
}

function buildSleeveGeometry(
  x: number,
  y: number,
  w: number,
  h: number,
  sideLeft: number,
  sideRight: number,
  topSeam: number,
  bottomHem: number,
  seamText: string,
  hemText: string,
): ShapeGeometry {
  const capH = h * 0.24;
  const wristHalf = w * 0.3;
  const midX = x + w / 2;
  const wristLeft = midX - wristHalf;
  const wristRight = midX + wristHalf;
  const hemY = y + h;

  const stitchPath = [
    `M ${fmt(x)} ${fmt(y + capH)}`,
    // Left sleeve cap S-curve
    `C ${fmt(x + w * 0.14)} ${fmt(y + capH * 0.96)} ${fmt(x + w * 0.24)} ${fmt(y)} ${fmt(midX)} ${fmt(y)}`,
    // Right sleeve cap S-curve
    `C ${fmt(x + w * 0.76)} ${fmt(y)} ${fmt(x + w * 0.86)} ${fmt(y + capH * 0.96)} ${fmt(x + w)} ${fmt(y + capH)}`,
    // Wrist taper right
    `L ${fmt(wristRight)} ${fmt(hemY)}`,
    // Wrist hem
    `L ${fmt(wristLeft)} ${fmt(hemY)}`,
    // Wrist taper left back to underarm
    "Z",
  ].join(" ");

  const ox = x - sideLeft;
  const oy = y - topSeam;
  const cutPath = [
    `M ${fmt(ox)} ${fmt(y + capH - topSeam * 0.5)}`,
    `C ${fmt(x + w * 0.14 - sideLeft * 0.5)} ${fmt(y + capH * 0.96 - topSeam)} ${fmt(x + w * 0.24 - sideLeft * 0.3)} ${fmt(oy)} ${fmt(midX)} ${fmt(oy)}`,
    `C ${fmt(x + w * 0.76 + sideRight * 0.3)} ${fmt(oy)} ${fmt(x + w * 0.86 + sideRight * 0.5)} ${fmt(y + capH * 0.96 - topSeam)} ${fmt(x + w + sideRight)} ${fmt(y + capH - topSeam * 0.5)}`,
    `L ${fmt(wristRight + sideRight)} ${fmt(hemY + bottomHem)}`,
    `L ${fmt(wristLeft - sideLeft)} ${fmt(hemY + bottomHem)}`,
    "Z",
  ].join(" ");

  return {
    silhouette: "sleeve",
    stitchPath,
    cutPath,
    notches: [
      tickAt({ x: midX, y }, 0, -1, 7),
      tickAt({ x: x + w * 0.24, y: y + capH * 0.45 }, -0.6, -0.8),
      tickAt({ x: x + w * 0.76, y: y + capH * 0.45 }, 0.6, -0.8),
      tickAt({ x: x + w * 0.76 + 4, y: y + capH * 0.5 }, 0.6, -0.8),
    ],
    centerLines: [{ x1: midX, y1: y, x2: midX, y2: hemY, label: "CENTER" }],
    allowanceLabels: [
      { x: midX, y: oy + 10, text: seamText },
      { x: midX, y: hemY + bottomHem - 3, text: hemText },
    ],
  };
}

function buildBottomGeometry(
  x: number,
  y: number,
  w: number,
  h: number,
  sideLeft: number,
  sideRight: number,
  topSeam: number,
  bottomHem: number,
  seamText: string,
  hemText: string,
): ShapeGeometry {
  const waistW = w * 0.74;
  const crotchY = y + h * 0.29;
  const crotchTipX = x + w;
  const kneeY = y + h * 0.62;
  const hemY = y + h;
  const ankleW = w * 0.56;
  const ankleLeft = x + w * 0.04;
  const ankleRight = ankleLeft + ankleW;
  const hipY = y + h * 0.2;

  const stitchPath = [
    `M ${fmt(x)} ${fmt(y)}`,
    // Waistline
    `L ${fmt(x + waistW)} ${fmt(y)}`,
    // Crotch drop & curve
    `L ${fmt(x + waistW)} ${fmt(hipY * 0.85 + y * 0.15)}`,
    `Q ${fmt(x + waistW + (crotchTipX - (x + waistW)) * 0.25)} ${fmt(crotchY)} ${fmt(crotchTipX)} ${fmt(crotchY)}`,
    // Inseam taper through knee to ankle
    `Q ${fmt(x + w * 0.78)} ${fmt((crotchY + kneeY) / 2)} ${fmt(ankleRight + w * 0.06)} ${fmt(kneeY)}`,
    `L ${fmt(ankleRight)} ${fmt(hemY)}`,
    // Ankle hem
    `L ${fmt(ankleLeft)} ${fmt(hemY)}`,
    // Outseam back to waist
    `L ${fmt(x)} ${fmt(hipY)}`,
    "Z",
  ].join(" ");

  const ox = x - sideLeft;
  const oy = y - topSeam;
  const cutPath = [
    `M ${fmt(ox)} ${fmt(oy)}`,
    `L ${fmt(x + waistW + sideRight)} ${fmt(oy)}`,
    `L ${fmt(x + waistW + sideRight)} ${fmt(hipY * 0.85 + y * 0.15)}`,
    `Q ${fmt(x + waistW + (crotchTipX - (x + waistW)) * 0.25 + sideRight)} ${fmt(crotchY - topSeam * 0.6)} ${fmt(crotchTipX + sideRight)} ${fmt(crotchY)}`,
    `Q ${fmt(x + w * 0.78 + sideRight)} ${fmt((crotchY + kneeY) / 2)} ${fmt(ankleRight + w * 0.06 + sideRight)} ${fmt(kneeY)}`,
    `L ${fmt(ankleRight + sideRight)} ${fmt(hemY + bottomHem)}`,
    `L ${fmt(ankleLeft - sideLeft)} ${fmt(hemY + bottomHem)}`,
    `L ${fmt(ox)} ${fmt(hipY)}`,
    "Z",
  ].join(" ");

  return {
    silhouette: "bottom",
    stitchPath,
    cutPath,
    notches: [
      tickAt({ x: x + waistW * 0.5, y }, 0, -1),
      tickAt({ x, y: hipY }, -1, 0),
      tickAt({ x: ankleRight + w * 0.06, y: kneeY }, 1, 0),
    ],
    centerLines: [
      { x1: x + waistW * 0.45, y1: y, x2: ankleLeft + ankleW * 0.5, y2: hemY, label: "CREASE" },
    ],
    allowanceLabels: [
      { x: x + waistW * 0.5, y: oy + 10, text: seamText },
      { x: ankleLeft + ankleW * 0.5, y: hemY + bottomHem - 3, text: hemText },
    ],
  };
}

function buildGeometry(
  piece: CalculatedPiece,
  silhouette: ResolvedSilhouette,
  innerX: number,
  innerY: number,
  innerW: number,
  innerH: number,
  padding: number,
  outerW: number,
  outerH: number,
  sideLeft: number,
  sideRight: number,
  topSeam: number,
  bottomHem: number,
): ShapeGeometry {
  const seamText = `SA ${formatCalculatedValue(piece.seamAllowance)} ${piece.unit}`;
  const hemText = `Hem ${formatCalculatedValue(piece.hemAllowance)} ${piece.unit}`;

  switch (silhouette) {
    case "bodice":
      return buildBodiceGeometry(
        innerX,
        innerY,
        innerW,
        innerH,
        sideLeft,
        sideRight,
        topSeam,
        bottomHem,
        piece.pieceType,
        seamText,
        hemText,
      );
    case "sleeve":
      return buildSleeveGeometry(
        innerX,
        innerY,
        innerW,
        innerH,
        sideLeft,
        sideRight,
        topSeam,
        bottomHem,
        seamText,
        hemText,
      );
    case "bottom":
      return buildBottomGeometry(
        innerX,
        innerY,
        innerW,
        innerH,
        sideLeft,
        sideRight,
        topSeam,
        bottomHem,
        seamText,
        hemText,
      );
    case "rectangle":
    default:
      return buildRectangleGeometry(
        innerX,
        innerY,
        innerW,
        innerH,
        padding,
        padding,
        outerW,
        outerH,
        seamText,
        hemText,
        piece.foldRequirement !== "none",
      );
  }
}

/**
 * Generates a deterministic SVG visual guide for a single calculated pattern piece.
 * Proportion-based shapes are guides only; a pattern expert must verify fit on sample fabric.
 */
export function generatePieceSvg(piece: CalculatedPiece, options: SvgOptions = {}): string {
  const padding = options.paddingPx ?? 52;
  const maxW = options.maxWidthPx ?? 420;
  const maxH = options.maxHeightPx ?? 480;
  const showGrid = options.showGrid ?? false;
  const includeDimensions = options.includeDimensions ?? true;
  const showNotches = options.diagramConfig?.showNotches ?? true;
  const showAllowances = options.diagramConfig?.showAllowances ?? true;
  const silhouette = resolveSilhouette(piece.pieceType, options.diagramConfig?.silhouette);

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

  const geometry = buildGeometry(
    piece,
    silhouette,
    innerX,
    innerY,
    innerW,
    innerH,
    padding,
    outerW,
    outerH,
    sideLeft,
    sideRight,
    topSeam,
    bottomHem,
  );

  const grainAngle =
    piece.grainline === "cross" ? 90 : piece.grainline === "bias" ? 45 : 0;
  const grainHalf = Math.max(Math.min(innerW, innerH) * 0.2, 16);

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvasW} ${canvasH}" width="${canvasW}" height="${canvasH}" role="img" aria-label="${title}" data-silhouette="${silhouette}">`,
    `<rect x="0" y="0" width="${canvasW}" height="${canvasH}" fill="#ffffff" />`,
  ];

  if (showGrid) {
    const step = Math.max(Math.round(scale), 16);
    parts.push(`<g data-layer="grid" stroke="#e5e7eb" stroke-width="0.5">`);
    for (let gx = 0; gx <= canvasW; gx += step) {
      parts.push(`<line x1="${gx}" y1="0" x2="${gx}" y2="${canvasH}" />`);
    }
    for (let gy = 0; gy <= canvasH; gy += step) {
      parts.push(`<line x1="0" y1="${gy}" x2="${canvasW}" y2="${gy}" />`);
    }
    parts.push(`</g>`);
  }

  // Outer cut line (dashed, includes seam & hem allowances)
  parts.push(
    `<path data-layer="cut-line" d="${geometry.cutPath}" fill="#f8fafc" stroke="#1e293b" stroke-width="1.5" stroke-dasharray="6 4" />`,
  );

  // Inner net stitching line
  parts.push(
    `<path data-layer="stitch-line" d="${geometry.stitchPath}" fill="none" stroke="#0f172a" stroke-width="1.8" />`,
  );

  // Center/balance construction lines
  if (geometry.centerLines.length > 0) {
    parts.push(`<g data-layer="center-lines" stroke="#64748b" stroke-width="0.9" stroke-dasharray="4 3">`);
    for (const line of geometry.centerLines) {
      parts.push(
        `<line x1="${fmt(line.x1)}" y1="${fmt(line.y1)}" x2="${fmt(line.x2)}" y2="${fmt(line.y2)}" />`,
      );
      if (line.label) {
        parts.push(
          `<text x="${fmt((line.x1 + line.x2) / 2)}" y="${fmt(line.y1 + 14)}" font-family="sans-serif" font-size="8" fill="#475569" stroke="none" text-anchor="middle">${escapeXml(line.label)}</text>`,
        );
      }
    }
    parts.push(`</g>`);
  }

  // Fold line & fold bracket markers along left edge
  if (foldText) {
    const bracketTop = padding + 14;
    const bracketBottom = padding + outerH - 14;
    const bx = padding - 8;
    parts.push(
      `<g data-layer="fold-brackets">`,
      `<line x1="${fmt(padding)}" y1="${fmt(padding)}" x2="${fmt(padding)}" y2="${fmt(padding + outerH)}" stroke="#0284c7" stroke-width="2.5" />`,
      `<polyline points="${fmt(padding)},${fmt(bracketTop)} ${fmt(bx)},${fmt(bracketTop + 6)} ${fmt(bx)},${fmt(bracketBottom - 6)} ${fmt(padding)},${fmt(bracketBottom)}" fill="none" stroke="#0284c7" stroke-width="1.2" />`,
      `<text x="${fmt(padding - 16)}" y="${fmt(padding + outerH / 2)}" font-family="sans-serif" font-size="9.5" fill="#0369a1" text-anchor="middle" transform="rotate(-90 ${fmt(padding - 16)} ${fmt(padding + outerH / 2)})">${escapeXml(foldText)}</text>`,
      `</g>`,
    );
  }

  // Notches
  if (showNotches && geometry.notches.length > 0) {
    parts.push(`<g data-layer="notches" stroke="#b91c1c" stroke-width="1.4">`);
    for (const notch of geometry.notches) {
      parts.push(
        `<line x1="${fmt(notch.x1)}" y1="${fmt(notch.y1)}" x2="${fmt(notch.x2)}" y2="${fmt(notch.y2)}" />`,
      );
    }
    parts.push(`</g>`);
  }

  // Grainline arrow
  parts.push(
    `<g data-layer="grainline" transform="translate(${fmt(cx)} ${fmt(cy + 22)}) rotate(${grainAngle})">`,
    `<line x1="0" y1="${fmt(-grainHalf)}" x2="0" y2="${fmt(grainHalf)}" stroke="#475569" stroke-width="1.2" />`,
    `<polygon points="0,${fmt(-grainHalf - 4)} -3.5,${fmt(-grainHalf + 3)} 3.5,${fmt(-grainHalf + 3)}" fill="#475569" />`,
    `<polygon points="0,${fmt(grainHalf + 4)} -3.5,${fmt(grainHalf - 3)} 3.5,${fmt(grainHalf - 3)}" fill="#475569" />`,
    `</g>`,
  );

  // Center piece labels (auto-fit font size for narrow pieces)
  const labelSize = innerW < 110 ? 10 : 12.5;
  parts.push(
    `<text x="${fmt(cx)}" y="${fmt(cy - 16)}" font-family="sans-serif" font-size="${labelSize}" font-weight="700" fill="#0f172a" text-anchor="middle">${title}</text>`,
  );
  if (titleMl) {
    parts.push(
      `<text x="${fmt(cx)}" y="${fmt(cy - 1)}" font-family="sans-serif" font-size="${Math.max(labelSize - 1, 9)}" fill="#334155" text-anchor="middle">${titleMl}</text>`,
    );
  }
  parts.push(
    `<text x="${fmt(cx)}" y="${fmt(cy + innerH * 0.36)}" font-family="sans-serif" font-size="9.5" fill="#475569" text-anchor="middle">Cut / എണ്ണം: ${piece.cutQuantity} • ${escapeXml(piece.fabricLayer)}</text>`,
  );

  // Seam & hem allowance labels
  if (showAllowances && geometry.allowanceLabels.length > 0) {
    parts.push(`<g data-layer="allowance-labels" font-family="sans-serif" font-size="8.5" fill="#475569">`);
    for (const lbl of geometry.allowanceLabels) {
      const transform = lbl.rotate
        ? ` transform="rotate(${lbl.rotate} ${fmt(lbl.x)} ${fmt(lbl.y)})"`
        : "";
      parts.push(
        `<text x="${fmt(lbl.x)}" y="${fmt(lbl.y)}" text-anchor="middle"${transform}>${escapeXml(lbl.text)}</text>`,
      );
    }
    parts.push(`</g>`);
  }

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
      `<text x="${fmt(padding + outerW / 2)}" y="${fmt(padding - 14)}" font-family="sans-serif" font-size="11" fill="#0f172a" text-anchor="middle">${escapeXml(wLabel)}</text>`,
      `<text x="${fmt(padding + outerW + 16)}" y="${fmt(padding + outerH / 2)}" font-family="sans-serif" font-size="11" fill="#0f172a" text-anchor="middle" transform="rotate(90 ${fmt(padding + outerW + 16)} ${fmt(padding + outerH / 2)})">${escapeXml(lLabel)}</text>`,
    );
  }

  // Visual-guide footer note inside the SVG
  parts.push(
    `<text x="${fmt(canvasW / 2)}" y="${fmt(canvasH - 8)}" font-family="sans-serif" font-size="8" fill="#64748b" text-anchor="middle">Visual guide only — verify fit on sample fabric before production cutting</text>`,
  );

  parts.push(`</svg>`);
  return parts.join("\n");
}
