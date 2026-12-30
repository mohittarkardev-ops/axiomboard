import {
  BoardElement,
  Point,
  RulerState,
  StrokePoint,
  Viewport,
} from "./types";

export function generateId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 2147483647);
}

export function screenToWorld(screen: Point, viewport: Viewport): Point {
  return {
    x: (screen.x - viewport.x) / viewport.zoom,
    y: (screen.y - viewport.y) / viewport.zoom,
  };
}

export function worldToScreen(world: Point, viewport: Viewport): Point {
  return {
    x: world.x * viewport.zoom + viewport.x,
    y: world.y * viewport.zoom + viewport.y,
  };
}

export function zoomViewportAtPoint(
  viewport: Viewport,
  screenPoint: Point,
  nextZoom: number
): Viewport {
  const clampedZoom = Math.min(8, Math.max(0.1, nextZoom));
  const worldBefore = screenToWorld(screenPoint, viewport);
  return {
    zoom: clampedZoom,
    x: screenPoint.x - worldBefore.x * clampedZoom,
    y: screenPoint.y - worldBefore.y * clampedZoom,
  };
}

export function snapValue(val: number, gridSize: number, enabled: boolean): number {
  if (!enabled || gridSize <= 0) return val;
  return Math.round(val / gridSize) * gridSize;
}

export function snapAngle(rad: number, stepDeg = 15): number {
  const step = (stepDeg * Math.PI) / 180;
  return Math.round(rad / step) * step;
}

export function rotatePoint(p: Point, center: Point, angleRad: number): Point {
  if (angleRad === 0) return p;
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const dx = p.x - center.x;
  const dy = p.y - center.y;
  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
}

export function getElementCenter(el: BoardElement): Point {
  return {
    x: el.x + el.width / 2,
    y: el.y + el.height / 2,
  };
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function getElementBounds(el: BoardElement): BoundingBox {
  const minX = Math.min(el.x, el.x + el.width);
  const minY = Math.min(el.y, el.y + el.height);
  const maxX = Math.max(el.x, el.x + el.width);
  const maxY = Math.max(el.y, el.y + el.height);
  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
    minX,
    minY,
    maxX,
    maxY,
  };
}

export function getSelectionBounds(elements: BoardElement[]): BoundingBox | null {
  if (elements.length === 0) return null;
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
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
    minX,
    minY,
    maxX,
    maxY,
  };
}

export function getRotatedBoundingBox(el: BoardElement): BoundingBox {
  const b = getElementBounds(el);
  if (!el.rotation) return b;
  const center = { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
  const corners = [
    rotatePoint({ x: b.minX, y: b.minY }, center, el.rotation),
    rotatePoint({ x: b.maxX, y: b.minY }, center, el.rotation),
    rotatePoint({ x: b.maxX, y: b.maxY }, center, el.rotation),
    rotatePoint({ x: b.minX, y: b.maxY }, center, el.rotation),
  ];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const c of corners) {
    minX = Math.min(minX, c.x);
    minY = Math.min(minY, c.y);
    maxX = Math.max(maxX, c.x);
    maxY = Math.max(maxY, c.y);
  }
  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
    minX,
    minY,
    maxX,
    maxY,
  };
}

export function boxesIntersect(a: BoundingBox, b: BoundingBox): boolean {
  return (
    a.minX <= b.maxX &&
    a.maxX >= b.minX &&
    a.minY <= b.maxY &&
    a.maxY >= b.minY
  );
}

export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/**
 * Hit-test an element in world coordinates with zoom-aware tolerance.
 */
