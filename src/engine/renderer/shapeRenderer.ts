import rough from "roughjs";
import type { Drawable, Options as RoughOptions } from "roughjs/bin/core";
import { getContrastRatio } from "../contrast";
import { LineElement, Point, ShapeElement, StrokeDash } from "../types";

const roughGenerator = rough.generator();
const roughDrawableCache = new WeakMap<
  ShapeElement,
  { propsKey: string; map: Map<string, Drawable> }
>();

function getRoughCacheBucket(el: ShapeElement): Map<string, Drawable> {
  const propsKey = `${el.shapeKind}|${el.width.toFixed(1)}|${el.height.toFixed(1)}|${el.strokeColor}|${el.fillColor}|${el.strokeWidth}|${el.strokeDash}|${el.seed}`;
  const existing = roughDrawableCache.get(el);
  if (existing && existing.propsKey === propsKey) {
    return existing.map;
  }
  const map = new Map<string, Drawable>();
  roughDrawableCache.set(el, { propsKey, map });
  return map;
}

function drawCachedRough(
  ctx: CanvasRenderingContext2D,
  rc: ReturnType<typeof rough.canvas>,
  el: ShapeElement,
  subKey: string,
  build: (gen: typeof roughGenerator, opts: RoughOptions) => Drawable
): void {
  const bucket = getRoughCacheBucket(el);
  let drawable = bucket.get(subKey);
  if (!drawable) {
    drawable = build(roughGenerator, getRoughOptions(el));
    bucket.set(subKey, drawable);
  }
  ctx.save();
  ctx.translate(el.x, el.y);
  rc.draw(drawable);
  ctx.restore();
}

function applyDash(
  ctx: CanvasRenderingContext2D,
  dash: StrokeDash,
  strokeWidth: number
): void {
  if (dash === "dashed") {
    ctx.setLineDash([strokeWidth * 3.5, strokeWidth * 2.5]);
  } else if (dash === "dotted") {
    ctx.setLineDash([strokeWidth, strokeWidth * 2]);
  } else {
    ctx.setLineDash([]);
  }
}

