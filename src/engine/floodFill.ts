import { parseColor, RgbColor } from "./contrast";
import {
  boxesIntersect,
  getElementCenter,
  getRotatedBoundingBox,
  hitTestElement,
  rotatePoint,
} from "./geometry";
import {
  getCachedImage,
  primeCachedImageSource,
  renderScene,
} from "./renderer/canvasRenderer";
import {
  BoardDocument,
  ImageElement,
  Point,
  resolveThemePalette,
  ShapeElement,
} from "./types";
import { generateId, randomSeed } from "./geometry";

export type FloodFillResult =
  | { kind: "create-fill"; element: ImageElement; replaceIds: string[] }
  | { kind: "set-element-fill"; elementId: string; fillColor: string }
  | { kind: "remove-element"; elementId: string }
  | { kind: "escaped" }
  | { kind: "noop" };

interface AlphaMaskEntry {
  w: number;
  h: number;
  alpha: Uint8Array;
}

const fillAlphaCache = new Map<string, AlphaMaskEntry>();

function buildAlphaMaskFromCanvas(canvas: HTMLCanvasElement): AlphaMaskEntry | null {
  const ctx = canvas.getContext("2d");
  if (!ctx || canvas.width <= 0 || canvas.height <= 0) return null;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const total = canvas.width * canvas.height;
  const alpha = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    alpha[i] = imgData[i * 4 + 3];
  }
  return { w: canvas.width, h: canvas.height, alpha };
}

function getAlphaMaskForFill(el: ImageElement): AlphaMaskEntry | null {
  const cached = fillAlphaCache.get(el.src);
  if (cached) return cached;

  const imgSrc = getCachedImage(el.src);
  if (!imgSrc) return null;

  if (typeof HTMLCanvasElement !== "undefined" && imgSrc instanceof HTMLCanvasElement) {
    const entry = buildAlphaMaskFromCanvas(imgSrc);
    if (entry) fillAlphaCache.set(el.src, entry);
    return entry;
  }

  if (imgSrc instanceof HTMLImageElement && imgSrc.complete && imgSrc.naturalWidth > 0) {
    const c = document.createElement("canvas");
    c.width = imgSrc.naturalWidth;
    c.height = imgSrc.naturalHeight;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(imgSrc, 0, 0);
    const entry = buildAlphaMaskFromCanvas(c);
    if (entry) fillAlphaCache.set(el.src, entry);
    return entry;
  }

  return null;
}

/**
 * Pixel-accurate hit test for an MS-Paint flood-fill region image,
 * ignoring transparent bounding-box corners outside the filled shape.
 */
export function hitTestFillPixel(
  el: ImageElement,
  worldPoint: Point,
  padPx = 2
): boolean {
  if (!el.isFillRegion) return true;
  const center = getElementCenter(el);
  const local = el.rotation
    ? rotatePoint(worldPoint, center, -el.rotation)
    : worldPoint;

  if (
    local.x < el.x ||
    local.x > el.x + el.width ||
    local.y < el.y ||
    local.y > el.y + el.height
  ) {
    return false;
  }

  const mask = getAlphaMaskForFill(el);
  if (!mask) return true;

  const cx = Math.floor(((local.x - el.x) / Math.max(1e-3, el.width)) * mask.w);
  const cy = Math.floor(((local.y - el.y) / Math.max(1e-3, el.height)) * mask.h);

  for (let dy = -padPx; dy <= padPx; dy++) {
    const py = cy + dy;
    if (py < 0 || py >= mask.h) continue;
    for (let dx = -padPx; dx <= padPx; dx++) {
      const px = cx + dx;
      if (px < 0 || px >= mask.w) continue;
      if (mask.alpha[py * mask.w + px] > 20) {
        return true;
      }
    }
  }
  return false;
}

function resolveColorRgba(colorStr: string): RgbColor | null {
  const parsed = parseColor(colorStr);
  if (parsed) return parsed;
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 1;
  c.height = 1;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = colorStr;
  ctx.fillRect(0, 0, 1, 1);
  const d = ctx.getImageData(0, 0, 1, 1).data;
  if (d[3] === 0) return null;
  return { r: d[0], g: d[1], b: d[2], a: d[3] / 255 };
}

/**
 * Perform MS-Paint-style contiguous scanline flood fill on the whiteboard scene.
 * Renders all boundary-forming elements without grid lines, floods contiguous
 * pixels within color tolerance, softens 1px anti-aliased fringe edges, and
 * emits a tightly-cropped PNG ImageElement layered behind vector strokes.
 */
