import katex from "katex";
import { getRotatedBoundingBox } from "./geometry";
import { renderScene } from "./renderer/canvasRenderer";
import {
  BoardDocument,
  BoardElement,
  LineElement,
  Model3DElement,
  resolveThemePalette,
  ShapeElement,
  StrokeDash,
  StrokeElement,
  TextElement,
  Viewport,
} from "./types";

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportBoardAsJson(doc: BoardDocument): void {
  const payload = JSON.stringify(doc, null, 2);
  const blob = new Blob([payload], { type: "application/json" });
  const safeName = doc.title.replace(/[^a-z0-9-_]+/gi, "_") || "mathboard";
  downloadBlob(blob, `${safeName}.axiomboard.json`);
}

function getContentBounds(elements: BoardElement[]) {
  if (elements.length === 0) {
    return { minX: 0, minY: 0, maxX: 1280, maxY: 720, width: 1280, height: 720 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of elements) {
    const b = getRotatedBoundingBox(el);
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
    maxX = Math.max(maxX, b.maxX);
    maxY = Math.max(maxY, b.maxY);
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(200, maxX - minX),
    height: Math.max(200, maxY - minY),
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function strokeDashAttr(dash: StrokeDash, sw: number): string {
  if (dash === "dashed") return `stroke-dasharray="${sw * 3.5} ${sw * 2.5}"`;
  if (dash === "dotted") return `stroke-dasharray="${sw} ${sw * 2}"`;
  return "";
}

function wrapRotation(el: BoardElement, inner: string): string {
  if (!el.rotation) return inner;
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  const deg = (el.rotation * 180) / Math.PI;
  return `<g transform="rotate(${deg.toFixed(2)} ${cx.toFixed(2)} ${cy.toFixed(2)})">${inner}</g>`;
}

function buildSvgCenterlinePath(el: StrokeElement): string {
  const pts = el.points;
  if (pts.length === 0) return "";
  const first = pts[0];
  const x0 = (el.x + first.x).toFixed(2);
  const y0 = (el.y + first.y).toFixed(2);
  if (pts.length === 1) return `M ${x0} ${y0}`;

  if (pts.length === 2) {
    const x1 = (el.x + pts[1].x).toFixed(2);
    const y1 = (el.y + pts[1].y).toFixed(2);
    return `M ${x0} ${y0} L ${x1} ${y1}`;
  }

  const parts: string[] = [`M ${x0} ${y0}`];
  for (let i = 1; i < pts.length - 1; i++) {
    const curr = pts[i];
    const next = pts[i + 1];
    const cx = el.x + curr.x;
    const cy = el.y + curr.y;
    const mx = (cx + el.x + next.x) * 0.5;
    const my = (cy + el.y + next.y) * 0.5;
    parts.push(`Q ${cx.toFixed(2)} ${cy.toFixed(2)} ${mx.toFixed(2)} ${my.toFixed(2)}`);
  }
  const last = pts[pts.length - 1];
  parts.push(`L ${(el.x + last.x).toFixed(2)} ${(el.y + last.y).toFixed(2)}`);
  return parts.join(" ");
}

function renderStrokeSvg(el: StrokeElement): string {
  if (el.points.length === 0) return "";
  const baseWidth = el.isHighlighter ? el.strokeWidth * 4.5 : el.strokeWidth * 1.8;
  const opacity = el.isHighlighter
    ? Math.min(0.4, el.opacity * 0.42)
    : el.opacity;
  const color = escapeXml(el.strokeColor);

  if (el.points.length === 1) {
    const cx = (el.x + el.points[0].x).toFixed(2);
    const cy = (el.y + el.points[0].y).toFixed(2);
    return wrapRotation(
      el,
      `<circle cx="${cx}" cy="${cy}" r="${(baseWidth * 0.5).toFixed(2)}" fill="${color}" opacity="${opacity}" />`
    );
  }

  const d = buildSvgCenterlinePath(el);
  if (!d) return "";
  return wrapRotation(
    el,
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${baseWidth.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}" />`
  );
}

function renderShapeSvg(el: ShapeElement): string {
  const { x, y, width: w, height: h } = el;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const fill =
    el.fillColor && el.fillColor !== "transparent"
      ? escapeXml(el.fillColor)
      : "none";
  const stroke = escapeXml(el.strokeColor);
  const dash = strokeDashAttr(el.strokeDash, el.strokeWidth);
  const common = `fill="${fill}" stroke="${stroke}" stroke-width="${el.strokeWidth}" stroke-linejoin="round" stroke-linecap="round" opacity="${el.opacity}" ${dash}`;

  const poly = (pts: [number, number][]) =>
    `<polygon points="${pts.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(" ")}" ${common} />`;

  let body = "";
  switch (el.shapeKind) {
    case "circle":
    case "sphere": {
      const r = Math.min(Math.abs(w), Math.abs(h)) / 2;
      body = `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" ${common} />`;
      break;
    }
    case "ellipse": {
      body = `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${Math.abs(w / 2).toFixed(1)}" ry="${Math.abs(h / 2).toFixed(1)}" ${common} />`;
      break;
    }
    case "square": {
      const side = Math.min(Math.abs(w), Math.abs(h));
      body = `<rect x="${(cx - side / 2).toFixed(1)}" y="${(cy - side / 2).toFixed(1)}" width="${side.toFixed(1)}" height="${side.toFixed(1)}" ${common} />`;
      break;
    }
    case "diamond":
      body = poly([
        [cx, y],
        [x + w, cy],
        [cx, y + h],
        [x, cy],
      ]);
      break;
    case "triangle":
      body = poly([
        [x + w * 0.34, y],
        [x + w, y + h],
        [x, y + h],
      ]);
      break;
    case "isosceles-triangle":
      body = poly([
        [cx, y],
        [x + w, y + h],
        [x, y + h],
      ]);
      break;
    case "equilateral-triangle": {
      const side = Math.min(w, (h * 2) / Math.sqrt(3));
      const triH = (side * Math.sqrt(3)) / 2;
      const topY = y + (h - triH) / 2;
      body = poly([
        [cx, topY],
        [cx + side / 2, topY + triH],
        [cx - side / 2, topY + triH],
      ]);
      break;
    }
    case "right-triangle":
      body = poly([
        [x, y],
        [x + w, y + h],
        [x, y + h],
      ]);
      break;
    case "parallelogram": {
      const skew = w * 0.22;
      body = poly([
        [x + skew, y],
        [x + w, y],
        [x + w - skew, y + h],
        [x, y + h],
      ]);
      break;
    }
    case "trapezoid": {
      const inset = w * 0.2;
      body = poly([
        [x + inset, y],
        [x + w - inset, y],
        [x + w, y + h],
        [x, y + h],
      ]);
      break;
    }
    case "hexagon": {
      const rx = w / Math.sqrt(3);
      const ry = h / 2;
      const pts: [number, number][] = [];
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
      }
      body = poly(pts);
      break;
    }
    default:
      body = `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" ${common} />`;
      break;
  }
  return wrapRotation(el, body);
}

function renderLineSvg(el: LineElement): string {
  const [p0, p1] = el.points;
  const x1 = el.x + p0.x;
  const y1 = el.y + p0.y;
  const x2 = el.x + p1.x;
  const y2 = el.y + p1.y;
  const stroke = escapeXml(el.strokeColor);
  const dash = strokeDashAttr(el.strokeDash, el.strokeWidth);

  let geom = "";
  if (el.curveControl) {
    const cx = el.x + el.curveControl.x;
    const cy = el.y + el.curveControl.y;
    geom = `<path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="${el.strokeWidth}" stroke-linecap="round" opacity="${el.opacity}" ${dash} />`;
  } else {
    geom = `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${stroke}" stroke-width="${el.strokeWidth}" stroke-linecap="round" opacity="${el.opacity}" ${dash} />`;
  }

  const markerSvg = (tipX: number, tipY: number, fromX: number, fromY: number, m: "none" | "arrow" | "dot") => {
    if (m === "none") return "";
    if (m === "dot") {
      return `<circle cx="${tipX.toFixed(1)}" cy="${tipY.toFixed(1)}" r="${Math.max(3.5, el.strokeWidth * 1.6).toFixed(1)}" fill="${stroke}" opacity="${el.opacity}" />`;
    }
    const ang = Math.atan2(tipY - fromY, tipX - fromX);
    const len = Math.max(10, el.strokeWidth * 4);
    const sp = Math.PI / 6.5;
    const ax = tipX - len * Math.cos(ang - sp);
    const ay = tipY - len * Math.sin(ang - sp);
    const bx = tipX - len * Math.cos(ang + sp);
    const by = tipY - len * Math.sin(ang + sp);
    return `<path d="M ${ax.toFixed(1)} ${ay.toFixed(1)} L ${tipX.toFixed(1)} ${tipY.toFixed(1)} L ${bx.toFixed(1)} ${by.toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="${el.strokeWidth}" stroke-linecap="round" stroke-linejoin="round" opacity="${el.opacity}" />`;
  };

  return wrapRotation(
    el,
    geom +
      markerSvg(x1, y1, x2, y2, el.startMarker) +
      markerSvg(x2, y2, x1, y1, el.endMarker)
  );
}

function renderTextSvg(el: TextElement): string {
  const family =
    el.fontFamily === "mono"
      ? "monospace"
      : el.fontFamily === "serif"
        ? "Georgia, serif"
        : el.fontFamily === "hand"
          ? "cursive"
          : "Inter, system-ui, sans-serif";
  const padX = 8;
  const padY = 6;
  const anchor =
    el.textAlign === "center"
      ? "middle"
      : el.textAlign === "right"
        ? "end"
        : "start";
  const anchorX =
    el.textAlign === "center"
      ? el.x + el.width / 2
      : el.textAlign === "right"
        ? el.x + el.width - padX
        : el.x + padX;
  const lineH = el.fontSize * 1.32;
  const lines = el.text
    .split("\n")
    .map(
      (line, i) =>
        `<tspan x="${anchorX.toFixed(1)}" y="${(el.y + padY + el.fontSize + i * lineH).toFixed(1)}">${escapeXml(line)}</tspan>`
    )
    .join("");
  const bgRect =
    el.fillColor && el.fillColor !== "transparent"
      ? `<rect x="${el.x.toFixed(1)}" y="${el.y.toFixed(1)}" width="${el.width.toFixed(1)}" height="${el.height.toFixed(1)}" rx="8" fill="${escapeXml(el.fillColor)}" opacity="${el.opacity}" />`
      : "";
  return wrapRotation(
    el,
    `${bgRect}<text fill="${escapeXml(el.strokeColor)}" font-size="${el.fontSize}" font-family="${family}" text-anchor="${anchor}" opacity="${el.opacity}">${lines}</text>`
  );
}

export function renderRegionToDataUrl(
  doc: BoardDocument,
  bounds: { x: number; y: number; width: number; height: number },
  scale = 2,
  mimeType: "image/png" | "image/webp" = "image/png",
  quality?: number
): string {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(bounds.width * scale));
  canvas.height = Math.max(1, Math.floor(bounds.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  const exportViewport: Viewport = {
    x: -bounds.x,
    y: -bounds.y,
    zoom: 1,
  };

  renderScene(ctx, {
    width: bounds.width,
    height: bounds.height,
    viewport: exportViewport,
    doc,
    forExport: true,
  });

  return canvas.toDataURL(mimeType, quality);
}

export async function exportBoardAsPng(doc: BoardDocument): Promise<void> {
  const bounds = getContentBounds(doc.elements);
  const pad = 48;
  const dataUrl = renderRegionToDataUrl(
    doc,
    {
      x: bounds.minX - pad,
      y: bounds.minY - pad,
      width: bounds.width + pad * 2,
      height: bounds.height + pad * 2,
    },
    2
  );
  if (!dataUrl) return;
  const a = document.createElement("a");
  a.href = dataUrl;
  const safeName = doc.title.replace(/[^a-z0-9-_]+/gi, "_") || "mathboard";
  a.download = `${safeName}.png`;
  a.click();
}

export async function exportBoardAsPdf(doc: BoardDocument): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const safeName = doc.title.replace(/[^a-z0-9-_]+/gi, "_") || "mathboard";
  const pages =
    doc.pages && doc.pages.length > 0
      ? doc.pages
      : [
          {
            id: "page-1",
            title: doc.title,
            elements: doc.elements,
            viewport: doc.viewport,
          },
        ];

  let pdf: InstanceType<typeof jsPDF> | null = null;

  for (let idx = 0; idx < pages.length; idx++) {
    const page = pages[idx];
    const bounds = getContentBounds(page.elements);
    const pad = 40;
    const w = bounds.width + pad * 2;
    const h = bounds.height + pad * 2;
    const orientation = w >= h ? "landscape" : "portrait";

    if (!pdf) {
      pdf = new jsPDF({ orientation, unit: "px", format: [w, h] });
    } else {
      pdf.addPage([w, h], orientation);
    }

    const pageDoc: BoardDocument = {
      ...doc,
      elements: page.elements,
      viewport: page.viewport,
    };
    const imgData = renderRegionToDataUrl(
      pageDoc,
      { x: bounds.minX - pad, y: bounds.minY - pad, width: w, height: h },
      2
    );
    if (imgData) {
      pdf.addImage(imgData, "PNG", 0, 0, w, h);
    }
  }

  pdf?.save(`${safeName}.pdf`);
}

export async function exportBoardAsSvg(doc: BoardDocument): Promise<void> {
  const bounds = getContentBounds(doc.elements);
  const pad = 40;
  const vx = bounds.minX - pad;
  const vy = bounds.minY - pad;
  const vw = bounds.width + pad * 2;
  const vh = bounds.height + pad * 2;
  const palette = resolveThemePalette(doc.settings);

  const svgLayers: string[] = [];

  for (const el of doc.elements) {
    if (el.type === "image") {
      svgLayers.push(
        wrapRotation(
          el,
          `<image href="${escapeXml(el.src)}" x="${el.x.toFixed(1)}" y="${el.y.toFixed(1)}" width="${el.width.toFixed(1)}" height="${el.height.toFixed(1)}" opacity="${el.opacity}" preserveAspectRatio="none" />`
        )
      );
    } else if (el.type === "stroke") {
      svgLayers.push(renderStrokeSvg(el));
    } else if (el.type === "shape") {
      svgLayers.push(renderShapeSvg(el));
    } else if (el.type === "line") {
      svgLayers.push(renderLineSvg(el));
    } else if (el.type === "text") {
      svgLayers.push(renderTextSvg(el));
    } else if (el.type === "latex") {
      const katexHtml = katex.renderToString(el.expression || "", {
        displayMode: el.displayMode,
        throwOnError: false,
        strict: false,
      });
      svgLayers.push(
        wrapRotation(
          el,
          `<foreignObject x="${el.x.toFixed(1)}" y="${el.y.toFixed(1)}" width="${el.width.toFixed(1)}" height="${el.height.toFixed(1)}"><div xmlns="http://www.w3.org/1999/xhtml" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:${escapeXml(el.strokeColor)};font-size:${el.fontSize}px;">${katexHtml}</div></foreignObject>`
        )
      );
    } else if (el.type === "model3d") {
      const mEl = el as Model3DElement;
      const singleDoc: BoardDocument = {
        ...doc,
        settings: { ...doc.settings, gridStyle: "none" },
        elements: [mEl],
      };
      const modelUrl = renderRegionToDataUrl(
        singleDoc,
        { x: mEl.x, y: mEl.y, width: mEl.width, height: mEl.height },
        2
      );
      if (modelUrl) {
        svgLayers.push(
          `<image href="${modelUrl}" x="${mEl.x.toFixed(1)}" y="${mEl.y.toFixed(1)}" width="${mEl.width.toFixed(1)}" height="${mEl.height.toFixed(1)}" />`
        );
      }
    }
  }

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${vw.toFixed(0)}" height="${vh.toFixed(0)}" viewBox="${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}">
  <rect x="${vx.toFixed(1)}" y="${vy.toFixed(1)}" width="${vw.toFixed(1)}" height="${vh.toFixed(1)}" fill="${escapeXml(palette.background)}" />
  ${svgLayers.filter(Boolean).join("\n  ")}
</svg>`;

  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const safeName = doc.title.replace(/[^a-z0-9-_]+/gi, "_") || "mathboard";
  downloadBlob(blob, `${safeName}.svg`);
}
