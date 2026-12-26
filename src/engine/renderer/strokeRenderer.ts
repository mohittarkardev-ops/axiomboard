import getStroke from "perfect-freehand";
import { StrokeElement } from "../types";

interface CachedStrokePath {
  key: string;
  path: Path2D;
}

const strokePathCache = new WeakMap<StrokeElement, CachedStrokePath>();

export function getSvgPathFromStroke(stroke: number[][]): string {
  if (!stroke.length) return "";
  const d = stroke.reduce(
    (acc, [x0, y0], i, arr) => {
      const [x1, y1] = arr[(i + 1) % arr.length];
      acc.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      return acc;
    },
    ["M", ...stroke[0], "Q"]
  );
  d.push("Z");
  return d.join(" ");
}

function getOrBuildLocalStrokePath(el: StrokeElement): Path2D | null {
  const pts = el.points;
  const last = pts[pts.length - 1];
  const key = `${pts.length}|${el.strokeWidth}|${el.isHighlighter ? 1 : 0}|${el.width.toFixed(1)}|${el.height.toFixed(1)}|${last ? `${last.x.toFixed(1)},${last.y.toFixed(1)}` : ""}`;
  const cached = strokePathCache.get(el);
  if (cached && cached.key === key) {
    return cached.path;
  }

  // Build in element-local (0,0) coordinates so moving the stroke keeps the cached Path2D valid
  const inputPoints = pts.map((p) => [p.x, p.y, p.pressure ?? 0.5]);
  const hasRealPressure = pts.some(
    (p) => p.pressure !== undefined && p.pressure !== 0.5 && p.pressure > 0
  );

  const outlinePoints = getStroke(inputPoints, {
    size: el.isHighlighter ? el.strokeWidth * 4.5 : el.strokeWidth * 2.2,
    thinning: el.isHighlighter ? 0 : 0.48,
    smoothing: 0.55,
    streamline: 0.48,
    simulatePressure: !hasRealPressure && !el.isHighlighter,
    start: { taper: 0, cap: true },
    end: { taper: 0, cap: true },
  });

  if (outlinePoints.length === 0) return null;
  const path = new Path2D(getSvgPathFromStroke(outlinePoints));
  strokePathCache.set(el, { key, path });
  return path;
}

export function renderStrokeElement(
  ctx: CanvasRenderingContext2D,
  el: StrokeElement
): void {
  if (el.points.length === 0) return;

  const path = getOrBuildLocalStrokePath(el);
  if (!path) return;

  ctx.save();
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  if (el.rotation) {
    ctx.translate(cx, cy);
    ctx.rotate(el.rotation);
    ctx.translate(-cx, -cy);
  }

  ctx.translate(el.x, el.y);
  ctx.globalAlpha = el.isHighlighter
    ? Math.min(0.4, el.opacity * 0.42)
    : el.opacity;
  ctx.fillStyle = el.strokeColor;
  ctx.fill(path);

  ctx.restore();
}