export function performFloodFill(
  doc: BoardDocument,
  clickWorld: Point,
  fillColor: string,
  viewportWidth: number,
  viewportHeight: number,
  tolerance = 46
): FloodFillResult {
  const zoom = Math.max(0.1, doc.viewport.zoom);

  // Interactive 3D WebGL solids are tinted directly rather than raster-flooded.
  const topHit = [...doc.elements].reverse().find((el) => {
    if (el.type === "image" && el.isFillRegion) {
      return hitTestFillPixel(el, clickWorld);
    }
    return hitTestElement(el, clickWorld, zoom);
  });

  if (topHit?.type === "model3d") {
    if (topHit.locked) return { kind: "noop" };
    return {
      kind: "set-element-fill",
      elementId: topHit.id,
      fillColor,
    };
  }

  // Transparent bucket fill acts as Paint-style clear/unfill on the clicked region or shape.
  if (fillColor === "transparent") {
    const clickedFill = [...doc.elements]
      .reverse()
      .find(
        (el): el is ImageElement =>
          el.type === "image" &&
          Boolean(el.isFillRegion) &&
          !el.locked &&
          hitTestFillPixel(el, clickWorld)
      );
    if (clickedFill) {
      return { kind: "remove-element", elementId: clickedFill.id };
    }
    const clickedShape = [...doc.elements]
      .reverse()
      .find(
        (el): el is ShapeElement =>
          el.type === "shape" &&
          !el.locked &&
          el.fillColor !== "transparent" &&
          hitTestElement(el, clickWorld, zoom)
      );
    if (clickedShape) {
      return {
        kind: "set-element-fill",
        elementId: clickedShape.id,
        fillColor: "transparent",
      };
    }
    return { kind: "escaped" };
  }

  const targetRgba = resolveColorRgba(fillColor);
  if (!targetRgba) return { kind: "noop" };

  // Compute world capture bounds: visible viewport + nearby overlapping vector elements
  const vpLeft = -doc.viewport.x / zoom;
  const vpTop = -doc.viewport.y / zoom;
  const vpW = Math.max(200, viewportWidth / zoom);
  const vpH = Math.max(200, viewportHeight / zoom);
  const pad = Math.max(160, Math.min(400, Math.max(vpW, vpH) * 0.25));

  let minX = Math.min(vpLeft - pad, clickWorld.x - 240);
  let minY = Math.min(vpTop - pad, clickWorld.y - 240);
  let maxX = Math.max(vpLeft + vpW + pad, clickWorld.x + 240);
  let maxY = Math.max(vpTop + vpH + pad, clickWorld.y + 240);

  const visibleExpanded = {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
    minX,
    minY,
    maxX,
    maxY,
  };

  for (const el of doc.elements) {
    if (el.type === "image" && el.isPdfPage) continue;
    const b = getRotatedBoundingBox(el);
    if (b.width > 2400 || b.height > 2000) continue;
    if (boxesIntersect(b, visibleExpanded)) {
      minX = Math.min(minX, b.minX - 24);
      minY = Math.min(minY, b.minY - 24);
      maxX = Math.max(maxX, b.maxX + 24);
      maxY = Math.max(maxY, b.maxY + 24);
    }
  }

  // Clamp capture span around clickWorld so memory and scanline latency stay bounded (< 2.2M px)
  const maxSpanW = Math.max(2600, vpW * 1.6);
  const maxSpanH = Math.max(2000, vpH * 1.6);
  if (maxX - minX > maxSpanW) {
    minX = clickWorld.x - maxSpanW / 2;
    maxX = clickWorld.x + maxSpanW / 2;
  }
  if (maxY - minY > maxSpanH) {
    minY = clickWorld.y - maxSpanH / 2;
    maxY = clickWorld.y + maxSpanH / 2;
  }

  const worldW = Math.max(100, maxX - minX);
  const worldH = Math.max(100, maxY - minY);
  const maxBufW = 1600;
  const maxBufH = 1200;
  const desiredScale = Math.min(2, Math.max(0.75, zoom));
  const scale = Math.min(desiredScale, maxBufW / worldW, maxBufH / worldH);

  const bufW = Math.max(16, Math.round(worldW * scale));
  const bufH = Math.max(16, Math.round(worldH * scale));

  const bufCanvas = document.createElement("canvas");
  bufCanvas.width = bufW;
  bufCanvas.height = bufH;
  const bufCtx = bufCanvas.getContext("2d", { willReadFrequently: true });
  if (!bufCtx) return { kind: "noop" };

  // Render scene cleanly without grid lines so grid never subdivides filled regions
  const cleanDoc: BoardDocument = {
    ...doc,
    settings: {
      ...doc.settings,
      gridStyle: "none",
      snapToGrid: false,
    },
  };
  renderScene(bufCtx, {
    width: worldW,
    height: worldH,
    viewport: { x: -minX * scale, y: -minY * scale, zoom: scale },
    doc: cleanDoc,
    forExport: true,
  });

  const sx = Math.floor((clickWorld.x - minX) * scale);
  const sy = Math.floor((clickWorld.y - minY) * scale);
  if (sx < 0 || sx >= bufW || sy < 0 || sy >= bufH) {
    return { kind: "escaped" };
  }

  const srcData = bufCtx.getImageData(0, 0, bufW, bufH).data;
  const seedOff = (sy * bufW + sx) * 4;
  const sr = srcData[seedOff];
  const sg = srcData[seedOff + 1];
  const sb = srcData[seedOff + 2];

  // Composite expected target fill over palette background to detect redundant same-color clicks
  const palette = resolveThemePalette(doc.settings);
  const bgRgb = resolveColorRgba(palette.background) ?? { r: 255, g: 255, b: 255, a: 1 };
  const previewCompR = targetRgba.r * targetRgba.a + bgRgb.r * (1 - targetRgba.a);
  const previewCompG = targetRgba.g * targetRgba.a + bgRgb.g * (1 - targetRgba.a);
  const previewCompB = targetRgba.b * targetRgba.a + bgRgb.b * (1 - targetRgba.a);
  const alreadyFilledSq =
    (sr - previewCompR) ** 2 + (sg - previewCompG) ** 2 + (sb - previewCompB) ** 2;

  // Iterative scanline flood fill
  const tolSq = tolerance * tolerance;
  const visited = new Uint8Array(bufW * bufH);
  const stack = new Int32Array(bufW * bufH * 2);
  let sp = 0;

  const matchesSeed = (pixelIdx: number): boolean => {
    const off = pixelIdx * 4;
    const dr = srcData[off] - sr;
    const dg = srcData[off + 1] - sg;
    const db = srcData[off + 2] - sb;
    return dr * dr + dg * dg + db * db <= tolSq;
  };

  stack[sp++] = sx;
  stack[sp++] = sy;

  let minPx = sx;
  let maxPx = sx;
  let minPy = sy;
  let maxPy = sy;
  let filledCount = 0;
  let touchedEdge = false;

  while (sp > 0) {
    const y = stack[--sp];
    const x = stack[--sp];

    let lx = x;
    while (lx > 0 && visited[y * bufW + lx - 1] === 0 && matchesSeed(y * bufW + lx - 1)) {
      lx--;
    }
    let rx = x;
    while (rx < bufW - 1 && visited[y * bufW + rx + 1] === 0 && matchesSeed(y * bufW + rx + 1)) {
      rx++;
    }

    if (lx === 0 || rx === bufW - 1 || y === 0 || y === bufH - 1) {
      touchedEdge = true;
      break;
    }

    let inAbove = false;
    let inBelow = false;
    const rowOff = y * bufW;

    for (let px = lx; px <= rx; px++) {
      const idx = rowOff + px;
      if (visited[idx] === 1) continue;
      visited[idx] = 1;
      filledCount++;
      if (px < minPx) minPx = px;
      if (px > maxPx) maxPx = px;
      if (y < minPy) minPy = y;
      if (y > maxPy) maxPy = y;

      if (y > 0) {
        const upIdx = idx - bufW;
        const upMatch = visited[upIdx] === 0 && matchesSeed(upIdx);
        if (upMatch && !inAbove) {
          stack[sp++] = px;
          stack[sp++] = y - 1;
          inAbove = true;
        } else if (!upMatch) {
          inAbove = false;
        }
      }

      if (y < bufH - 1) {
        const dnIdx = idx + bufW;
        const dnMatch = visited[dnIdx] === 0 && matchesSeed(dnIdx);
        if (dnMatch && !inBelow) {
          stack[sp++] = px;
          stack[sp++] = y + 1;
          inBelow = true;
        } else if (!dnMatch) {
          inBelow = false;
        }
      }
    }
  }

  // Fallback for dashed/dotted 2D shapes or shapes extending beyond the buffer
  if (touchedEdge || filledCount < 4) {
    const hitShape = [...doc.elements]
      .reverse()
      .find(
        (el): el is ShapeElement =>
          el.type === "shape" && !el.locked && hitTestElement(el, clickWorld, zoom)
      );
    if (hitShape) {
      return {
        kind: "set-element-fill",
        elementId: hitShape.id,
        fillColor,
      };
    }
    return { kind: "escaped" };
  }

  if (alreadyFilledSq < 16 && targetRgba.a > 0.96) {
    return { kind: "noop" };
  }

  // If clicking directly inside a pre-filled 2D ShapeElement covering virtually the entire interior
  // (i.e. not split by an intersecting stroke/shape), updating its fillColor directly keeps it editable.
  const enclosingFilledShape = [...doc.elements]
    .reverse()
    .find(
      (el): el is ShapeElement =>
        el.type === "shape" &&
        !el.locked &&
        el.fillColor !== "transparent" &&
        hitTestElement(el, clickWorld, zoom)
    );
  if (enclosingFilledShape) {
    const sbBox = getRotatedBoundingBox(enclosingFilledShape);
    const fillWorldW = (maxPx - minPx + 1) / scale;
    const fillWorldH = (maxPy - minPy + 1) / scale;
    if (
      fillWorldW >= sbBox.width * 0.82 &&
      fillWorldH >= sbBox.height * 0.82
    ) {
      return {
        kind: "set-element-fill",
        elementId: enclosingFilledShape.id,
        fillColor,
      };
    }
  }

  // Extract tight bounding crop + 1px anti-aliased edge fringe so vector borders show zero white halo
  const bx0 = Math.max(0, minPx - 1);
  const by0 = Math.max(0, minPy - 1);
  const bx1 = Math.min(bufW - 1, maxPx + 1);
  const by1 = Math.min(bufH - 1, maxPy + 1);
  const outW = bx1 - bx0 + 1;
  const outH = by1 - by0 + 1;

  const outCanvas = document.createElement("canvas");
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext("2d");
  if (!outCtx) return { kind: "noop" };

  const outImg = outCtx.createImageData(outW, outH);
  const outData = outImg.data;
  const fillR = Math.round(targetRgba.r);
  const fillG = Math.round(targetRgba.g);
  const fillB = Math.round(targetRgba.b);
  const fillA = Math.round(targetRgba.a * 255);

  const alphaMask = new Uint8Array(outW * outH);

  for (let py = by0; py <= by1; py++) {
    const oy = py - by0;
    for (let px = bx0; px <= bx1; px++) {
      const ox = px - bx0;
      const idx = py * bufW + px;
      const outIdx = oy * outW + ox;
      const o4 = outIdx * 4;

      if (visited[idx] === 1) {
        outData[o4] = fillR;
        outData[o4 + 1] = fillG;
        outData[o4 + 2] = fillB;
        outData[o4 + 3] = fillA;
        alphaMask[outIdx] = fillA;
      } else {
        const hasFilledNeighbor =
          (px > 0 && visited[idx - 1] === 1) ||
          (px < bufW - 1 && visited[idx + 1] === 1) ||
          (py > 0 && visited[idx - bufW] === 1) ||
          (py < bufH - 1 && visited[idx + bufW] === 1);
        if (hasFilledNeighbor) {
          const s4 = idx * 4;
          const dist = Math.hypot(
            srcData[s4] - sr,
            srcData[s4 + 1] - sg,
            srcData[s4 + 2] - sb
          );
          const edgeFactor = Math.max(
            0.35,
            Math.min(0.92, 1 - Math.max(0, dist - tolerance) / 260)
          );
          const a = Math.round(fillA * edgeFactor);
          outData[o4] = fillR;
          outData[o4 + 1] = fillG;
          outData[o4 + 2] = fillB;
          outData[o4 + 3] = a;
          alphaMask[outIdx] = a;
        }
      }
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  const src = outCanvas.toDataURL("image/png");
  primeCachedImageSource(src, outCanvas);
  fillAlphaCache.set(src, { w: outW, h: outH, alpha: alphaMask });

  const outWorldX = minX + bx0 / scale;
  const outWorldY = minY + by0 / scale;
  const outWorldW = outW / scale;
  const outWorldH = outH / scale;

  // Detect any superseded previous fill region that was completely re-filled (undivided re-color)
  const replaceIds: string[] = [];
  for (const el of doc.elements) {
    if (
      el.type === "image" &&
      el.isFillRegion &&
      !el.locked &&
      hitTestFillPixel(el, clickWorld, 1)
    ) {
      const sameArea =
        Math.abs(el.width - outWorldW) <= Math.max(6, el.width * 0.08) &&
        Math.abs(el.height - outWorldH) <= Math.max(6, el.height * 0.08) &&
        Math.abs(el.x - outWorldX) <= Math.max(6, el.width * 0.08) &&
        Math.abs(el.y - outWorldY) <= Math.max(6, el.height * 0.08);
      if (sameArea) {
        replaceIds.push(el.id);
      }
    }
  }

  const now = Date.now();
  const fillEl: ImageElement = {
    id: generateId(),
    type: "image",
    x: outWorldX,
    y: outWorldY,
    width: outWorldW,
    height: outWorldH,
    rotation: 0,
    strokeColor: fillColor,
    fillColor,
    strokeWidth: 1,
    opacity: 1,
    renderStyle: "precision",
    locked: false,
    seed: randomSeed(),
    createdAt: now,
    updatedAt: now,
    src,
    naturalWidth: outW,
    naturalHeight: outH,
    isFillRegion: true,
  };

  return {
    kind: "create-fill",
    element: fillEl,
    replaceIds,
  };
}