export function hitTestElement(
  el: BoardElement,
  worldPoint: Point,
  zoom: number
): boolean {
  const tolerance = Math.max(6, 10 / zoom);
  const center = getElementCenter(el);
  const localPoint = el.rotation
    ? rotatePoint(worldPoint, center, -el.rotation)
    : worldPoint;

  if (el.type === "stroke") {
    const b = getElementBounds(el);
    if (
      localPoint.x < b.minX - tolerance ||
      localPoint.x > b.maxX + tolerance ||
      localPoint.y < b.minY - tolerance ||
      localPoint.y > b.maxY + tolerance
    ) {
      return false;
    }
    const pts = el.points;
    if (pts.length === 1) {
      return (
        Math.hypot(
          localPoint.x - (el.x + pts[0].x),
          localPoint.y - (el.y + pts[0].y)
        ) <=
        tolerance + el.strokeWidth
      );
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const a = { x: el.x + pts[i].x, y: el.y + pts[i].y };
      const bPt = { x: el.x + pts[i + 1].x, y: el.y + pts[i + 1].y };
      if (distanceToSegment(localPoint, a, bPt) <= tolerance + el.strokeWidth / 2) {
        return true;
      }
    }
    return false;
  }

  if (el.type === "line") {
    const [p0, p1] = el.points;
    const a = { x: el.x + p0.x, y: el.y + p0.y };
    const bPt = { x: el.x + p1.x, y: el.y + p1.y };
    if (el.curveControl) {
      const ctrl = {
        x: el.x + el.curveControl.x,
        y: el.y + el.curveControl.y,
      };
      // Sample quadratic curve into segments for reliable hit testing
      let prev = a;
      for (let i = 1; i <= 16; i++) {
        const t = i / 16;
        const mt = 1 - t;
        const cur = {
          x: mt * mt * a.x + 2 * mt * t * ctrl.x + t * t * bPt.x,
          y: mt * mt * a.y + 2 * mt * t * ctrl.y + t * t * bPt.y,
        };
        if (distanceToSegment(localPoint, prev, cur) <= tolerance + el.strokeWidth / 2) {
          return true;
        }
        prev = cur;
      }
      return false;
    }
    return (
      distanceToSegment(localPoint, a, bPt) <= tolerance + el.strokeWidth / 2
    );
  }

  if (el.type === "shape") {
    const b = getElementBounds(el);
    const { x, y, width: w, height: h } = b;
    const cx = x + w / 2;
    const cy = y + h / 2;

    if (el.shapeKind === "circle" || el.shapeKind === "sphere") {
      const r = Math.min(w, h) / 2;
      return Math.hypot(localPoint.x - cx, localPoint.y - cy) <= r + tolerance / 2;
    }

    if (el.shapeKind === "ellipse") {
      const rx = Math.max(4, w / 2) + tolerance / 2;
      const ry = Math.max(4, h / 2) + tolerance / 2;
      const nx = (localPoint.x - cx) / rx;
      const ny = (localPoint.y - cy) / ry;
      return nx * nx + ny * ny <= 1;
    }

    const polyHit = (pts: Point[]) => {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const xi = pts[i].x;
        const yi = pts[i].y;
        const xj = pts[j].x;
        const yj = pts[j].y;
        if (
          yi > localPoint.y !== yj > localPoint.y &&
          localPoint.x < ((xj - xi) * (localPoint.y - yi)) / (yj - yi + 1e-9) + xi
        ) {
          inside = !inside;
        }
        if (distanceToSegment(localPoint, pts[i], pts[j]) <= tolerance / 2 + el.strokeWidth / 2) {
          return true;
        }
      }
      return inside;
    };

    switch (el.shapeKind) {
      case "diamond":
        return polyHit([
          { x: cx, y },
          { x: x + w, y: cy },
          { x: cx, y: y + h },
          { x, y: cy },
        ]);
      case "triangle":
        return polyHit([
          { x: x + w * 0.34, y },
          { x: x + w, y: y + h },
          { x, y: y + h },
        ]);
      case "isosceles-triangle":
        return polyHit([
          { x: cx, y },
          { x: x + w, y: y + h },
          { x, y: y + h },
        ]);
      case "equilateral-triangle": {
        const side = Math.min(w, (h * 2) / Math.sqrt(3));
        const triH = (side * Math.sqrt(3)) / 2;
        const topY = y + (h - triH) / 2;
        return polyHit([
          { x: cx, y: topY },
          { x: cx + side / 2, y: topY + triH },
          { x: cx - side / 2, y: topY + triH },
        ]);
      }
      case "right-triangle":
        return polyHit([
          { x, y },
          { x: x + w, y: y + h },
          { x, y: y + h },
        ]);
      case "parallelogram": {
        const skew = w * 0.22;
        return polyHit([
          { x: x + skew, y },
          { x: x + w, y },
          { x: x + w - skew, y: y + h },
          { x, y: y + h },
        ]);
      }
      case "trapezoid": {
        const inset = w * 0.2;
        return polyHit([
          { x: x + inset, y },
          { x: x + w - inset, y },
          { x: x + w, y: y + h },
          { x, y: y + h },
        ]);
      }
      case "hexagon": {
        const rx = w / Math.sqrt(3);
        const ry = h / 2;
        const pts: Point[] = [];
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i - Math.PI / 6;
          pts.push({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) });
        }
        return polyHit(pts);
      }
    }
  }

  const b = getElementBounds(el);
  return (
    localPoint.x >= b.minX - tolerance / 2 &&
    localPoint.x <= b.maxX + tolerance / 2 &&
    localPoint.y >= b.minY - tolerance / 2 &&
    localPoint.y <= b.maxY + tolerance / 2
  );
}

