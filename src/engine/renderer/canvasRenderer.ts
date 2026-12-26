import {
  BoardDocument,
  BoardElement,
  ImageElement,
  LatexElement,
  Model3DElement,
  resolveThemePalette,
  TextElement,
  Viewport,
} from "../types";
import { boxesIntersect, getRotatedBoundingBox } from "../geometry";
import { renderModel3DWithThree } from "../math3d/threeRenderer";
import { renderBackground } from "./background";
import { renderLineElement, renderShapeElement } from "./shapeRenderer";
import { renderStrokeElement } from "./strokeRenderer";

const imageCache = new Map<string, HTMLImageElement>();

export function getCachedImage(
  src: string,
  onLoad?: () => void
): HTMLImageElement | null {
  const existing = imageCache.get(src);
  if (existing) {
    return existing.complete && existing.naturalWidth > 0 ? existing : null;
  }
  if (typeof Image === "undefined") return null;
  const img = new Image();
  img.onload = () => {
    onLoad?.();
  };
  img.src = src;
  imageCache.set(src, img);
  return null;
}

function getFontString(el: TextElement): string {
  const familyMap: Record<TextElement["fontFamily"], string> = {
    sans: "Inter, system-ui, sans-serif",
    hand: "var(--font-caveat), 'Caveat', cursive",
    mono: "var(--font-jetbrains), 'JetBrains Mono', monospace",
    serif: "Georgia, 'Times New Roman', serif",
  };
  return `${el.fontSize}px ${familyMap[el.fontFamily]}`;
}

export function renderTextElement(
  ctx: CanvasRenderingContext2D,
  el: TextElement
): void {
  ctx.save();
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  if (el.rotation) {
    ctx.translate(cx, cy);
    ctx.rotate(el.rotation);
    ctx.translate(-cx, -cy);
  }
  ctx.globalAlpha = el.opacity;
  ctx.fillStyle = el.strokeColor;
  ctx.font = getFontString(el);
  ctx.textBaseline = "top";
  ctx.textAlign = el.textAlign;

  const lines = el.text.split("\n");
  const lineHeight = el.fontSize * 1.32;
  const anchorX =
    el.textAlign === "center"
      ? el.x + el.width / 2
      : el.textAlign === "right"
        ? el.x + el.width
        : el.x;

  lines.forEach((line, idx) => {
    ctx.fillText(line, anchorX, el.y + idx * lineHeight);
  });

  ctx.restore();
}

export function renderImageElement(
  ctx: CanvasRenderingContext2D,
  el: ImageElement,
  onAsyncLoad?: () => void
): void {
  const img = getCachedImage(el.src, onAsyncLoad);
  ctx.save();
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  if (el.rotation) {
    ctx.translate(cx, cy);
    ctx.rotate(el.rotation);
    ctx.translate(-cx, -cy);
  }
  ctx.globalAlpha = el.opacity;
  if (img) {
    ctx.drawImage(img, el.x, el.y, el.width, el.height);
  } else {
    ctx.fillStyle = "rgba(148, 163, 184, 0.15)";
    ctx.fillRect(el.x, el.y, el.width, el.height);
  }
  if (el.isPdfPage) {
    ctx.strokeStyle = "rgba(100, 116, 139, 0.25)";
    ctx.lineWidth = 1;
    ctx.strokeRect(el.x, el.y, el.width, el.height);
  }
  ctx.restore();
}

export function renderLatexToCanvas(
  ctx: CanvasRenderingContext2D,
  el: LatexElement
): void {
  ctx.save();
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  if (el.rotation) {
    ctx.translate(cx, cy);
    ctx.rotate(el.rotation);
    ctx.translate(-cx, -cy);
  }
  ctx.globalAlpha = el.opacity;
  if (el.fillColor && el.fillColor !== "transparent") {
    ctx.fillStyle = el.fillColor;
    ctx.beginPath();
    ctx.roundRect(el.x, el.y, el.width, el.height, 8);
    ctx.fill();
  }
  ctx.fillStyle = el.strokeColor;
  ctx.font = `italic ${el.fontSize}px Georgia, serif`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillText(el.expression.replace(/\\\\/g, "  |  "), cx, cy);
  ctx.restore();
}

export interface RenderSceneOptions {
  width: number;
  height: number;
  viewport: Viewport;
  doc: BoardDocument;
  previewElement?: BoardElement | null;
  editingElementId?: string | null;
  onImageLoad?: () => void;
  /** When exporting, render latex directly onto canvas */
  forExport?: boolean;
}

export function renderScene(
  ctx: CanvasRenderingContext2D,
  options: RenderSceneOptions
): void {
  const {
    width,
    height,
    viewport,
    doc,
    previewElement,
    editingElementId,
    onImageLoad,
    forExport = false,
  } = options;

  const palette = resolveThemePalette(doc.settings);

  renderBackground(ctx, width, height, viewport, doc.settings);

  const visibleWorldBox = {
    minX: -viewport.x / viewport.zoom - 120,
    minY: -viewport.y / viewport.zoom - 120,
    maxX: (width - viewport.x) / viewport.zoom + 120,
    maxY: (height - viewport.y) / viewport.zoom + 120,
    x: 0,
    y: 0,
    width: 0,
    height: 0,
  };

  ctx.save();
  ctx.translate(viewport.x, viewport.y);
  ctx.scale(viewport.zoom, viewport.zoom);

  const allElements = previewElement
    ? [...doc.elements, previewElement]
    : doc.elements;

  // Render Images / PDF pages first so ink/annotations sit on top
  for (const el of allElements) {
    if (el.type !== "image") continue;
    if (!boxesIntersect(getRotatedBoundingBox(el), visibleWorldBox)) continue;
    renderImageElement(ctx, el, onImageLoad);
  }

  // Render all vector shapes, lines, strokes, text
  for (const el of allElements) {
    if (el.type === "image") continue;
    if (el.id === editingElementId) continue;
    if (!boxesIntersect(getRotatedBoundingBox(el), visibleWorldBox)) continue;

    switch (el.type) {
      case "stroke":
        renderStrokeElement(ctx, el);
        break;
      case "shape":
        renderShapeElement(ctx, el);
        break;
      case "line":
        renderLineElement(ctx, el);
        break;
      case "text":
        renderTextElement(ctx, el);
        break;
      case "latex":
        if (forExport) {
          renderLatexToCanvas(ctx, el);
        }
        break;
      case "model3d": {
        renderModel3DWithThree(
          ctx,
          el as Model3DElement,
          palette.isDark,
          palette.background
        );
        break;
      }
    }
  }

  ctx.restore();
}

export function renderPreviewElement(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  viewport: Viewport,
  previewElement: BoardElement | null
): void {
  ctx.clearRect(0, 0, width, height);
  if (!previewElement) return;
  ctx.save();
  ctx.translate(viewport.x, viewport.y);
  ctx.scale(viewport.zoom, viewport.zoom);
  switch (previewElement.type) {
    case "stroke":
      renderStrokeElement(ctx, previewElement);
      break;
    case "shape":
      renderShapeElement(ctx, previewElement);
      break;
    case "line":
      renderLineElement(ctx, previewElement);
      break;
  }
  ctx.restore();
}