function getRoughOptions(
  el: {
    strokeColor: string;
    fillColor: string;
    strokeWidth: number;
    seed: number;
    strokeDash?: StrokeDash;
  }
): RoughOptions {
  const opts: RoughOptions = {
    stroke: el.strokeColor,
    strokeWidth: el.strokeWidth,
    seed: el.seed,
    roughness: 1.25,
    bowing: 1.0,
  };
  if (el.fillColor && el.fillColor !== "transparent") {
    opts.fill = el.fillColor;
    opts.fillStyle = "hachure";
    opts.hachureAngle = -41;
    opts.hachureGap = Math.max(6, el.strokeWidth * 3);
  }
  if (el.strokeDash === "dashed") {
    opts.strokeLineDash = [el.strokeWidth * 3.5, el.strokeWidth * 2.5];
  } else if (el.strokeDash === "dotted") {
    opts.strokeLineDash = [el.strokeWidth, el.strokeWidth * 2];
  }
  return opts;
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  rc: ReturnType<typeof rough.canvas> | null,
  points: [number, number][],
  el: ShapeElement
): void {
  if (rc && el.renderStyle === "sketch") {
    const localPts = points.map(
      ([px, py]): [number, number] => [px - el.x, py - el.y]
    );
    drawCachedRough(ctx, rc, el, `poly-${localPts.length}`, (gen, opts) =>
      gen.polygon(localPts, opts)
    );
    return;
  }
  ctx.beginPath();
  points.forEach(([px, py], i) => {
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  if (el.fillColor && el.fillColor !== "transparent") {
    ctx.fillStyle = el.fillColor;
    ctx.fill();
  }
  ctx.stroke();
}

function drawSegment(
  ctx: CanvasRenderingContext2D,
  rc: ReturnType<typeof rough.canvas> | null,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  el: {
    strokeColor: string;
    strokeWidth: number;
    seed: number;
    renderStyle: "precision" | "sketch";
    strokeDash?: StrokeDash;
  }
): void {
  if (rc && el.renderStyle === "sketch") {
    rc.line(x1, y1, x2, y2, {
      stroke: el.strokeColor,
      strokeWidth: el.strokeWidth,
      seed: el.seed,
      roughness: 1.1,
    });
    return;
  }
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function counterRotateAt(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number
): void {
  ctx.translate(x, y);
  if (typeof ctx.getTransform === "function") {
    const m = ctx.getTransform();
    const rot = Math.atan2(m.b, m.a);
    if (Math.abs(rot) > 0.001) {
      ctx.rotate(-rot);
    }
  }
}

function drawUprightText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number
): void {
  ctx.save();
  counterRotateAt(ctx, x, y);
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

function drawMeasurementTag(
  ctx: CanvasRenderingContext2D,
  text: string,
  mx: number,
  my: number,
  color: string
): void {
  ctx.save();
  ctx.setLineDash([]);
  counterRotateAt(ctx, mx, my);
  ctx.font = "600 11px Inter, sans-serif";
  const tw = ctx.measureText(text).width;
  const lightPillContrast = getContrastRatio(color, "#ffffff");
  ctx.fillStyle =
    lightPillContrast >= 4.2
      ? "rgba(255, 255, 255, 0.9)"
      : "rgba(15, 23, 42, 0.9)";
  ctx.beginPath();
  ctx.roundRect(-tw / 2 - 4, -8, tw + 8, 16, 4);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

export function renderShapeElement(
  ctx: CanvasRenderingContext2D,
  el: ShapeElement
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
  ctx.strokeStyle = el.strokeColor;
  ctx.lineWidth = el.strokeWidth;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  applyDash(ctx, el.strokeDash, el.strokeWidth);

  const rc = el.renderStyle === "sketch" ? rough.canvas(ctx.canvas) : null;
  const { x, y, width: w, height: h } = el;

  switch (el.shapeKind) {
    case "square": {
      const side = Math.min(Math.abs(w), Math.abs(h));
      const sx = cx - side / 2;
      const sy = cy - side / 2;
      if (rc) {
        drawCachedRough(ctx, rc, el, "square", (gen, opts) =>
          gen.rectangle(sx - x, sy - y, side, side, opts)
        );
      } else {
        if (el.fillColor && el.fillColor !== "transparent") {
          ctx.fillStyle = el.fillColor;
          ctx.fillRect(sx, sy, side, side);
        }
        ctx.strokeRect(sx, sy, side, side);
      }
      if (el.showAnnotations && side > 32) {
        // Equal-side tick marks + 90 deg corner box
        ctx.save();
        ctx.setLineDash([]);
        ctx.lineWidth = Math.max(1.1, el.strokeWidth * 0.75);
        const box = Math.min(12, side * 0.18);
        ctx.beginPath();
        ctx.moveTo(sx + box, sy + side);
        ctx.lineTo(sx + box, sy + side - box);
        ctx.lineTo(sx, sy + side - box);
        ctx.moveTo(cx, sy - 5);
        ctx.lineTo(cx, sy + 5);
        ctx.moveTo(sx - 5, cy);
        ctx.lineTo(sx + 5, cy);
        ctx.stroke();
        ctx.restore();
        drawMeasurementTag(
          ctx,
          `a=${(side / 100).toFixed(1)} u`,
          cx,
          sy - 14,
          el.strokeColor
        );
      }
      break;
    }

    case "rectangle": {
      if (rc) {
        drawCachedRough(ctx, rc, el, "rect", (gen, opts) =>
          gen.rectangle(0, 0, w, h, opts)
        );
      } else {
        if (el.fillColor && el.fillColor !== "transparent") {
          ctx.fillStyle = el.fillColor;
          ctx.fillRect(x, y, w, h);
        }
        ctx.strokeRect(x, y, w, h);
      }
      if (el.showAnnotations && Math.abs(w) > 36) {
        drawMeasurementTag(ctx, `w=${(Math.abs(w) / 100).toFixed(1)} u`, cx, y - 12, el.strokeColor);
        drawMeasurementTag(ctx, `h=${(Math.abs(h) / 100).toFixed(1)} u`, x + w + 24, cy, el.strokeColor);
      }
      break;
    }

    case "circle": {
      const r = Math.min(Math.abs(w), Math.abs(h)) / 2;
      if (rc) {
        drawCachedRough(ctx, rc, el, "circle", (gen, opts) =>
          gen.circle(w / 2, h / 2, r * 2, opts)
        );
      } else {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        if (el.fillColor && el.fillColor !== "transparent") {
          ctx.fillStyle = el.fillColor;
          ctx.fill();
        }
        ctx.stroke();
      }
      if (el.showAnnotations && r > 18) {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = Math.max(1, el.strokeWidth * 0.65);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + r, cy);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = el.strokeColor;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(2.5, el.strokeWidth * 1.1), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        drawMeasurementTag(ctx, `r=${(r / 100).toFixed(2)} u`, cx + r / 2, cy - 12, el.strokeColor);
      }
      break;
    }

    case "ellipse": {
      const rx = Math.abs(w / 2);
      const ry = Math.abs(h / 2);
      if (rc) {
        drawCachedRough(ctx, rc, el, "ellipse", (gen, opts) =>
          gen.ellipse(w / 2, h / 2, w, h, opts)
        );
      } else {
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        if (el.fillColor && el.fillColor !== "transparent") {
          ctx.fillStyle = el.fillColor;
          ctx.fill();
        }
        ctx.stroke();
      }
      if (el.showAnnotations && rx > 18 && ry > 18) {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = Math.max(1, el.strokeWidth * 0.65);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + rx, cy);
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, cy - ry);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = el.strokeColor;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(2.5, el.strokeWidth * 1.1), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        drawMeasurementTag(ctx, `a=${(rx / 100).toFixed(2)} u`, cx + rx / 2, cy - 12, el.strokeColor);
        drawMeasurementTag(ctx, `b=${(ry / 100).toFixed(2)} u`, cx - 26, cy - ry / 2, el.strokeColor);
      }
      break;
    }

    case "diamond": {
      drawPolygon(
        ctx,
        rc,
        [
          [cx, y],
          [x + w, cy],
          [cx, y + h],
          [x, cy],
        ],
        el
      );
      if (el.showAnnotations && Math.abs(w) > 36 && Math.abs(h) > 36) {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = Math.max(1, el.strokeWidth * 0.65);
        ctx.beginPath();
        ctx.moveTo(x, cy);
        ctx.lineTo(x + w, cy);
        ctx.moveTo(cx, y);
        ctx.lineTo(cx, y + h);
        ctx.stroke();
        ctx.restore();
        drawMeasurementTag(ctx, `d₁=${(Math.abs(w) / 100).toFixed(1)}`, cx + w * 0.22, cy - 11, el.strokeColor);
        drawMeasurementTag(ctx, `d₂=${(Math.abs(h) / 100).toFixed(1)}`, cx - 24, cy - h * 0.22, el.strokeColor);
      }
      break;
    }

    case "triangle": {
      const apexX = x + w * 0.34;
      drawPolygon(
        ctx,
        rc,
        [
          [apexX, y],
          [x + w, y + h],
          [x, y + h],
        ],
        el
      );
      if (el.showAnnotations && Math.abs(w) > 36 && Math.abs(h) > 28) {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = Math.max(1, el.strokeWidth * 0.7);
        ctx.beginPath();
        ctx.moveTo(apexX, y);
        ctx.lineTo(apexX, y + h);
        ctx.stroke();
        ctx.restore();
        drawMeasurementTag(ctx, `b=${(Math.abs(w) / 100).toFixed(1)} u`, cx, y + h + 14, el.strokeColor);
        drawMeasurementTag(ctx, `h=${(Math.abs(h) / 100).toFixed(1)} u`, apexX + 24, cy + 4, el.strokeColor);
      }
      break;
    }

    case "isosceles-triangle": {
      drawPolygon(
        ctx,
        rc,
        [
          [cx, y],
          [x + w, y + h],
          [x, y + h],
        ],
        el
      );
      if (el.showAnnotations && Math.abs(w) > 36 && Math.abs(h) > 28) {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = Math.max(1, el.strokeWidth * 0.7);
        ctx.beginPath();
        ctx.moveTo(cx, y);
        ctx.lineTo(cx, y + h);
        ctx.stroke();
        ctx.setLineDash([]);
        const drawTick = (ax: number, ay: number, bx: number, by: number) => {
          const mx = (ax + bx) / 2;
          const my = (ay + by) / 2;
          const len = Math.hypot(bx - ax, by - ay) || 1;
          const nx = (-(by - ay) / len) * 6;
          const ny = ((bx - ax) / len) * 6;
          ctx.beginPath();
          ctx.moveTo(mx - nx, my - ny);
          ctx.lineTo(mx + nx, my + ny);
          ctx.stroke();
        };
        drawTick(cx, y, x, y + h);
        drawTick(cx, y, x + w, y + h);
        ctx.restore();
        drawMeasurementTag(ctx, `b=${(Math.abs(w) / 100).toFixed(1)} u`, cx, y + h + 14, el.strokeColor);
        drawMeasurementTag(ctx, `h=${(Math.abs(h) / 100).toFixed(1)} u`, cx + 24, cy + 4, el.strokeColor);
      }
      break;
    }

    case "equilateral-triangle": {
      const side = Math.min(w, (h * 2) / Math.sqrt(3));
      const triH = (side * Math.sqrt(3)) / 2;
      const topY = y + (h - triH) / 2;
      const leftX = cx - side / 2;
      const rightX = cx + side / 2;
      const botY = topY + triH;
      drawPolygon(
        ctx,
        rc,
        [
          [cx, topY],
          [rightX, botY],
          [leftX, botY],
        ],
        el
      );
      if (el.showAnnotations && side > 40) {
        const drawTick = (ax: number, ay: number, bx: number, by: number) => {
          const mx = (ax + bx) / 2;
          const my = (ay + by) / 2;
          const len = Math.hypot(bx - ax, by - ay) || 1;
          const nx = (-(by - ay) / len) * 6;
          const ny = ((bx - ax) / len) * 6;
          ctx.beginPath();
          ctx.moveTo(mx - nx, my - ny);
          ctx.lineTo(mx + nx, my + ny);
          ctx.stroke();
        };
        drawTick(cx, topY, leftX, botY);
        drawTick(cx, topY, rightX, botY);
        drawTick(leftX, botY, rightX, botY);
        drawMeasurementTag(ctx, `a=${(side / 100).toFixed(1)} u`, cx, botY + 14, el.strokeColor);
      }
      break;
    }

    case "right-triangle": {
      drawPolygon(
        ctx,
        rc,
        [
          [x, y],
          [x + w, y + h],
          [x, y + h],
        ],
        el
      );
      if (el.showAnnotations && Math.abs(w) > 24 && Math.abs(h) > 24) {
        const box = Math.min(16, Math.abs(w) * 0.22, Math.abs(h) * 0.22);
        ctx.save();
        ctx.setLineDash([]);
        ctx.lineWidth = Math.max(1.2, el.strokeWidth * 0.8);
        ctx.beginPath();
        ctx.moveTo(x + box, y + h);
        ctx.lineTo(x + box, y + h - box);
        ctx.lineTo(x, y + h - box);
        ctx.stroke();
        ctx.restore();

        const aU = Math.abs(h) / 100;
        const bU = Math.abs(w) / 100;
        const cU = Math.hypot(aU, bU);
        drawMeasurementTag(ctx, `a=${aU.toFixed(1)}`, x - 22, cy, el.strokeColor);
        drawMeasurementTag(ctx, `b=${bU.toFixed(1)}`, cx, y + h + 14, el.strokeColor);
        drawMeasurementTag(ctx, `c=${cU.toFixed(1)}`, cx + 14, cy - 12, el.strokeColor);
      }
      break;
    }

    case "parallelogram": {
      const skew = w * 0.22;
      const baseLen = Math.abs(w) * 0.78;
      drawPolygon(
        ctx,
        rc,
        [
          [x + skew, y],
          [x + w, y],
          [x + w - skew, y + h],
          [x, y + h],
        ],
        el
      );
      if (el.showAnnotations && Math.abs(w) > 36 && Math.abs(h) > 28) {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = Math.max(1, el.strokeWidth * 0.65);
        ctx.beginPath();
        ctx.moveTo(x + skew, y);
        ctx.lineTo(x + skew, y + h);
        ctx.stroke();
        ctx.restore();
        drawMeasurementTag(ctx, `b=${(baseLen / 100).toFixed(1)} u`, x + baseLen / 2, y + h + 14, el.strokeColor);
        drawMeasurementTag(ctx, `h=${(Math.abs(h) / 100).toFixed(1)}`, x + skew + 20, cy, el.strokeColor);
      }
      break;
    }

    case "trapezoid": {
      const inset = w * 0.2;
      drawPolygon(
        ctx,
        rc,
        [
          [x + inset, y],
          [x + w - inset, y],
          [x + w, y + h],
          [x, y + h],
        ],
        el
      );
      if (el.showAnnotations && Math.abs(w) > 36 && Math.abs(h) > 28) {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = Math.max(1, el.strokeWidth * 0.65);
        ctx.beginPath();
        ctx.moveTo(x + inset, y);
        ctx.lineTo(x + inset, y + h);
        ctx.stroke();
        ctx.restore();
        drawMeasurementTag(ctx, `b₂=${((Math.abs(w) * 0.6) / 100).toFixed(1)}`, cx, y - 12, el.strokeColor);
        drawMeasurementTag(ctx, `b₁=${(Math.abs(w) / 100).toFixed(1)}`, cx, y + h + 14, el.strokeColor);
        drawMeasurementTag(ctx, `h=${(Math.abs(h) / 100).toFixed(1)}`, x + inset + 20, cy, el.strokeColor);
      }
      break;
    }

    case "hexagon": {
      // Exact vertex-to-bounds mapping: x spans +/- (sqrt(3)/2)*rx = w/2 => rx = w / sqrt(3)
      const rx = w / Math.sqrt(3);
      const ry = h / 2;
      const pts: [number, number][] = [];
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
      }
      drawPolygon(ctx, rc, pts, el);
      if (el.showAnnotations && Math.abs(h) > 36) {
        const sU = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) / 100;
        drawMeasurementTag(ctx, `s=${sU.toFixed(1)} u`, x + w + 20, cy, el.strokeColor);
      }
      break;
    }

    case "axes-2d": {
      // Full 2D Cartesian axes with arrowheads & ticks
      drawSegment(ctx, rc, x, cy, x + w, cy, el);
      drawSegment(ctx, rc, cx, y + h, cx, y, el);
      // Arrowheads
      const ah = Math.max(7, el.strokeWidth * 3);
      ctx.beginPath();
      // +X arrow
      ctx.moveTo(x + w - ah, cy - ah * 0.55);
      ctx.lineTo(x + w, cy);
      ctx.lineTo(x + w - ah, cy + ah * 0.55);
      // +Y arrow
      ctx.moveTo(cx - ah * 0.55, y + ah);
      ctx.lineTo(cx, y);
      ctx.lineTo(cx + ah * 0.55, y + ah);
      ctx.stroke();

      if (el.showAnnotations) {
        const tickStep = Math.max(24, Math.min(w, h) / 8);
        ctx.lineWidth = Math.max(1, el.strokeWidth * 0.7);
        ctx.beginPath();
        for (let tx = cx + tickStep; tx < x + w - ah * 1.5; tx += tickStep) {
          ctx.moveTo(tx, cy - 4);
          ctx.lineTo(tx, cy + 4);
        }
        for (let tx = cx - tickStep; tx > x + 6; tx -= tickStep) {
          ctx.moveTo(tx, cy - 4);
          ctx.lineTo(tx, cy + 4);
        }
        for (let ty = cy + tickStep; ty < y + h - 6; ty += tickStep) {
          ctx.moveTo(cx - 4, ty);
          ctx.lineTo(cx + 4, ty);
        }
        for (let ty = cy - tickStep; ty > y + ah * 1.5; ty -= tickStep) {
          ctx.moveTo(cx - 4, ty);
          ctx.lineTo(cx + 4, ty);
        }
        ctx.stroke();
        ctx.fillStyle = el.strokeColor;
        ctx.font = "italic 600 13px Inter, sans-serif";
        ctx.textBaseline = "middle";
        drawUprightText(ctx, "x", x + w - 12, cy + 16);
        drawUprightText(ctx, "y", cx + 10, y + 14);
        drawUprightText(ctx, "O", cx - 14, cy + 15);
      }
      break;
    }

    case "number-line": {
      const midY = y + h / 2;
      drawSegment(ctx, rc, x, midY, x + w, midY, el);
      const ah = Math.max(7, el.strokeWidth * 3);
      ctx.beginPath();
      ctx.moveTo(x + ah, midY - ah * 0.55);
      ctx.lineTo(x, midY);
      ctx.lineTo(x + ah, midY + ah * 0.55);
      ctx.moveTo(x + w - ah, midY - ah * 0.55);
      ctx.lineTo(x + w, midY);
      ctx.lineTo(x + w - ah, midY + ah * 0.55);
      ctx.stroke();

      const steps = 10;
      const usableW = Math.max(40, w - 40);
      const startX = x + 20;
      ctx.fillStyle = el.strokeColor;
      ctx.font = "500 11px Inter, sans-serif";
      ctx.textAlign = "center";
      for (let i = 0; i <= steps; i++) {
        const tx = startX + (usableW * i) / steps;
        const val = i - 5;
        ctx.beginPath();
        ctx.moveTo(tx, midY - (val === 0 ? 8 : 5));
        ctx.lineTo(tx, midY + (val === 0 ? 8 : 5));
        ctx.stroke();
        if (el.showAnnotations) {
          ctx.textBaseline = "middle";
          drawUprightText(ctx, String(val), tx, midY + 16);
        }
      }
      break;
    }

    case "cube": {
      // Exact square front face (side a) + equal 0.36a oblique depth offset (total = 1.36a x 1.36a)
      const box = Math.min(Math.abs(w), Math.abs(h));
      const sx = cx - box / 2;
      const sy = cy - box / 2;
      const side = box / 1.36;
      const d = box - side;

      const drawFace = (pts: [number, number][], tint?: string) => {
        if (rc) {
          rc.polygon(pts, getRoughOptions(el));
          return;
        }
        ctx.beginPath();
        pts.forEach(([px, py], idx) => {
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        if (el.fillColor && el.fillColor !== "transparent") {
          ctx.fillStyle = el.fillColor;
          ctx.fill();
          if (tint) {
            ctx.fillStyle = tint;
            ctx.fill();
          }
        }
        ctx.stroke();
      };

      // Top face (slightly lighter), Right face (slightly shaded), Front square face
      drawFace(
        [
          [sx, sy + d],
          [sx + d, sy],
          [sx + box, sy],
          [sx + side, sy + d],
        ],
        "rgba(255,255,255,0.22)"
      );
      drawFace(
        [
          [sx + side, sy + d],
          [sx + box, sy],
          [sx + box, sy + side],
          [sx + side, sy + box],
        ],
        "rgba(0,0,0,0.18)"
      );
      drawFace([
        [sx, sy + d],
        [sx + side, sy + d],
        [sx + side, sy + box],
        [sx, sy + box],
      ]);

      if (el.showAnnotations) {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.globalAlpha = el.opacity * 0.55;
        ctx.beginPath();
        ctx.moveTo(sx + d, sy);
        ctx.lineTo(sx + d, sy + side);
        ctx.lineTo(sx, sy + box);
        ctx.moveTo(sx + d, sy + side);
        ctx.lineTo(sx + box, sy + side);
        ctx.stroke();
        ctx.restore();
        if (side > 34) {
          drawMeasurementTag(
            ctx,
            `a=${(side / 100).toFixed(1)} u`,
            sx + side / 2,
            sy + box + 14,
            el.strokeColor
          );
        }
      }
      break;
    }

    case "cylinder": {
      const rx = Math.abs(w / 2);
      const ry = Math.min(Math.abs(h * 0.16), rx * 0.45);
      // Soft dimensional body shading in precision mode
      if (!rc) {
        const bodyGrad = ctx.createLinearGradient(x, cy, x + w, cy);
        bodyGrad.addColorStop(0, el.fillColor && el.fillColor !== "transparent" ? el.fillColor : "rgba(59, 130, 246, 0.08)");
        bodyGrad.addColorStop(0.32, "rgba(255, 255, 255, 0.22)");
        bodyGrad.addColorStop(1, el.fillColor && el.fillColor !== "transparent" ? el.fillColor : "rgba(15, 23, 42, 0.08)");
        ctx.save();
        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.ellipse(cx, y + ry, rx, ry, 0, Math.PI, Math.PI * 2);
        ctx.lineTo(x + w, y + h - ry);
        ctx.ellipse(cx, y + h - ry, rx, ry, 0, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      // Top ellipse
      if (rc) {
        rc.ellipse(cx, y + ry, w, ry * 2, getRoughOptions(el));
      } else {
        ctx.beginPath();
        ctx.ellipse(cx, y + ry, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle =
          el.fillColor && el.fillColor !== "transparent"
            ? el.fillColor
            : "rgba(255, 255, 255, 0.28)";
        ctx.fill();
        ctx.stroke();
      }
      // Side lines
      drawSegment(ctx, rc, x, y + ry, x, y + h - ry, el);
      drawSegment(ctx, rc, x + w, y + ry, x + w, y + h - ry, el);
      // Bottom front arc
      ctx.beginPath();
      ctx.ellipse(cx, y + h - ry, rx, ry, 0, 0, Math.PI);
      ctx.stroke();
      if (el.showAnnotations) {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.globalAlpha = el.opacity * 0.55;
        ctx.beginPath();
        ctx.ellipse(cx, y + h - ry, rx, ry, 0, Math.PI, Math.PI * 2);
        ctx.moveTo(cx, y + ry);
        ctx.lineTo(cx + rx, y + ry);
        ctx.stroke();
        ctx.restore();
        if (rx > 20) {
          drawMeasurementTag(ctx, `r=${(rx / 100).toFixed(2)}`, cx + rx / 2, y + ry - 12, el.strokeColor);
          drawMeasurementTag(ctx, `h=${(Math.abs(h) / 100).toFixed(1)}`, x + w + 20, cy, el.strokeColor);
        }
      }
      break;
    }

    case "cone": {
      const rx = Math.abs(w / 2);
      const ry = Math.min(Math.abs(h * 0.16), rx * 0.45);
      const baseY = y + h - ry;
      if (!rc) {
        const coneGrad = ctx.createLinearGradient(x, cy, x + w, cy);
        coneGrad.addColorStop(0, el.fillColor && el.fillColor !== "transparent" ? el.fillColor : "rgba(16, 185, 129, 0.08)");
        coneGrad.addColorStop(0.35, "rgba(255, 255, 255, 0.24)");
        coneGrad.addColorStop(1, el.fillColor && el.fillColor !== "transparent" ? el.fillColor : "rgba(15, 23, 42, 0.08)");
        ctx.save();
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.moveTo(cx, y);
        ctx.lineTo(x + w, baseY);
        ctx.ellipse(cx, baseY, rx, ry, 0, 0, Math.PI);
        ctx.lineTo(x, baseY);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      drawSegment(ctx, rc, cx, y, x, baseY, el);
      drawSegment(ctx, rc, cx, y, x + w, baseY, el);
      ctx.beginPath();
      ctx.ellipse(cx, baseY, rx, ry, 0, 0, Math.PI);
      ctx.stroke();
      if (el.showAnnotations) {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.globalAlpha = el.opacity * 0.55;
        ctx.beginPath();
        ctx.ellipse(cx, baseY, rx, ry, 0, Math.PI, Math.PI * 2);
        ctx.moveTo(cx, y);
        ctx.lineTo(cx, baseY);
        ctx.lineTo(cx + rx, baseY);
        ctx.stroke();
        ctx.restore();
        if (rx > 20) {
          drawMeasurementTag(ctx, `r=${(rx / 100).toFixed(2)}`, cx + rx / 2, baseY + 14, el.strokeColor);
          drawMeasurementTag(ctx, `h=${(Math.abs(h) / 100).toFixed(1)}`, cx - 22, (y + baseY) / 2, el.strokeColor);
        }
      }
      break;
    }

    case "sphere": {
      const r = Math.min(Math.abs(w), Math.abs(h)) / 2;
      if (rc) {
        drawCachedRough(ctx, rc, el, "sphere", (gen, opts) =>
          gen.circle(w / 2, h / 2, r * 2, opts)
        );
      } else {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        const sphereGrad = ctx.createRadialGradient(
          cx - r * 0.34,
          cy - r * 0.34,
          Math.max(2, r * 0.06),
          cx,
          cy,
          Math.max(4, r)
        );
        sphereGrad.addColorStop(0, "rgba(255, 255, 255, 0.45)");
        sphereGrad.addColorStop(
          0.55,
          el.fillColor && el.fillColor !== "transparent"
            ? el.fillColor
            : "rgba(59, 130, 246, 0.08)"
        );
        sphereGrad.addColorStop(1, "rgba(15, 23, 42, 0.12)");
        ctx.fillStyle = sphereGrad;
        ctx.fill();
        ctx.stroke();
      }
      // Equator ellipse
      ctx.beginPath();
      ctx.ellipse(cx, cy, r, r * 0.3, 0, 0, Math.PI);
      ctx.stroke();
      if (el.showAnnotations) {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.globalAlpha = el.opacity * 0.55;
        ctx.beginPath();
        ctx.ellipse(cx, cy, r, r * 0.3, 0, Math.PI, Math.PI * 2);
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + r, cy);
        ctx.stroke();
        ctx.restore();
        if (r > 18) {
          drawMeasurementTag(ctx, `r=${(r / 100).toFixed(2)} u`, cx + r / 2, cy - 12, el.strokeColor);
        }
      }
      break;
    }
  }

  // Optional centered label
  if (el.label) {
    ctx.fillStyle = el.strokeColor;
    ctx.font = "500 14px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    drawUprightText(ctx, el.label, cx, cy);
  }

  ctx.restore();
}

function drawArrowMarker(
  ctx: CanvasRenderingContext2D,
  tip: Point,
  from: Point,
  marker: "none" | "arrow" | "dot",
  strokeWidth: number
): void {
  if (marker === "none") return;
  if (marker === "dot") {
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, Math.max(3.5, strokeWidth * 1.6), 0, Math.PI * 2);
    ctx.fillStyle = ctx.strokeStyle;
    ctx.fill();
    return;
  }
  const angle = Math.atan2(tip.y - from.y, tip.x - from.x);
  const headLen = Math.max(10, strokeWidth * 4);
  const spread = Math.PI / 6.5;
  ctx.beginPath();
  ctx.moveTo(
    tip.x - headLen * Math.cos(angle - spread),
    tip.y - headLen * Math.sin(angle - spread)
  );
  ctx.lineTo(tip.x, tip.y);
  ctx.lineTo(
    tip.x - headLen * Math.cos(angle + spread),
    tip.y - headLen * Math.sin(angle + spread)
  );
  ctx.stroke();
}

export function renderLineElement(
  ctx: CanvasRenderingContext2D,
  el: LineElement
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
  ctx.strokeStyle = el.strokeColor;
  ctx.lineWidth = el.strokeWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  applyDash(ctx, el.strokeDash, el.strokeWidth);

  const [p0, p1] = el.points;
  const start = { x: el.x + p0.x, y: el.y + p0.y };
  const end = { x: el.x + p1.x, y: el.y + p1.y };

  if (el.curveControl) {
    const ctrl = {
      x: el.x + el.curveControl.x,
      y: el.y + el.curveControl.y,
    };
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.quadraticCurveTo(ctrl.x, ctrl.y, end.x, end.y);
    ctx.stroke();
    ctx.setLineDash([]);
    drawArrowMarker(ctx, start, ctrl, el.startMarker, el.strokeWidth);
    drawArrowMarker(ctx, end, ctrl, el.endMarker, el.strokeWidth);
  } else {
    if (el.renderStyle === "sketch") {
      const rc = rough.canvas(ctx.canvas);
      rc.line(start.x, start.y, end.x, end.y, getRoughOptions(el));
    } else {
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    drawArrowMarker(ctx, start, end, el.startMarker, el.strokeWidth);
    drawArrowMarker(ctx, end, start, el.endMarker, el.strokeWidth);
  }

  // Show unit length readout if enabled (100 world px = 1.00 cm/unit)
  if (el.showLength) {
    const dist = Math.hypot(end.x - start.x, end.y - start.y);
    const units = (dist / 100).toFixed(2);
    const mx = (start.x + end.x) / 2;
    const my = (start.y + end.y) / 2 - 12;
    ctx.font = "600 11px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = el.strokeColor;
    drawUprightText(ctx, `${units} u`, mx, my);
  }

  if (el.label) {
    const mx = (start.x + end.x) / 2;
    const my = (start.y + end.y) / 2 + 16;
    ctx.font = "500 13px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = el.strokeColor;
    drawUprightText(ctx, el.label, mx, my);
  }

  ctx.restore();
}
