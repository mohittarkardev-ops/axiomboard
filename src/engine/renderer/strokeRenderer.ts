import { StrokeElement, StrokePoint } from "../types";

interface CachedStrokePath {
  key: string;
  path: Path2D;
}

const strokePathCache = new WeakMap<StrokeElement, CachedStrokePath>();

/** Build a smooth quadratic-midpoint centerline Path2D in element-local coordinates. */
function buildCenterlinePath(pts: StrokePoint[]): Path2D {
  const path = new Path2D();
  path.moveTo(pts[0].x, pts[0].y);
  if (pts.length === 2) {
    path.lineTo(pts[1].x, pts[1].y);
    return path;
  }
  for (let i = 1; i < pts.length - 1; i++) {
    const midX = (pts[i].x + pts[i + 1].x) * 0.5;
    const midY = (pts[i].y + pts[i + 1].y) * 0.5;
    path.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
  }
  const last = pts[pts.length - 1];
  path.lineTo(last.x, last.y);
  return path;
}

function getOrBuildCenterlinePath(el: StrokeElement): Path2D {
  const pts = el.points;
  const first = pts[0];
  const last = pts[pts.length - 1];
  const key = `${pts.length}|${el.width.toFixed(2)}|${el.height.toFixed(2)}|${first ? `${first.x.toFixed(2)},${first.y.toFixed(2)}` : ""}|${last ? `${last.x.toFixed(2)},${last.y.toFixed(2)}` : ""}`;
  const cached = strokePathCache.get(el);
  if (cached && cached.key === key) {
    return cached.path;
  }
  const path = buildCenterlinePath(pts);
  strokePathCache.set(el, { key, path });
  return path;
}

function renderPressureVariableStroke(
  ctx: CanvasRenderingContext2D,
  pts: StrokePoint[],
  baseWidth: number
): void {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const widthAt = (p: StrokePoint) => {
    const normP = Math.max(0.32, Math.min(0.95, p.pressure && p.pressure > 0 ? p.pressure : 0.5));
    return baseWidth * (0.72 + 0.56 * normP);
  };

  if (pts.length === 2) {
    ctx.beginPath();
    ctx.lineWidth = (widthAt(pts[0]) + widthAt(pts[1])) * 0.5;
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[1].x, pts[1].y);
    ctx.stroke();
    return;
  }

  let prevX = pts[0].x;
  let prevY = pts[0].y;
  let prevW = widthAt(pts[0]);

  for (let i = 1; i < pts.length - 1; i++) {
    const midX = (pts[i].x + pts[i + 1].x) * 0.5;
    const midY = (pts[i].y + pts[i + 1].y) * 0.5;
    const nextW = (widthAt(pts[i]) + widthAt(pts[i + 1])) * 0.5;
    ctx.beginPath();
    ctx.lineWidth = (prevW + nextW) * 0.5;
    ctx.moveTo(prevX, prevY);
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
    ctx.stroke();
    prevX = midX;
    prevY = midY;
    prevW = nextW;
  }

  const last = pts[pts.length - 1];
  ctx.beginPath();
  ctx.lineWidth = (prevW + widthAt(last)) * 0.5;
  ctx.moveTo(prevX, prevY);
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
}

export function renderStrokeElement(
  ctx: CanvasRenderingContext2D,
  el: StrokeElement
): void {
  const pts = el.points;
  if (pts.length === 0) return;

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

  const baseWidth = el.isHighlighter ? el.strokeWidth * 4.5 : el.strokeWidth * 1.8;

  if (pts.length === 1) {
    ctx.fillStyle = el.strokeColor;
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, baseWidth * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.strokeStyle = el.strokeColor;

  const hasVariablePressure =
    !el.isHighlighter &&
    pts.some(
      (p) =>
        p.pressure !== undefined &&
        Math.abs(p.pressure - 0.5) > 0.04 &&
        p.pressure > 0 &&
        p.pressure < 1
    );

  if (hasVariablePressure) {
    renderPressureVariableStroke(ctx, pts, baseWidth);
  } else {
    const path = getOrBuildCenterlinePath(el);
    ctx.lineWidth = baseWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke(path);
  }

  ctx.restore();
}