/**
 * Normalize stroke points so (x, y) is the top-left of the stroke's bounding box
 * and points are relative to (x, y).
 */
export function normalizeStrokeBounds(points: StrokePoint[]): {
  x: number;
  y: number;
  width: number;
  height: number;
  points: StrokePoint[];
} {
  if (points.length === 0) {
    return { x: 0, y: 0, width: 1, height: 1, points: [] };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  const width = Math.max(0.5, maxX - minX);
  const height = Math.max(0.5, maxY - minY);
  return {
    x: minX,
    y: minY,
    width,
    height,
    points: points.map((p) => ({
      x: p.x - minX,
      y: p.y - minY,
      pressure: p.pressure,
    })),
  };
}

/**
 * Snap a world point to the top edge of the virtual ruler if within threshold.
 */
export function snapPointToRuler(
  worldPoint: Point,
  ruler: RulerState,
  zoom: number
): { point: Point; snapped: boolean } {
  if (!ruler.visible || !ruler.snapEnabled) {
    return { point: worldPoint, snapped: false };
  }
  const rulerHeight = 56;
  const halfLen = ruler.length / 2;
  // Convert worldPoint to ruler-local coordinates (centered at ruler.x, ruler.y)
  const cos = Math.cos(-ruler.angle);
  const sin = Math.sin(-ruler.angle);
  const dx = worldPoint.x - ruler.x;
  const dy = worldPoint.y - ruler.y;
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;

  const snapThreshold = 20 / zoom;
  const topEdgeY = -rulerHeight / 2;
  const bottomEdgeY = rulerHeight / 2;

  if (lx >= -halfLen - 16 && lx <= halfLen + 16) {
    const distTop = Math.abs(ly - topEdgeY);
    const distBottom = Math.abs(ly - bottomEdgeY);
    if (distTop <= snapThreshold || distBottom <= snapThreshold) {
      const targetLy = distTop <= distBottom ? topEdgeY : bottomEdgeY;
      const clampedLx = Math.max(-halfLen, Math.min(halfLen, lx));
      // Convert back to world
      const cosW = Math.cos(ruler.angle);
      const sinW = Math.sin(ruler.angle);
      return {
        point: {
          x: ruler.x + clampedLx * cosW - targetLy * sinW,
          y: ruler.y + clampedLx * sinW + targetLy * cosW,
        },
        snapped: true,
      };
    }
  }
  return { point: worldPoint, snapped: false };
}
